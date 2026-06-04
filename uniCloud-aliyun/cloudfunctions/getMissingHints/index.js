'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId } = event;

  if (!userId) {
    return { code: -1, message: '用户ID不能为空' };
  }

  try {
    const now = Date.now();
    const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

    // 1. 获取最近讨论的概念
    const recentConcepts = await db.collection('concepts')
      .where({
        userId,
        lastReferencedAt: db.command.gte(sevenDaysAgo)
      })
      .orderBy('lastReferencedAt', 'desc')
      .limit(10)
      .get();

    const conceptNames = (recentConcepts.data || []).map(c => c.name);

    if (conceptNames.length === 0) {
      return { code: 0, data: null, message: '暂无提示' };
    }

    // 2. 查找这些概念的相关矛盾
    const contradictions = await db.collection('relations')
      .where({
        userId,
        relationType: '矛盾',
        $or: [
          { fromConceptId: db.command.in(conceptNames) },
          { toConceptId: db.command.in(conceptNames) }
        ]
      })
      .limit(5)
      .get();

    // 3. 查找未探索的相关概念
    const relations = await db.collection('relations')
      .where({
        userId,
        fromConceptId: db.command.in(conceptNames)
      })
      .get();

    const relatedIds = [...new Set((relations.data || []).map(r => r.toConceptId))];
    const unexploredIds = relatedIds.filter(id => !conceptNames.includes(id));

    let unexploredConcepts = [];
    if (unexploredIds.length > 0) {
      unexploredConcepts = await db.collection('concepts')
        .where({
          userId,
          name: db.command.in(unexploredIds)
        })
        .limit(5)
        .get();
    }

    // 生成提示列表
    const hints = [];

    if (contradictions.data && contradictions.data.length > 0) {
      for (const c of contradictions.data) {
        hints.push({
          type: 'contradiction',
          message: `你关于"${c.fromConceptId}"和"${c.toConceptId}"的观点存在矛盾，建议深入探讨`,
          severity: 'medium'
        });
      }
    }

    if (unexploredConcepts.data) {
      for (const c of unexploredConcepts.data) {
        hints.push({
          type: 'explore',
          message: `你最近讨论"${conceptNames.slice(0, 3).join('、')}"，是否想了解相关的"${c.name}"？`,
          severity: 'low'
        });
      }
    }

    return {
      code: 0,
      data: hints.length > 0 ? hints : null,
      message: '获取成功'
    };
  } catch (e) {
    console.error('getMissingHints error:', e);
    return {
      code: -1,
      message: '获取提示失败：' + e.message
    };
  }
};
