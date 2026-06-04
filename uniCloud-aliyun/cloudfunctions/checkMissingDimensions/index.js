'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId, content } = event;

  if (!userId || !content) {
    return { code: -1, message: '缺少必要参数' };
  }

  try {
    // 1. 从当前内容中提取提及的概念
    const mentionedConcepts = extractMentionedConcepts(content);

    if (mentionedConcepts.length === 0) {
      return { code: 0, data: null, message: '无需提示' };
    }

    // 2. 从知识图谱中查找相关概念
    const allConcepts = await db.collection('concepts')
      .where({ userId })
      .get();

    const knownConcepts = allConcepts.data || [];

    // 3. 找出与当前讨论相关但未提及的概念
    const missingDimensions = [];

    for (const concept of knownConcepts) {
      const isMentioned = mentionedConcepts.some(mc =>
        mc.includes(concept.name) || concept.name.includes(mc)
      );

      if (!isMentioned && isRelated(concept.name, mentionedConcepts)) {
        // 查找该概念的相关观点
        const opinions = await db.collection('opinions')
          .where({ userId, conceptId: concept.name })
          .orderBy('createdAt', 'desc')
          .limit(3)
          .get();

        if (opinions.data && opinions.data.length > 0) {
          missingDimensions.push({
            concept: concept.name,
            description: concept.description || '',
            relatedOpinions: opinions.data.map(o => o.content.substring(0, 100))
          });
        }
      }
    }

    if (missingDimensions.length === 0) {
      return { code: 0, data: null, message: '无需提示' };
    }

    // 生成提示文本
    const hint = `你可能还想考虑以下维度：\n${missingDimensions.map(d =>
      `- ${d.concept}：你之前提到过"${d.relatedOpinions[0]}"`
    ).join('\n')}`;

    return {
      code: 0,
      data: hint,
      message: '获取成功'
    };
  } catch (e) {
    console.error('checkMissingDimensions error:', e);
    return {
      code: -1,
      message: '检查失败：' + e.message
    };
  }
};

/**
 * 提取提及的概念
 */
function extractMentionedConcepts(content) {
  const words = [];
  const chars = content.replace(/[^\w\u4e00-\u9fa5]/g, '');

  // 提取2字词
  for (let i = 0; i < chars.length - 1; i++) {
    const word = chars.substring(i, i + 2);
    if (/^[\u4e00-\u9fa5]{2}$/.test(word)) {
      words.push(word);
    }
  }

  return [...new Set(words)];
}

/**
 * 判断是否相关（基于共现）
 */
function isRelated(conceptName, mentionedConcepts) {
  // 预定义的相关概念组
  const relatedGroups = {
    '技术': ['前端', '后端', '开发', '编程', '代码', '架构', '系统', '数据'],
    '管理': ['团队', '项目', '需求', '规划', '执行', '评估', '目标'],
    '设计': ['用户', '体验', '界面', '交互', '视觉', '产品'],
    '效率': ['时间', '工具', '流程', '自动', '优化', '提升'],
    '质量': ['测试', '评审', '标准', '规范', '检查', '反馈']
  };

  for (const [group, members] of Object.entries(relatedGroups)) {
    if (members.includes(conceptName)) {
      return mentionedConcepts.some(mc => members.includes(mc));
    }
  }

  // 默认：如果概念和提到的词有共同字，认为相关
  return mentionedConcepts.some(mc =>
    [...mc].some(char => conceptName.includes(char))
  );
}
