'use strict';
const db = uniCloud.database();

// DeepSeek API配置（优先使用前端传入的参数，其次使用环境变量）
function getApiConfig(event) {
  return {
    apiKey: event._apiKey || process.env.DEEPSEEK_API_KEY,
    baseUrl: event._apiBaseUrl || process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
    model: event._apiModel || process.env.DEEPSEEK_MODEL || 'deepseek-chat'
  };
}

// 智能体缓存（内存缓存，函数实例生命周期内有效）
const agentCache = new Map();
const CACHE_TTL = 3600000; // 1小时

exports.main = async (event, context) => {
  const { userId, agentId, conversationId, messages, stream = false } = event;
  const apiConfig = getApiConfig(event);

  if (!userId || !agentId) {
    return { code: -1, message: '缺少必要参数' };
  }
  
  if (!apiConfig.apiKey) {
    return { code: -1, message: '请先在设置中配置API密钥' };
  }
    return { code: -1, message: '缺少必要参数' };
  }

  try {
    // 1. 获取智能体信息（带缓存）
    const agent = await getAgentWithCache(agentId);
    if (!agent) {
      return { code: -1, message: '智能体不存在' };
    }

    // 2. 智能体systemPrompt缓存到内存
    const systemPrompt = agent.systemPrompt;

    // 3. 构建消息列表（限制最近10轮对话 = 20条消息）
    let historyMessages = messages || [];
    let summary = null;

    if (historyMessages.length > 20) {
      // 超出限制，调用摘要压缩
      try {
        summary = await summarizeMessages(historyMessages.slice(0, -20), apiConfig);
        // 只保留最近10轮
        historyMessages = historyMessages.slice(-20);
      } catch (e) {
        console.error('summarizeMessages error:', e);
        historyMessages = historyMessages.slice(-20);
      }
    }

    // 4. 自动RAG检索（用户消息超过20字或包含关键词时）
    const lastUserMsg = historyMessages.length > 0
      ? historyMessages[historyMessages.length - 1]
      : null;
    let ragContext = null;

    if (lastUserMsg && lastUserMsg.role === 'user') {
      const content = lastUserMsg.content;
      const triggerKeywords = ['分析', '基于', '参考', '根据', '总结', '回顾', '以前'];
      const needsRag = content.length > 20 || triggerKeywords.some(k => content.includes(k));

      if (needsRag) {
        try {
          ragContext = await retrieveRelevantAchievements(userId, content);
        } catch (e) {
          console.error('RAG检索失败:', e);
        }
      }
    }

    // 5. 检查缺失维度（如果是论证类任务）
    let missingHints = null;
    try {
      const missingResult = await uniCloud.callFunction({
        name: 'checkMissingDimensions',
        data: { userId, content: lastUserMsg?.content || '' }
      });
      if (missingResult.result.code === 0) {
        missingHints = missingResult.result.data;
      }
    } catch (e) {
      console.error('checkMissingDimensions error:', e);
    }

    // 6. 构建AI消息
    const apiMessages = [];

    // 系统消息
    let systemMsg = systemPrompt;
    if (summary) {
      systemMsg += `\n\n【历史对话摘要】\n${summary}`;
    }
    if (ragContext) {
      systemMsg += `\n\n【相关历史成果参考】\n${ragContext}`;
    }
    if (missingHints) {
      systemMsg += `\n\n【提示】用户在本次论证中可能需要考虑的维度：\n${missingHints}`;
    }
    apiMessages.push({ role: 'system', content: systemMsg });

    // 历史消息
    historyMessages.forEach(msg => {
      apiMessages.push({
        role: msg.role,
        content: msg.content
      });
    });

    // 7. 调用DeepSeek API（支持重试1次）
    const response = await callDeepSeekWithRetry(apiMessages, stream, apiConfig);

    // 8. 保存消息到数据库
    const now = Date.now();
    const messagesCollection = db.collection('messages');

    // 保存用户消息
    if (lastUserMsg) {
      await messagesCollection.add({
        conversationId,
        role: 'user',
        content: lastUserMsg.content,
        createdAt: now
      });
    }

    // 保存AI回复
    const aiMessage = {
      conversationId,
      role: 'assistant',
      content: response,
      createdAt: now + 1
    };
    const msgResult = await messagesCollection.add(aiMessage);

    // 9. 更新对话的lastMessage
    const conversationsCollection = db.collection('conversations');
    await conversationsCollection.doc(conversationId).update({
      lastMessage: response.substring(0, 100),
      updatedAt: now
    });

    // 10. 后台异步分析对话（不阻塞）
    try {
      uniCloud.callFunction({
        name: 'analyzeConversation',
        data: {
          userId,
          content: lastUserMsg?.content || '',
          response,
          sourceConversationId: conversationId,
          source: 'chat'
        }
      });
    } catch (e) {
      console.error('analyzeConversation error:', e);
    }

    // 11. 记录使用量
    recordUsage(userId, 'chat', estimateTokens(apiMessages, response));

    return {
      code: 0,
      data: {
        content: response,
        messageId: msgResult.id,
        missingHints
      },
      message: '成功'
    };
  } catch (e) {
    console.error('chat error:', e);
    return {
      code: -1,
      message: e.message || 'AI服务暂时不可用，请稍后重试'
    };
  }
};

