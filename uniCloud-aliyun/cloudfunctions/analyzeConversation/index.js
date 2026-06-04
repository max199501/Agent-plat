'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId, content, response, sourceConversationId, source } = event;

  if (!userId || !content) {
    return { code: -1, message: '缺少必要参数' };
  }

  try {
    // 1. 提取概念（简化版：正则+关键词）
    const concepts = extractConcepts(content, response);

    // 2. 提取观点
    const opinions = extractOpinions(content, response, concepts);

    // 3. 检测关系
    const relations = detectRelations(concepts, opinions);

    // 4. 保存到数据库
    await saveToKnowledgeGraph(userId, concepts, opinions, relations, sourceConversationId);

    return {
      code: 0,
      data: {
        conceptsExtracted: concepts.length,
        opinionsExtracted: opinions.length,
        relationsDetected: relations.length
      },
      message: '分析完成'
    };
  } catch (e) {
    console.error('analyzeConversation error:', e);
    return {
      code: -1,
      message: '分析失败：' + e.message
    };
  }
};

/**
 * 提取概念（简化版）
 */
function extractConcepts(userContent, aiResponse) {
  const text = (userContent + ' ' + (aiResponse || '')).toLowerCase();
  const concepts = [];

  // 预定义概念模式
  const patterns = [
    // 技术概念
    { pattern: /(前端|后端|全栈|云计算|大数据|人工智能|机器学习|深度学习|区块链|物联网|微服务|容器化|DevOps)/gi, category: 'technology' },
    // 管理概念
    { pattern: /(敏捷|Scrum|看板|项目管理|需求分析|架构设计|代码评审|单元测试|持续集成|部署)/gi, category: 'management' },
    // 领域概念
    { pattern: /(远程办公|协作|效率|生产率|创新|创业|产品|设计|用户体验|数据分析|安全|隐私)/gi, category: 'domain' },
    // 方法论
    { pattern: /(OKR|KPI|GTD|番茄工作法|复盘|反思|规划|执行|评估|改进)/gi, category: 'methodology' }
  ];

  const seen = new Set();

  patterns.forEach(({ pattern, category }) => {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const name = match[1].toLowerCase();
      if (!seen.has(name)) {
        seen.add(name);
        concepts.push({
          name,
          category,
          source: match[0]
        });
      }
    }
  });

  // 提取中文2字词作为补充概念
  const chars = text.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '');
  for (let i = 0; i < chars.length - 1; i++) {
    const word = chars.substring(i, i + 2);
    if (/^[\u4e00-\u9fa5]{2}$/.test(word)) {
      if (!seen.has(word) && !['我们', '他们', '这个', '那个', '什么', '怎么', '可以', '没有', '如果', '因为', '所以', '但是', '而且', '或者', '虽然', '然后', '之后', '目前', '当前', '现在', '未来', '过去'].includes(word)) {
        seen.add(word);
        concepts.push({
          name: word,
          category: 'general',
          source: word
        });
      }
    }
  }

  return concepts.slice(0, 20); // 最多返回20个
}

/**
 * 提取观点（简化版）
 */
