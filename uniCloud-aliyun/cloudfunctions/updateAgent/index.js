'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId, agentId, systemPrompt, name, icon, category, tags } = event;

  if (!userId || !agentId) {
    return { code: -1, message: '缺少必要参数' };
  }

  try {
    const agentsCollection = db.collection('agents');
    const updateData = {
      updatedAt: Date.now()
    };

    if (systemPrompt !== undefined) updateData.systemPrompt = systemPrompt;
    if (name !== undefined) updateData.name = name;
    if (icon !== undefined) updateData.icon = icon;
    if (category !== undefined) updateData.category = category;
    if (tags !== undefined) updateData.tags = tags;

    await agentsCollection.doc(agentId).update(updateData);

    return {
      code: 0,
      data: { _id: agentId, ...updateData },
      message: '更新成功'
    };
  } catch (e) {
    console.error('updateAgent error:', e);
    return {
      code: -1,
      message: '更新失败：' + e.message
    };
  }
};
