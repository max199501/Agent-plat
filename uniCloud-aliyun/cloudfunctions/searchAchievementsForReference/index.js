'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId, keyword = '' } = event;

  if (!userId) {
    return { code: -1, message: '用户ID不能为空' };
  }

  try {
    const achievementsCollection = db.collection('achievements');

    let result;
    if (keyword.trim()) {
      // 关键词搜索
      result = await achievementsCollection
        .where({
          userId,
          deleted: db.command.neq(true),
          $or: [
            { title: new RegExp(keyword, 'i') },
            { summary: new RegExp(keyword, 'i') },
            { tags: new RegExp(keyword, 'i') }
          ]
        })
        .orderBy('createdAt', 'desc')
        .limit(20)
        .field({
          _id: true,
          title: true,
          summary: true,
          content: true,
          tags: true,
          createdAt: true
        })
        .get();
    } else {
      // 最近使用的成果
      result = await achievementsCollection
        .where({
          userId,
          deleted: db.command.neq(true)
        })
        .orderBy('updatedAt', 'desc')
        .limit(20)
        .field({
          _id: true,
          title: true,
          summary: true,
          content: true,
          tags: true,
          createdAt: true
        })
        .get();
    }

    return {
      code: 0,
      data: result.data || [],
      message: '获取成功'
    };
  } catch (e) {
    console.error('searchAchievementsForReference error:', e);
    return {
      code: -1,
      message: '搜索失败：' + e.message
    };
  }
};
