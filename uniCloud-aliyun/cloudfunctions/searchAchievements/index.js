'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId, keyword, page = 1, pageSize = 20 } = event;

  if (!userId || !keyword) {
    return { code: -1, message: '缺少必要参数' };
  }

  try {
    const achievementsCollection = db.collection('achievements');
    const skip = (page - 1) * pageSize;

    // 使用全文索引搜索
    const result = await achievementsCollection
      .where({
        userId,
        deleted: db.command.neq(true),
        $or: [
          { content: new RegExp(keyword, 'i') },
          { title: new RegExp(keyword, 'i') },
          { summary: new RegExp(keyword, 'i') },
          { tags: new RegExp(keyword, 'i') }
        ]
      })
      .orderBy('createdAt', 'desc')
      .skip(skip)
      .limit(pageSize)
      .get();

    // 获取总数
    const countResult = await achievementsCollection
      .where({
        userId,
        deleted: db.command.neq(true),
        $or: [
          { content: new RegExp(keyword, 'i') },
          { title: new RegExp(keyword, 'i') },
          { summary: new RegExp(keyword, 'i') },
          { tags: new RegExp(keyword, 'i') }
        ]
      })
      .count();

    return {
      code: 0,
      data: {
        achievements: result.data || [],
        total: countResult.total,
        page,
        pageSize,
        hasMore: skip + pageSize < countResult.total
      },
      message: '搜索成功'
    };
  } catch (e) {
    console.error('searchAchievements error:', e);
    return {
      code: -1,
      message: '搜索失败：' + e.message
    };
  }
};
