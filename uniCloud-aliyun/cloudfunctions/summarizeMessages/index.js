'use strict';

exports.main = async (event, context) => {
  const { messages } = event;

  // 优先使用前端传入的API配置，其次使用环境变量
  const apiConfig = {
    apiKey: event._apiKey || process.env.DEEPSEEK_API_KEY,
    baseUrl: event._apiBaseUrl || process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
    model: event._apiModel || process.env.DEEPSEEK_MODEL || 'deepseek-chat'
  };

  if (!messages || messages.length === 0) {
    return { code: -1, message: '消息不能为空' };
  }

  if (!apiConfig.apiKey) {
    return { code: -1, message: 'API密钥未配置' };
  }

  try {
    const summary = await callDeepSeek(messages, apiConfig);

    return {
      code: 0,
      data: {
        summary,
        originalLength: messages.length
      },
      message: '摘要生成成功'
    };
  } catch (e) {
    console.error('summarizeMessages error:', e);
    return {
      code: -1,
      message: '摘要生成失败：' + e.message
    };
  }
};

/**
 * 调用DeepSeek API生成摘要
 */
async function callDeepSeek(messages, apiConfig) {
  const systemPrompt = '请将以下对话总结为200字以内的摘要，保留关键结论和待解决问题。';

  const conversationText = messages.map(m =>
    `${m.role === 'user' ? '用户' : 'AI'}：${m.content}`
  ).join('\n');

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
        { role: 'user', content: conversationText }
      ],
      temperature: 0.3,
      max_tokens: 500
    })
  });

  if (!response.ok) {
    throw new Error(`API请求失败: ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}
