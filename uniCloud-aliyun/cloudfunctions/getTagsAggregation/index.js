'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId } = event;

  if (!userId) {
    return { code: -1, message: '用户ID不能为空' };
  }

  try {
    const achievementsCollection = db.collection('achievements');

    // 聚合标签
    const result = await achievementsCollection
      .where({
        userId,
        deleted: db.command.neq(true)
      })
      .get();

    const achievements = result.data || [];

    // 统计标签使用次数
    const tagMap = new Map();
    achievements.forEach(a => {
      (a.tags || []).forEach(tag => {
        tagMap.set(tag, (tagMap.get(tag) || 0) + 1);
      });
    });

    // 获取所有分类
    const categories = [...new Set(achievements.map(a => a.category).filter(Boolean))];

    // 按使用次数排序
    const tags = Array.from(tagMap.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    return {
      code: 0,
      data: {
        tags,
        categories,
        totalAchievements: achievements.length
      },
      message: '获取成功'
    };
  } catch (e) {
    console.error('getTagsAggregation error:', e);
    return {
      code: -1,
      message: '获取标签聚合失败：' + e.message
    };
  }
};