function extractOpinions(userContent, aiResponse, concepts) {
  const opinions = [];
  const text = userContent + ' ' + (aiResponse || '');

  // 立场关键词
  const supportPatterns = [
    /(支持|赞同|同意|认可|推荐|提倡|鼓励|有利于|促进|提升|改善|优化)/g,
    /(我认为(.+?)是好的?)/g,
    /(我觉得(.+?)不错)/g,
    /(建议|应该|需要)(.+?)(实施|采用|使用|加强)/g
  ];

  const opposePatterns = [
    /(反对|不同意|不认同|否定|质疑|批评|不利于|阻碍|降低|恶化|问题|风险)/g,
    /(我认为(.+?)不好|不行|有问题)/g,
    /(担心|忧虑|顾虑)(.+?)(问题|风险)/g
  ];

  // 为每个概念查找相关观点
  concepts.forEach(concept => {
    const conceptRegex = new RegExp(concept.name, 'i');

    // 检查支持立场
    let stance = 'neutral';
    let opinionContent = '';

    for (const pattern of supportPatterns) {
      const match = text.match(pattern);
      if (match && conceptRegex.test(text)) {
        // 找到包含该概念的支持观点
        const sentences = text.split(/[。！？\n]/);
        for (const sentence of sentences) {
          if (conceptRegex.test(sentence) && pattern.test(sentence)) {
            opinionContent = sentence.trim();
            stance = 'support';
            break;
          }
        }
        if (stance === 'support') break;
      }
    }

    if (stance === 'neutral') {
      for (const pattern of opposePatterns) {
        const match = text.match(pattern);
        if (match && conceptRegex.test(text)) {
          const sentences = text.split(/[。！？\n]/);
          for (const sentence of sentences) {
            if (conceptRegex.test(sentence) && pattern.test(sentence)) {
              opinionContent = sentence.trim();
              stance = 'oppose';
              break;
            }
          }
          if (stance === 'oppose') break;
        }
      }
    }

    if (stance !== 'neutral' && opinionContent) {
      opinions.push({
        conceptId: concept.name,
        conceptName: concept.name,
        content: opinionContent,
        stance
      });
    }
  });

  return opinions;
}

/**
 * 检测关系（简化版）
 */
function detectRelations(concepts, opinions) {
  const relations = [];
  const conceptPairs = [];

  // 生成概念对
  for (let i = 0; i < concepts.length; i++) {
    for (let j = i + 1; j < concepts.length; j++) {
      conceptPairs.push({ from: concepts[i], to: concepts[j] });
    }
  }

  // 基于观点的关系检测
  opinions.forEach(opinion => {
    if (opinion.stance === 'support') {
      // 支持某个概念
      conceptPairs.forEach(pair => {
        if (pair.from.name === opinion.conceptName || pair.to.name === opinion.conceptName) {
          relations.push({
            fromConceptId: pair.from.name,
            toConceptId: pair.to.name,
            relationType: '关联',
            source: opinion.content
          });
        }
      });
    } else if (opinion.stance === 'oppose') {
      // 反对某个概念
      conceptPairs.forEach(pair => {
        if (pair.from.name === opinion.conceptName || pair.to.name === opinion.conceptName) {
          relations.push({
            fromConceptId: pair.from.name,
            toConceptId: pair.to.name,
            relationType: '矛盾',
            source: opinion.content
          });
        }
      });
    }
  });

  return relations.slice(0, 10);
}

/**
 * 保存到知识图谱
 */
async function saveToKnowledgeGraph(userId, concepts, opinions, relations, sourceConversationId) {
  const now = Date.now();

  // 保存概念
  for (const concept of concepts) {
    try {
      const existing = await db.collection('concepts')
        .where({ userId, name: concept.name })
        .get();

      if (existing.data.length > 0) {
        await db.collection('concepts').doc(existing.data[0]._id).update({
          lastReferencedAt: now,
          description: concept.category
        });
      } else {
        await db.collection('concepts').add({
          name: concept.name,
          description: concept.category,
          userId,
          createdAt: now,
          lastReferencedAt: now
        });
      }
    } catch (e) {
      console.error('保存概念失败:', concept.name, e);
    }
  }

  // 保存观点
  for (const opinion of opinions) {
    try {
      await db.collection('opinions').add({
        conceptId: opinion.conceptId,
        content: opinion.content.substring(0, 500),
        stance: opinion.stance,
        sourceMessageId: '',
        sourceConversationId: sourceConversationId || '',
        userId,
        createdAt: now
      });
    } catch (e) {
      console.error('保存观点失败:', e);
    }
  }

  // 保存关系
  for (const relation of relations) {
    try {
      await db.collection('relations').add({
        fromConceptId: relation.fromConceptId,
        toConceptId: relation.toConceptId,
        relationType: relation.relationType,
        userId,
        createdAt: now
      });
    } catch (e) {
      console.error('保存关系失败:', e);
    }
  }
}
