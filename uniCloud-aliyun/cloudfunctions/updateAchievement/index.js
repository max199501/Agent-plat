'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId, achievementId, title, content, summary, tags, category } = event;

  if (!userId || !achievementId) {
    return { code: -1, message: '缺少必要参数' };
  }

  try {
    const achievementsCollection = db.collection('achievements');
    const updateData = {
      updatedAt: Date.now()
    };

    if (title !== undefined) updateData.title = title;
    if (content !== undefined) updateData.content = content;
    if (summary !== undefined) updateData.summary = summary;
    if (tags !== undefined) updateData.tags = tags;
    if (category !== undefined) updateData.category = category;

    await achievementsCollection.doc(achievementId).update(updateData);

    return {
      code: 0,
      data: { _id: achievementId, ...updateData },
      message: '更新成功'
    };
  } catch (e) {
    console.error('updateAchievement error:', e);
    return {
      code: -1,
      message: '更新失败：' + e.message
    };
  }
};
