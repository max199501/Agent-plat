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
    const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;

    // 1. 近期关注概念（最近7天提及的概念）
    const recentConcepts = await db.collection('concepts')
      .where({
        userId,
        lastReferencedAt: db.command.gte(sevenDaysAgo)
      })
      .orderBy('lastReferencedAt', 'desc')
      .get();

    // 2. 所有概念（含使用频率）
    const allConcepts = await db.collection('concepts')
      .where({ userId })
      .get();

    // 计算每个概念的观点数量
    const conceptOpinionCounts = {};
    for (const concept of (allConcepts.data || [])) {
      const count = await db.collection('opinions')
        .where({ userId, conceptId: concept.name })
        .count();
      conceptOpinionCounts[concept.name] = count.total;
    }

    const conceptCloud = (allConcepts.data || []).map(c => ({
      name: c.name,
      weight: conceptOpinionCounts[c.name] || 1,
      lastReferencedAt: c.lastReferencedAt
    })).sort((a, b) => b.weight - a.weight);

    // 3. 观点演变（最近30天）
    const recentOpinions = await db.collection('opinions')
      .where({
        userId,
        createdAt: db.command.gte(thirtyDaysAgo)
      })
      .orderBy('createdAt', 'asc')
      .get();

    // 按概念分组
    const timelineMap = new Map();
    for (const opinion of (recentOpinions.data || [])) {
      if (!timelineMap.has(opinion.conceptId)) {
        timelineMap.set(opinion.conceptId, []);
      }
      timelineMap.get(opinion.conceptId).push({
        content: opinion.content,
        stance: opinion.stance,
        time: opinion.createdAt
      });
    }

    const timeline = Array.from(timelineMap.entries()).map(([concept, opinions]) => ({
      concept,
      opinions
    }));

    // 4. 当前矛盾
    const contradictions = await db.collection('relations')
      .where({
        userId,
        relationType: '矛盾',
        createdAt: db.command.gte(sevenDaysAgo)
      })
      .get();

    const contradictionList = contradictions.data || [];

    // 5. 缺失维度（当前进行中的论证）
    const missingDimensions = await getMissingDimensions(userId);

    return {
      code: 0,
      data: {
        conceptCloud,
        timeline,
        contradictions: contradictionList,
        missingDimensions,
        summary: {
          totalConcepts: (allConcepts.data || []).length,
          recentConceptsCount: (recentConcepts.data || []).length,
          recentOpinionsCount: (recentOpinions.data || []).length,
          activeContradictions: contradictionList.length
        }
      },
      message: '获取成功'
    };
  } catch (e) {
    console.error('getThinkingReport error:', e);
    return {
      code: -1,
      message: '获取报告失败：' + e.message
    };
  }
};

/**
 * 获取缺失维度
 */
async function getMissingDimensions(userId) {
  try {
    // 获取最近10条观点对应的概念
    const recentOpinions = await db.collection('opinions')
      .where({ userId })
      .orderBy('createdAt', 'desc')
      .limit(10)
      .get();

    const conceptIds = [...new Set((recentOpinions.data || []).map(o => o.conceptId))];

    // 查找这些概念相关的其他概念
    const relations = await db.collection('relations')
      .where({
        userId,
        fromConceptId: db.command.in(conceptIds)
      })
      .get();

    const relatedConceptIds = [...new Set((relations.data || []).map(r => r.toConceptId))];

    // 排除已有关注的概念
    const missingIds = relatedConceptIds.filter(id => !conceptIds.includes(id));

    if (missingIds.length === 0) return [];

    const missingConcepts = await db.collection('concepts')
      .where({
        userId,
        name: db.command.in(missingIds)
      })
      .get();

    return (missingConcepts.data || []).map(c => ({
      concept: c.name,
      description: c.description
    }));
  } catch (e) {
    console.error('getMissingDimensions error:', e);
    return [];
  }
}
