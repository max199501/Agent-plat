'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const {
    userId,
    page = 1,
    pageSize = 20,
    agentId,
    tag,
    category,
    startTime,
    endTime
  } = event;

  if (!userId) {
    return { code: -1, message: '用户ID不能为空' };
  }

  try {
    const achievementsCollection = db.collection('achievements');
    const skip = (page - 1) * pageSize;
    const whereCondition = {
      userId,
      deleted: db.command.neq(true)
    };

    // 筛选条件
    if (agentId) {
      whereCondition.agentId = agentId;
    }
    if (tag) {
      whereCondition.tags = tag;
    }
    if (category) {
      whereCondition.category = category;
    }
    if (startTime || endTime) {
      whereCondition.createdAt = {};
      if (startTime) whereCondition.createdAt.$gte = startTime;
      if (endTime) whereCondition.createdAt.$lte = endTime;
    }

    // 获取总数
    const countResult = await achievementsCollection
      .where(whereCondition)
      .count();

    // 获取列表（只查询必要字段，不查完整content）
    const result = await achievementsCollection
      .where(whereCondition)
      .orderBy('createdAt', 'desc')
      .skip(skip)
      .limit(pageSize)
      .field({
        _id: true,
        title: true,
        summary: true,
        agentId: true,
        tags: true,
        category: true,
        starCount: true,
        createdAt: true,
        updatedAt: true
      })
      .get();

    return {
      code: 0,
      data: {
        achievements: result.data || [],
        total: countResult.total,
        page,
        pageSize,
        hasMore: skip + pageSize < countResult.total
      },
      message: '获取成功'
    };
  } catch (e) {
    console.error('getAchievements error:', e);
    return {
      code: -1,
      message: '获取成果列表失败：' + e.message
    };
  }
};
