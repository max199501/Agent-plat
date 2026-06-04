'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { conversationId, page = 1, pageSize = 20 } = event;

  if (!conversationId) {
    return { code: -1, message: '对话ID不能为空' };
  }

  try {
    const messagesCollection = db.collection('messages');
    const skip = (page - 1) * pageSize;

    // 先获取总数
    const countResult = await messagesCollection
      .where({ conversationId })
      .count();

    // 获取消息列表
    const result = await messagesCollection
      .where({ conversationId })
      .orderBy('createdAt', 'asc')
      .skip(skip)
      .limit(pageSize)
      .get();

    return {
      code: 0,
      data: {
        messages: result.data || [],
        total: countResult.total,
        page,
        pageSize,
        hasMore: skip + pageSize < countResult.total
      },
      message: '获取成功'
    };
  } catch (e) {
    console.error('getMessages error:', e);
    return {
      code: -1,
      message: '获取消息失败：' + e.message
    };
  }
};