/**
 * 获取智能体信息（带内存缓存）
 */
async function getAgentWithCache(agentId) {
  const cached = agentCache.get(agentId);
  if (cached && (Date.now() - cached.timestamp) < CACHE_TTL) {
    return cached.data;
  }

  const agentsCollection = db.collection('agents');
  const result = await agentsCollection.doc(agentId).get();
  const agent = result.data[0];

  if (agent) {
    agentCache.set(agentId, {
      data: agent,
      timestamp: Date.now()
    });
  }

  return agent;
}

/**
 * 调用摘要云函数压缩历史消息
 */
async function summarizeMessages(messages, apiConfig) {
  const result = await uniCloud.callFunction({
    name: 'summarizeMessages',
    data: { 
      messages,
      _apiKey: apiConfig.apiKey,
      _apiBaseUrl: apiConfig.baseUrl,
      _apiModel: apiConfig.model
    }
  });
  if (result.result.code === 0) {
    return result.result.data.summary;
  }
  return null;
}

/**
 * RAG检索相关成果
 */
async function retrieveRelevantAchievements(userId, content) {
  const achievementsCollection = db.collection('achievements');

  // 提取关键词（简化版）
  const keywords = extractKeywords(content);

  if (keywords.length === 0) return null;

  // 使用正则匹配搜索
  const regexQueries = keywords.map(k => ({
    content: new RegExp(k, 'i')
  }));

  const result = await achievementsCollection
    .where({
      userId,
      deleted: db.command.neq(true),
      $or: [
        { content: new RegExp(keywords.join('|'), 'i') },
        { title: new RegExp(keywords.join('|'), 'i') },
        { tags: db.command.in(keywords) }
      ]
    })
    .orderBy('createdAt', 'desc')
    .limit(5)
    .get();

  if (result.data && result.data.length > 0) {
    return result.data.map(a =>
      `【${a.title}】\n${a.summary || a.content.substring(0, 200)}`
    ).join('\n\n---\n\n');
  }

  return null;
}

/**
 * 提取关键词（简化版）
 */
function extractKeywords(text) {
  // 去除停用词，提取有意义的词语
  const stopWords = ['的', '了', '在', '是', '我', '有', '和', '就', '不', '人', '都', '一', '一个', '上', '也', '很', '到', '说', '要', '去', '你', '会', '着', '没有', '看', '好', '自己', '这'];
  const chars = text.replace(/[^\w\u4e00-\u9fa5]/g, '');

  // 提取2-4字词组
  const words = [];
  for (let i = 0; i < chars.length - 1; i++) {
    const word = chars.substring(i, i + 2);
    if (!stopWords.includes(word) && word.length === 2) {
      words.push(word);
    }
  }

  // 去重并限制数量
  return [...new Set(words)].slice(0, 10);
}

/**
 * 调用DeepSeek API（带重试）
 */
async function callDeepSeekWithRetry(messages, stream, apiConfig, retryCount = 1) {
  for (let i = 0; i <= retryCount; i++) {
    try {
      const response = await fetch(`${apiConfig.baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiConfig.apiKey}`
        },
        body: JSON.stringify({
          model: apiConfig.model,
          messages,
          temperature: 0.7,
          max_tokens: 4096,
          stream: false
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`API请求失败(${response.status}): ${errorText}`);
      }

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (e) {
      console.error(`DeepSeek API调用失败(尝试${i + 1}/${retryCount + 1}):`, e);
      if (i === retryCount) {
        throw new Error('AI服务暂时不可用，请稍后重试');
      }
      // 等待1秒后重试
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
}

/**
 * 估算token数量
 */
function estimateTokens(messages, response) {
  let total = 0;
  messages.forEach(msg => {
    total += Math.ceil((msg.content?.length || 0) * 1.5);
  });
  total += Math.ceil((response?.length || 0) * 1.5);
  return total;
}

/**
 * 记录使用量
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
