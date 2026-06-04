'use strict';
const db = uniCloud.database();

exports.main = async (event, context) => {
  const { userId, period = 'weekly' } = event;

  if (!userId) {
    return { code: -1, message: '用户ID不能为空' };
  }

  try {
    const now = Date.now();
    let startTime;

    if (period === 'weekly') {
      startTime = now - 7 * 24 * 60 * 60 * 1000;
    } else if (period === 'monthly') {
      startTime = now - 30 * 24 * 60 * 60 * 1000;
    } else {
      startTime = now - 7 * 24 * 60 * 60 * 1000;
    }

    const usageCollection = db.collection('usageStats');

    // 获取使用记录
    const records = await usageCollection
      .where({
        userId,
        createdAt: db.command.gte(startTime)
      })
      .get();

    const usageRecords = records.data || [];

    // 按模块统计
    const moduleStats = new Map();
    let totalTokens = 0;
    let totalCalls = 0;

    usageRecords.forEach(record => {
      totalTokens += record.tokens || 0;
      totalCalls++;

      if (!moduleStats.has(record.module)) {
        moduleStats.set(record.module, {
          module: record.module,
          calls: 0,
          tokens: 0
        });
      }
      const stat = moduleStats.get(record.module);
      stat.calls++;
      stat.tokens += record.tokens || 0;
    });

    // 按天统计
    const dailyStats = new Map();
    usageRecords.forEach(record => {
      const day = new Date(record.createdAt).toLocaleDateString();
      if (!dailyStats.has(day)) {
        dailyStats.set(day, { calls: 0, tokens: 0 });
      }
      const stat = dailyStats.get(day);
      stat.calls++;
      stat.tokens += record.tokens || 0;
    });

    // 估算费用（DeepSeek: 约0.5元/百万tokens）
    const estimatedCost = (totalTokens / 1000000) * 0.5;

    return {
      code: 0,
      data: {
        period,
        summary: {
          totalCalls,
          totalTokens,
          estimatedCost: Math.round(estimatedCost * 100) / 100,
          daysActive: dailyStats.size
        },
        moduleStats: Array.from(moduleStats.values()).sort((a, b) => b.tokens - a.tokens),
        dailyStats: Array.from(dailyStats.entries()).map(([day, stats]) => ({
          date: day,
          ...stats
        })).sort((a, b) => a.date.localeCompare(b.date))
      },
      message: '获取成功'
    };
  } catch (e) {
    console.error('getUsageReport error:', e);
    return {
      code: -1,
      message: '获取报告失败：' + e.message
    };
  }
};
