'use strict';

exports.main = async (event, context) => {
  const { content, format = 'general' } = event;

  if (!content) {
    return { code: -1, message: '内容不能为空' };
  }

  try {
    const messages = parseConversation(content, format);
    const topic = extractTopic(messages);

    return {
      code: 0,
      data: {
        messages,
        topic,
        messageCount: messages.length
      },
      message: '解析成功'
    };
  } catch (e) {
    console.error('parseImportedConversation error:', e);
    return {
      code: -1,
      message: '解析失败：' + e.message
    };
  }
};

/**
 * 解析对话内容
 */
function parseConversation(content, format) {
  const lines = content.split('\n');
  const messages = [];
  let currentRole = null;
  let currentContent = [];

  // 根据格式选择不同的角色识别模式
  const patterns = getRolePatterns(format);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    let matched = false;

    // 检查是否是用户发言
    for (const pattern of patterns.user) {
      const match = line.match(pattern);
      if (match) {
        // 保存上一条消息
        if (currentRole && currentContent.length > 0) {
          messages.push({
            role: currentRole,
            content: currentContent.join('\n').trim()
          });
        }
        currentRole = 'user';
        currentContent = [line.replace(match[0], '').trim()];
        matched = true;
        break;
      }
    }

    if (matched) continue;

    // 检查是否是AI发言
    for (const pattern of patterns.ai) {
      const match = line.match(pattern);
      if (match) {
        if (currentRole && currentContent.length > 0) {
          messages.push({
            role: currentRole,
            content: currentContent.join('\n').trim()
          });
        }
        currentRole = 'assistant';
        currentContent = [line.replace(match[0], '').trim()];
        matched = true;
        break;
      }
    }

    if (matched) continue;

    // 无角色标签，作为当前角色的继续
    if (currentRole) {
      currentContent.push(line);
    }
  }

  // 保存最后一条消息
  if (currentRole && currentContent.length > 0) {
    messages.push({
      role: currentRole,
      content: currentContent.join('\n').trim()
    });
  }

  return messages;
}

/**
 * 获取各格式的角色识别模式
 */
function getRolePatterns(format) {
  const patterns = {
    user: [
      /^用户[:：]\s*/,
      /^我[:：]\s*/,
      /^User[:：]\s*/i,
      /^Me[:：]\s*/i,
      /^👉\s*/,
      /^Q[:：]\s*/i
    ],
    ai: [
      /^助手[:：]\s*/,
      /^AI[:：]\s*/i,
      /^Assistant[:：]\s*/i,
      /^DeepSeek[:：]\s*/i,
      /^豆包[:：]\s*/,
      /^ChatGPT[:：]\s*/i,
      /^🤖\s*/,
      /^A[:：]\s*/i,
      /^客服[:：]\s*/
    ]
  };

  // 特定格式补充
  if (format === 'doubao') {
    patterns.user = [/^用户[:：]\s*/];
    patterns.ai = [/^助手[:：]\s*/, /^豆包[:：]\s*/];
  } else if (format === 'deepseek') {
    patterns.user = [/^User[:：]\s*/i, /^用户[:：]\s*/];
    patterns.ai = [/^Assistant[:：]\s*/i, /^DeepSeek[:：]\s*/i];
  }

  return patterns;
}

/**
 * 提取主题
 */
function extractTopic(messages) {
  // 取用户前几条消息的关键内容作为主题
  const userMessages = messages
    .filter(m => m.role === 'user')
    .slice(0, 3);

  if (userMessages.length === 0) return '导入的对话';

  const combined = userMessages.map(m => m.content).join(' ');

  // 取前30个字作为主题
  const topic = combined.replace(/[^\w\u4e00-\u9fa5]/g, ' ').trim().substring(0, 30);
  return topic || '导入的对话';
}
