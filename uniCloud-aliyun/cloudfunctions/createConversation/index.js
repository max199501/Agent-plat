'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId, agentId, title = '新对话' } = event;

  if (!userId || !agentId) {
    return { code: -1, message: '缺少必要参数' };
  }

  try {
    const conversationsCollection = db.collection('conversations');
    const now = Date.now();

    const conversationData = {
      agentId,
      title,
      lastMessage: '',
      userId,
      createdAt: now,
      updatedAt: now
    };

    const result = await conversationsCollection.add(conversationData);

    return {
      code: 0,
      data: {
        _id: result.id,
        ...conversationData
      },
      message: '对话创建成功'
    };
  } catch (e) {
    console.error('createConversation error:', e);
    return {
      code: -1,
      message: '创建对话失败：' + e.message
    };
  }
};
