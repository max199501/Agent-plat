'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId, achievementIds } = event;

  if (!userId) {
    return { code: -1, message: '用户ID不能为空' };
  }

  try {
    const achievementsCollection = db.collection('achievements');
    let query = {
      userId,
      deleted: db.command.neq(true)
    };

    // 如果指定了ID列表，只导出指定的
    if (achievementIds && achievementIds.length > 0) {
      query._id = db.command.in(achievementIds);
    }

    const result = await achievementsCollection
      .where(query)
      .orderBy('createdAt', 'desc')
      .get();

    const achievements = result.data || [];

    if (achievements.length === 0) {
      return { code: -1, message: '没有可导出的成果' };
    }

    // 生成Markdown文件和metadata
    const files = [];
    const metadata = {
      exportTime: new Date().toISOString(),
      total: achievements.length,
      achievements: []
    };

    achievements.forEach((a, index) => {
      const fileName = `${a.title.replace(/[\\/:*?"<>|]/g, '_')}.md`;
      const content = `# ${a.title}\n\n${a.content}\n\n---\n*标签：${(a.tags || []).join('、')}*\n*分类：${a.category || '通用'}*\n*创建时间：${new Date(a.createdAt).toLocaleString()}*`;

      files.push({
        fileName,
        content
      });

      metadata.achievements.push({
        title: a.title,
        fileName,
        tags: a.tags,
        category: a.category,
        createdAt: a.createdAt
      });
    });

    // 添加metadata.json
    files.push({
      fileName: 'metadata.json',
      content: JSON.stringify(metadata, null, 2)
    });

    // 由于uniCloud限制，这里返回文件内容列表，由前端处理下载
    return {
      code: 0,
      data: {
        files,
        total: achievements.length
      },
      message: '导出成功'
    };
  } catch (e) {
    console.error('exportAchievements error:', e);
    return {
      code: -1,
      message: '导出失败：' + e.message
    };
  }
};
