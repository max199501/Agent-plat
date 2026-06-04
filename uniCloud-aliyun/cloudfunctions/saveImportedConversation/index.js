'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const {
    userId,
    messages,
    topic,
    saveAsConversation = true,
    saveAsAchievement = false
  } = event;

  if (!userId || !messages || messages.length === 0) {
    return { code: -1, message: '缺少必要参数' };
  }

  try {
    const now = Date.now();
    const results = [];

    // 1. 保存为对话
    if (saveAsConversation) {
      // 创建或查找智能体
      let agentId = event.agentId;

      if (!agentId) {
        // 创建一个"导入"分类的智能体
        const agentResult = await db.collection('agents').add({
          name: topic ? topic.substring(0, 10) : '导入的对话',
          icon: '📥',
          systemPrompt: '你是一个对话分析助手，负责处理导入的历史对话。',
          category: 'import',
          tags: ['imported'],
          userId,
          createdAt: now,
          updatedAt: now,
          deleted: false
        });
        agentId = agentResult.id;
      }

      // 创建对话
      const conversationResult = await db.collection('conversations').add({
        agentId,
        title: topic || '导入的对话',
        lastMessage: messages[messages.length - 1]?.content?.substring(0, 100) || '',
        userId,
        createdAt: now,
        updatedAt: now
      });
      const conversationId = conversationResult.id;

      // 保存消息
      for (let i = 0; i < messages.length; i++) {
        const msg = messages[i];
        await db.collection('messages').add({
          conversationId,
          role: msg.role,
          content: msg.content,
          createdAt: now + i // 保持顺序
        });
      }

      results.push({
        type: 'conversation',
        conversationId,
        agentId,
        messageCount: messages.length
      });
    }

    // 2. 提取关键成果
    if (saveAsAchievement) {
      // 提取AI回复中最长的几条作为成果
      const aiMessages = messages.filter(m => m.role === 'assistant');
      const keyMessages = aiMessages
        .sort((a, b) => b.content.length - a.content.length)
        .slice(0, 3);

      for (const msg of keyMessages) {
        await db.collection('achievements').add({
          title: topic ? `${topic} - 关键结论` : '导入的成果',
          content: msg.content,
          summary: msg.content.substring(0, 200),
          agentId: '',
          conversationId: '',
          sourceMessageId: '',
          tags: ['imported'],
          category: 'import',
          userId,
          starCount: 0,
          deleted: false,
          createdAt: now,
          updatedAt: now
        });
      }

      results.push({
        type: 'achievement',
        count: keyMessages.length
      });
    }

    return {
      code: 0,
      data: {
        results,
        message: `成功导入 ${messages.length} 条消息`
      },
      message: '保存成功'
    };
  } catch (e) {
    console.error('saveImportedConversation error:', e);
    return {
      code: -1,
      message: '保存失败：' + e.message
    };
  }
};
