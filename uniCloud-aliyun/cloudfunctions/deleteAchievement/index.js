'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId, achievementId } = event;

  if (!userId || !achievementId) {
    return { code: -1, message: '缺少必要参数' };
  }

  try {
    const achievementsCollection = db.collection('achievements');

    // 软删除
    await achievementsCollection.doc(achievementId).update({
      deleted: true,
      updatedAt: Date.now()
    });

    return {
      code: 0,
      message: '删除成功'
    };
  } catch (e) {
    console.error('deleteAchievement error:', e);
    return {
      code: -1,
      message: '删除失败：' + e.message
    };
  }
};
