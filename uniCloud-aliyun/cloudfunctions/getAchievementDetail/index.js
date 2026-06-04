'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId, achievementId } = event;

  if (!userId || !achievementId) {
    return { code: -1, message: '缺少必要参数' };
  }

  try {
    const achievementsCollection = db.collection('achievements');
    const result = await achievementsCollection.doc(achievementId).get();

    if (!result.data || result.data.length === 0) {
      return { code: -1, message: '成果不存在' };
    }

    const achievement = result.data[0];

    // 如果有关联智能体，获取智能体信息
    let agent = null;
    if (achievement.agentId) {
      try {
        const agentResult = await db.collection('agents').doc(achievement.agentId).get();
        if (agentResult.data && agentResult.data.length > 0) {
          agent = agentResult.data[0];
        }
      } catch (e) {
        console.error('获取智能体信息失败:', e);
      }
    }

    return {
      code: 0,
      data: {
        ...achievement,
        agent
      },
      message: '获取成功'
    };
  } catch (e) {
    console.error('getAchievementDetail error:', e);
    return {
      code: -1,
      message: '获取详情失败：' + e.message
    };
  }
};
