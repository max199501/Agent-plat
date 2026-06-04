'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId, content } = event;

  if (!userId || !content) {
    return { code: -1, message: '缺少必要参数' };
  }

  try {
    // 1. 提取当前表达的观点
    const currentStance = extractCurrentStance(content);

    if (!currentStance) {
      return { code: 0, data: null, message: '未检测到明确观点' };
    }

    // 2. 查找历史观点
    const conceptName = currentStance.concept;
    const historicalOpinions = await db.collection('opinions')
      .where({ userId, conceptId: conceptName })
      .orderBy('createdAt', 'desc')
      .limit(20)
      .get();

    if (!historicalOpinions.data || historicalOpinions.data.length === 0) {
      return { code: 0, data: null, message: '无历史观点可对比' };
    }

    // 3. 对比检测矛盾
    const contradictions = [];
    for (const history of historicalOpinions.data) {
      if (history.stance !== 'neutral' && history.stance !== currentStance.stance) {
        contradictions.push({
          concept: conceptName,
          currentStance: currentStance.stance,
          currentContent: currentStance.content.substring(0, 200),
          historicalStance: history.stance,
          historicalContent: history.content.substring(0, 200),
          historicalTime: history.createdAt,
          severity: 'medium'
        });
      }
    }

    if (contradictions.length === 0) {
      return { code: 0, data: null, message: '无矛盾' };
    }

    // 生成提示文本
    const hint = `⚠️ 我发现你的观点似乎发生了变化：\n${contradictions.map(c =>
      `关于"${c.concept}"：你现在${c.currentStance === 'support' ? '支持' : '反对'}，但你之前${c.historicalStance === 'support' ? '支持' : '反对'}过（"${c.historicalContent}"）。是否想重新审视这个观点？`
    ).join('\n\n')}`;

    return {
      code: 0,
      data: hint,
      message: '检测完成'
    };
  } catch (e) {
    console.error('checkContradictions error:', e);
    return {
      code: -1,
      message: '矛盾检测失败：' + e.message
    };
  }
};

/**
 * 提取当前观点
 */
function extractCurrentStance(content) {
  const supportPatterns = [
    { pattern: /我认为(.+?)是好的/, stance: 'support' },
    { pattern: /(支持|赞同|推荐|提倡)(.+)/, stance: 'support' },
    { pattern: /(.+?)很重要/, stance: 'support' },
    { pattern: /(.+?)效率高/, stance: 'support' },
    { pattern: /(.+?)成本低/, stance: 'support' }
  ];

  const opposePatterns = [
    { pattern: /我认为(.+?)不好/, stance: 'oppose' },
    { pattern: /(反对|不赞同|否定|质疑)(.+)/, stance: 'oppose' },
    { pattern: /(.+?)有问题/, stance: 'oppose' },
    { pattern: /(.+?)效率低/, stance: 'oppose' },
    { pattern: /(.+?)成本高/, stance: 'oppose' },
    { pattern: /(.+?)风险/, stance: 'oppose' }
  ];

  // 提取主题概念
  const chars = content.replace(/[^\w\u4e00-\u9fa5]/g, '');
  const words = [];
  for (let i = 0; i < chars.length - 1; i++) {
    const word = chars.substring(i, i + 2);
    if (/^[\u4e00-\u9fa5]{2}$/.test(word) && !['我们', '他们', '这个', '那个', '什么', '怎么', '可以', '没有', '如果', '因为', '所以', '但是', '而且', '或者'].includes(word)) {
      words.push(word);
    }
  }

  // 找最长匹配的句子
  const sentences = content.split(/[。！？\n]/);

  for (const sentence of sentences) {
    // 检查支持
    for (const { pattern, stance } of supportPatterns) {
      const match = sentence.match(pattern);
      if (match) {
        // 提取概念
        const relevantWord = match[1]?.trim() || words[0];
        if (relevantWord && relevantWord.length >= 2) {
          return {
            concept: relevantWord,
            stance,
            content: sentence.trim()
          };
        }
      }
    }

    // 检查反对
    for (const { pattern, stance } of opposePatterns) {
      const match = sentence.match(pattern);
      if (match) {
        const relevantWord = match[2]?.trim() || words[0];
        if (relevantWord && relevantWord.length >= 2) {
          return {
            concept: relevantWord,
            stance,
            content: sentence.trim()
          };
        }
      }
    }
  }

  // 如果没匹配到模式，但有2字词，认为是中性观点
  if (words.length > 0) {
    return {
      concept: words[0],
      stance: 'neutral',
      content: content.substring(0, 100)
    };
  }

  return null;
}
