'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId, name, icon, systemPrompt, category, tags } = event;

  if (!userId || !name || !systemPrompt) {
    return { code: -1, message: '缺少必要参数' };
  }

  try {
    const agentsCollection = db.collection('agents');
    const now = Date.now();
    
    const agentData = {
      name,
      icon: icon || '🤖',
      systemPrompt,
      category: category || 'general',
      tags: tags || [],
      userId,
      createdAt: now,
      updatedAt: now,
      deleted: false
    };

    const result = await agentsCollection.add(agentData);

    return {
      code: 0,
      data: {
        _id: result.id,
        ...agentData
      },
      message: '智能体创建成功'
    };
  } catch (e) {
    console.error('createAgent error:', e);
    return {
      code: -1,
      message: '创建智能体失败：' + e.message
    };
  }
};
