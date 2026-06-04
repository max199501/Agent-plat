<template>
  <view class="report-page" :style="{ paddingTop: statusBarHeight + 'px' }">
    <!-- 顶部 -->
    <view class="header">
      <text class="header-title">思想演化报告</text>
      <view class="header-actions">
        <view class="header-btn" @tap="refreshReport">
          <text class="btn-icon">🔄</text>
        </view>
      </view>
    </view>

    <scroll-view
      class="report-scroll"
      scroll-y
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
    >
      <view v-if="loading" class="skeleton-list">
        <view v-for="i in 4" :key="i" class="skeleton-section">
          <view class="skeleton skeleton-header" />
          <view class="skeleton skeleton-content" />
          <view class="skeleton skeleton-content short" />
        </view>
      </view>

      <view v-else class="report-content">
        <!-- 概览 -->
        <view class="summary-cards">
          <view class="summary-card">
            <text class="summary-number">{{ report.summary?.totalConcepts || 0 }}</text>
            <text class="summary-label">关注概念</text>
          </view>
          <view class="summary-card">
            <text class="summary-number">{{ report.summary?.recentOpinionsCount || 0 }}</text>
            <text class="summary-label">近期观点</text>
          </view>
          <view class="summary-card">
            <text class="summary-number">{{ report.summary?.activeContradictions || 0 }}</text>
            <text class="summary-label">待解矛盾</text>
          </view>
          <view class="summary-card">
            <text class="summary-number">{{ report.summary?.recentConceptsCount || 0 }}</text>
            <text class="summary-label">近7天活跃</text>
          </view>
        </view>

        <!-- 概念词云 -->
        <view class="section">
          <text class="section-title">关注概念</text>
          <view class="concept-cloud">
            <text
              v-for="concept in report.conceptCloud?.slice(0, 30)"
              :key="concept.name"
              :class="['cloud-tag', getWeightClass(concept.weight)]"
              @tap="showConceptDetail(concept)"
            >{{ concept.name }}</text>
          </view>
        </view>

        <!-- 观点演变时间线 -->
        <view class="section">
          <text class="section-title">观点演变</text>
          <view v-if="report.timeline && report.timeline.length > 0" class="timeline">
            <view
              v-for="(item, index) in report.timeline"
              :key="index"
              class="timeline-item"
            >
              <view class="timeline-dot" />
              <view class="timeline-content">
                <text class="timeline-concept">{{ item.concept }}</text>
                <view
                  v-for="(opinion, oi) in item.opinions?.slice(0, 3)"
                  :key="oi"
                  :class="['opinion-bubble', opinion.stance]"
                >
                  <text class="opinion-stance">
                    {{ opinion.stance === 'support' ? '👍 支持' : opinion.stance === 'oppose' ? '👎 反对' : '💬 中性' }}
                  </text>
                  <text class="opinion-text">{{ opinion.content.substring(0, 100) }}</text>
                </view>
              </view>
            </view>
          </view>
          <view v-else class="empty-section">
            <text class="empty-text">尚无观点记录，开始对话来积累观点吧</text>
          </view>
        </view>

        <!-- 矛盾检测 -->
        <view class="section">
          <text class="section-title">近期矛盾</text>
          <view v-if="report.contradictions && report.contradictions.length > 0" class="contradiction-list">
            <view
              v-for="(item, index) in report.contradictions"
              :key="index"
              class="contradiction-item"
            >
              <text class="contradiction-icon">⚠️</text>
              <view class="contradiction-info">
                <text class="contradiction-text">
                  {{ item.fromConceptId }} → {{ item.toConceptId }}
                </text>
                <text class="contradiction-type">{{ item.relationType }}</text>
              </view>
            </view>
          </view>
          <view v-else class="empty-section">
            <text class="empty-text">暂无检测到矛盾</text>
          </view>
        </view>

        <!-- 缺失维度 -->
        <view class="section">
          <text class="section-title">可探索的维度</text>
          <view v-if="report.missingDimensions && report.missingDimensions.length > 0" class="dimension-list">
            <view
              v-for="(item, index) in report.missingDimensions"
              :key="index"
              class="dimension-item"
            >
              <text class="dimension-icon">💡</text>
              <view class="dimension-info">
                <text class="dimension-name">{{ item.concept }}</text>
                <text class="dimension-desc">{{ item.description || '相关概念' }}</text>
              </view>
            </view>
          </view>
          <view v-else class="empty-section">
            <text class="empty-text">继续深入对话，会发现更多可探索的维度</text>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, onMounted } from 'vue'

const statusBarHeight = ref(44)
const report = ref({
  conceptCloud: [],
  timeline: [],
  contradictions: [],
  missingDimensions: [],
  summary: {}
})
const loading = ref(true)
const refreshing = ref(false)

onMounted(() => {
  const sysInfo = uni.getSystemInfoSync()
  statusBarHeight.value = sysInfo.statusBarHeight || 44
  loadReport()
})

async function loadReport() {
  loading.value = true
  try {
    const result = await uniCloud.callFunction({
      name: 'getThinkingReport',
      data: { userId: uni.getStorageSync('userId') }
    })
    if (result.result.code === 0) {
      report.value = result.result.data
    }
  } catch (e) {
    console.error('加载报告失败:', e)
  } finally {
    loading.value = false
  }
}

function refreshReport() {
  loadReport()
}

async function onRefresh() {
  refreshing.value = true
  await loadReport()
  refreshing.value = false
}

