'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const {
    userId,
    title,
    content,
    summary,
    agentId,
    conversationId,
    sourceMessageId,
    tags,
    category
  } = event;

  if (!userId || !title || !content) {
    return { code: -1, message: '缺少必要参数' };
  }

  try {
    const achievementsCollection = db.collection('achievements');
    const now = Date.now();

    const achievementData = {
      title,
      content,
      summary: summary || content.substring(0, 200),
      agentId: agentId || '',
      conversationId: conversationId || '',
      sourceMessageId: sourceMessageId || '',
      tags: tags || [],
      category: category || 'general',
      userId,
      starCount: 0,
      deleted: false,
      createdAt: now,
      updatedAt: now
    };

    const result = await achievementsCollection.add(achievementData);

    return {
      code: 0,
      data: {
        _id: result.id,
        ...achievementData
      },
      message: '成果已存入成果库'
    };
  } catch (e) {
    console.error('saveAchievement error:', e);
    return {
      code: -1,
      message: '保存失败：' + e.message
    };
  }
};
