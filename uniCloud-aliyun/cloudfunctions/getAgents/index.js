'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId } = event;
  
  if (!userId) {
    return { code: -1, message: '用户ID不能为空' };
  }

  try {
    const agentsCollection = db.collection('agents');
    const result = await agentsCollection
      .where({ userId, deleted: db.command.neq(true) })
      .orderBy('updatedAt', 'desc')
      .get();

    return {
      code: 0,
      data: result.data || [],
      message: '获取成功'
    };
  } catch (e) {
    console.error('getAgents error:', e);
    return {
      code: -1,
      message: '获取智能体列表失败：' + e.message
    };
  }
};
