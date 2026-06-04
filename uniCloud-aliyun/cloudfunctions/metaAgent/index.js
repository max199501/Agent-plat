'use strict';
const db = uniCloud.database();

// DeepSeek API配置（优先使用前端传入的参数）
function getApiConfig(event) {
  return {
    apiKey: event._apiKey || process.env.DEEPSEEK_API_KEY,
    baseUrl: event._apiBaseUrl || process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
    model: event._apiModel || process.env.DEEPSEEK_MODEL || 'deepseek-chat'
  };
}

exports.main = async (event, context) => {
  const { userId, content, conversationId } = event;
  const apiConfig = getApiConfig(event);

  if (!userId || !content) {
    return { code: -1, message: '缺少必要参数' };
  }
  
  if (!apiConfig.apiKey) {
    return { code: -1, message: '请先在设置中配置API密钥' };
  }

  try {
    // 分析用户意图
    const intent = await analyzeIntent(content, apiConfig);
    
    // 记录使用量
    recordUsage(userId, 'metaAgent', 0);

    if (intent.type === 'create_agent') {
      // 创建智能体请求
      const agentInfo = await parseAgentInfo(content, intent, apiConfig);
      
      // 调用createAgent云函数创建智能体
      const createResult = await uniCloud.callFunction({
        name: 'createAgent',
        data: {
          userId,
          name: agentInfo.name,
          icon: agentInfo.icon,
          systemPrompt: agentInfo.systemPrompt,
          category: agentInfo.category || 'general'
        }
      });

      if (createResult.result.code !== 0) {
        throw new Error(createResult.result.message);
      }

      // 后台异步分析对话
      try {
        uniCloud.callFunction({
          name: 'analyzeConversation',
          data: { userId, content, source: 'metaAgent' }
        });
      } catch (e) {
        console.error('analyzeConversation error:', e);
      }

      return {
        code: 0,
        data: {
          type: 'agent_created',
          agent: createResult.result.data,
          message: `✅ 智能体「${agentInfo.name}」已创建！\n\n我可以帮你：\n${agentInfo.systemPrompt.substring(0, 200)}...\n\n你可以点击左侧智能体列表中的「${agentInfo.name}」开始对话。`
        }
      };
    } else {
      // 普通对话 - 调用DeepSeek API
      const response = await callDeepSeek(content, apiConfig);
      
      // 后台异步分析
      try {
        uniCloud.callFunction({
          name: 'analyzeConversation',
          data: { userId, content, response, source: 'metaAgent' }
        });
      } catch (e) {
        console.error('analyzeConversation error:', e);
      }

      // 获取缺失维度和矛盾提示（非阻塞）
      let nonBlockingHints = null;
      try {
        const [missingResult, contradictionResult] = await Promise.all([
          uniCloud.callFunction({
            name: 'checkMissingDimensions',
            data: { userId, content }
          }),
          uniCloud.callFunction({
            name: 'checkContradictions',
            data: { userId, content }
          })
        ]);
        
        const missingHints = missingResult.result.code === 0 ? missingResult.result.data : null;
        const contradictions = contradictionResult.result.code === 0 ? contradictionResult.result.data : null;
        
        if (missingHints || contradictions) {
          nonBlockingHints = { missingHints, contradictions };
        }
      } catch (e) {
        console.error('获取提示失败:', e);
      }

      return {
        code: 0,
        data: {
          type: 'conversation',
          content: response,
          nonBlockingHints
        }
      };
    }
  } catch (e) {
    console.error('metaAgent error:', e);
    return {
      code: -1,
      message: '处理失败：' + e.message
    };
  }
};

/**
 * 分析用户意图
 */
async function analyzeIntent(content, apiConfig) {
  const systemPrompt = `你是一个智能分析助手。请分析用户输入，判断其意图是"创建智能体"还是"普通对话"。

创建智能体的特征：
- 用户明确要求"创建"、"新建"、"帮我做一个"、"设计一个"等
- 用户描述了一个具体的角色或功能需求

普通对话的特征：
- 用户提问、讨论、分享想法
- 用户寻求建议或分析

请以JSON格式返回，格式：
{"type": "create_agent" | "conversation", "confidence": 0-1}`;

  try {
    const response = await fetch(`${apiConfig.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiConfig.apiKey}`
      },
      body: JSON.stringify({
        model: apiConfig.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content }
        ],
        temperature: 0.1,
        max_tokens: 200
      })
    });

    const data = await response.json();
    const result = JSON.parse(data.choices[0].message.content);
    return result;
  } catch (e) {
    // 降级：基于关键词判断
    const createKeywords = ['创建', '新建', '做一个', '设计一个', '帮我写一个', '开发一个'];
    const isCreate = createKeywords.some(k => content.includes(k));
    return {
      type: isCreate ? 'create_agent' : 'conversation',
      confidence: isCreate ? 0.7 : 0.5
    };
  }
}

/**
 * 从创建智能体请求中解析信息
 */
async function parseAgentInfo(content, intent, apiConfig) {
  const systemPrompt = `你是一个智能体配置解析器。请从用户的请求中提取以下信息：
1. name: 智能体名称（简短，2-6个字）
2. icon: 一个合适的emoji图标
3. systemPrompt: 详细的系统指令（包括角色定位、能力描述、行为规则等，200字以内）
4. category: 分类（writing/analysis/planning/coding/general）

请以JSON格式返回。`;

  try {
    const response = await fetch(`${apiConfig.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiConfig.apiKey}`
      },
      body: JSON.stringify({
        model: apiConfig.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content }
        ],
        temperature: 0.3,
        max_tokens: 500
      })
    });

    const data = await response.json();
    return JSON.parse(data.choices[0].message.content);
  } catch (e) {
    // 降级解析
    return {
      name: content.substring(0, 10).replace(/[创建新建帮我做个]/g, '').trim() || '新智能体',
      icon: '🤖',
      systemPrompt: `你是专业的${content.substring(0, 20)}助手。请根据用户需求提供专业、准确的帮助。`,
      category: 'general'
    };
  }
}

/**
 * 调用DeepSeek API
 */
async function callDeepSeek(content, apiConfig) {
  const systemPrompt = `你是"总智能体"——一个思辨伙伴。你的能力：
1. 与用户进行有深度的对话
2. 帮助用户理清思路、拓展视角
3. 对用户的想法给予建设性反馈
4. 如果用户想创建专项智能体，引导用户明确需求

请以友好、专业的语气回复，回复简洁有深度（300字以内）。`;

  try {
    const response = await fetch(`${apiConfig.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiConfig.apiKey}`
      },
      body: JSON.stringify({
        model: apiConfig.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content }
        ],
        temperature: 0.7,
        max_tokens: 1000,
        stream: false
      })
    });

    const data = await response.json();
    return data.choices[0].message.content;
  } catch (e) {
    console.error('DeepSeek API error:', e);
    throw new Error('AI服务暂时不可用，请稍后重试');
  }
}

/**
 * 记录API使用量
 */
async function recordUsage(userId, module, tokens) {
  try {
    const usageCollection = db.collection('usageStats');
    await usageCollection.add({
      userId,
      module,
      tokens,
      timestamp: Date.now(),
      createdAt: Date.now()
    });
  } catch (e) {
    console.error('recordUsage error:', e);
  }
}