function getWeightClass(weight) {
  if (weight >= 5) return 'weight-high'
  if (weight >= 3) return 'weight-medium'
  return 'weight-low'
}

function showConceptDetail(concept) {
  uni.showToast({ title: `${concept.name} (${concept.weight}次提及)`, icon: 'none' })
}
</script>

<style scoped>
.report-page {
  height: 100vh;
  background: #f5f7fa;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20rpx 30rpx;
  background: #ffffff;
  border-bottom: 2rpx solid #f0f0f0;
}

.header-title {
  font-size: 40rpx;
  font-weight: 700;
  color: #333;
}

.btn-icon { font-size: 36rpx; }

.report-scroll {
  flex: 1;
  height: 100%;
}

.report-content {
  padding: 30rpx;
}

/* 骨架屏 */
.skeleton-list { padding: 30rpx; }

.skeleton-section { margin-bottom: 32rpx; }

.skeleton {
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 1000rpx 100%;
  animation: shimmer 2s infinite;
  border-radius: 8rpx;
}

.skeleton-header {
  height: 32rpx;
  width: 40%;
  margin-bottom: 16rpx;
}

.skeleton-content {
  height: 20rpx;
  width: 100%;
  margin-bottom: 8rpx;
}

.skeleton-content.short { width: 60%; }

@keyframes shimmer {
  0% { background-position: -1000rpx 0; }
  100% { background-position: 1000rpx 0; }
}

/* 概览卡片 */
.summary-cards {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16rpx;
  margin-bottom: 32rpx;
}

.summary-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx;
  text-align: center;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);
}

.summary-number {
  font-size: 48rpx;
  font-weight: 700;
  color: #4A90D9;
  display: block;
}

.summary-label {
  font-size: 22rpx;
  color: #999;
  margin-top: 8rpx;
  display: block;
}

/* 区块 */
.section {
  margin-bottom: 32rpx;
}

.section-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
  display: block;
  margin-bottom: 16rpx;
}

/* 词云 */
.concept-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  background: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);
}

.cloud-tag {
  padding: 8rpx 20rpx;
  border-radius: 20rpx;
  transition: all 0.2s;
}

.cloud-tag:active {
  transform: scale(1.05);
}

.weight-high {
  font-size: 32rpx;
  color: #4A90D9;
  background: #e8f0fe;
  font-weight: 700;
}

.weight-medium {
  font-size: 26rpx;
  color: #666;
  background: #f0f0f0;
  font-weight: 500;
}

.weight-low {
  font-size: 22rpx;
  color: #999;
  background: #f8f8f8;
}

/* 时间线 */
.timeline {
  position: relative;
}

.timeline::before {
  content: '';
  position: absolute;
  left: 12rpx;
  top: 0;
  bottom: 0;
  width: 4rpx;
  background: #e8e8e8;
}

.timeline-item {
  display: flex;
  margin-bottom: 24rpx;
  position: relative;
}

.timeline-dot {
  width: 28rpx;
  height: 28rpx;
  background: #4A90D9;
  border-radius: 50%;
  flex-shrink: 0;
  z-index: 1;
  margin-top: 8rpx;
}

.timeline-content {
  flex: 1;
  margin-left: 20rpx;
  background: #ffffff;
  border-radius: 16rpx;
  padding: 20rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);
}

.timeline-concept {
  font-size: 26rpx;
  font-weight: 600;
  color: #333;
  display: block;
  margin-bottom: 12rpx;
}

.opinion-bubble {
  padding: 12rpx;
  border-radius: 8rpx;
  margin-bottom: 8rpx;
}

.opinion-bubble.support {
  background: #f0f9f0;
  border-left: 6rpx solid #52c41a;
}

.opinion-bubble.oppose {
  background: #fff0f0;
  border-left: 6rpx solid #ff4d4f;
}

.opinion-bubble.neutral {
  background: #f8f8f8;
  border-left: 6rpx solid #999;
}

.opinion-stance {
  font-size: 20rpx;
  display: block;
  margin-bottom: 4rpx;
}

.opinion-text {
  font-size: 22rpx;
  color: #666;
  display: block;
}

/* 矛盾列表 */
.contradiction-item {
  display: flex;
  align-items: center;
  background: #fffbe6;
  border-radius: 12rpx;
  padding: 20rpx;
  margin-bottom: 12rpx;
}

.contradiction-icon { font-size: 32rpx; margin-right: 16rpx; }

.contradiction-info { flex: 1; }

.contradiction-text {
  font-size: 26rpx;
  color: #333;
  display: block;
}

.contradiction-type {
  font-size: 20rpx;
  color: #faad14;
  display: block;
  margin-top: 4rpx;
}

/* 维度列表 */
.dimension-item {
  display: flex;
  align-items: center;
  background: #f0f7ff;
  border-radius: 12rpx;
  padding: 20rpx;
  margin-bottom: 12rpx;
}

.dimension-icon { font-size: 32rpx; margin-right: 16rpx; }

.dimension-info { flex: 1; }

.dimension-name {
  font-size: 26rpx;
  color: #4A90D9;
  font-weight: 500;
  display: block;
}

.dimension-desc {
  font-size: 20rpx;
  color: #999;
  display: block;
  margin-top: 4rpx;
}

/* 空 */
.empty-section {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 40rpx;
  text-align: center;
}

.empty-text {
  font-size: 24rpx;
  color: #ccc;
}
</style>
