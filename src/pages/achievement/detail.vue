<template>
  <view class="detail-page" :style="{ paddingTop: statusBarHeight + 88 + 'px' }">
    <!-- 顶部导航 -->
    <view class="nav-bar" :style="{ paddingTop: statusBarHeight + 'px' }">
      <view class="nav-content">
        <view class="nav-back" @tap="goBack">
          <text class="back-icon">←</text>
        </view>
        <text class="nav-title">成果详情</text>
        <view class="nav-actions">
          <view class="nav-btn" @tap="exportSingle">
            <text class="nav-btn-icon">📥</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 内容 -->
    <scroll-view class="content-scroll" scroll-y>
      <view class="content-wrapper" v-if="achievement">
        <!-- 标题 -->
        <text class="detail-title">{{ achievement.title }}</text>

        <!-- 元信息 -->
        <view class="meta-bar">
          <text v-if="achievement.agent" class="meta-agent">
            🤖 {{ achievement.agent.name }}
          </text>
          <text class="meta-time">{{ formatDate(achievement.createdAt) }}</text>
        </view>

        <!-- 标签 -->
        <view v-if="achievement.tags && achievement.tags.length > 0" class="tags-row">
          <text v-for="tag in achievement.tags" :key="tag" class="tag">{{ tag }}</text>
        </view>

        <!-- 正文内容 -->
        <view class="detail-content">
          <text>{{ achievement.content }}</text>
        </view>

        <!-- 底部操作 -->
        <view class="detail-actions">
          <!-- 关联对话 -->
          <view
            v-if="achievement.conversationId"
            class="action-card"
            @tap="goToConversation"
          >
            <text class="action-card-icon">💬</text>
            <view class="action-card-info">
              <text class="action-card-title">查看关联对话</text>
              <text class="action-card-desc">跳转到该成果来源的对话</text>
            </view>
            <text class="action-card-arrow">→</text>
          </view>

          <!-- 编辑 -->
          <view class="action-card" @tap="showEditDialog = true">
            <text class="action-card-icon">✏️</text>
            <view class="action-card-info">
              <text class="action-card-title">编辑成果</text>
              <text class="action-card-desc">修改标题、内容或标签</text>
            </view>
            <text class="action-card-arrow">→</text>
          </view>
        </view>
      </view>

      <!-- 加载状态 -->
      <view v-if="loading" class="loading-state">
        <text class="loading-text">加载中...</text>
      </view>
    </scroll-view>

    <!-- 编辑弹窗 -->
    <view v-if="showEditDialog" class="mask" @tap="showEditDialog = false">
      <view class="edit-dialog" @tap.stop>
        <text class="dialog-title">编辑成果</text>
        <view class="form-group">
          <text class="form-label">标题</text>
          <input v-model="editForm.title" class="form-input" />
        </view>
        <view class="form-group">
          <text class="form-label">内容</text>
          <textarea v-model="editForm.content" class="form-textarea" />
        </view>
        <view class="form-group">
          <text class="form-label">标签（逗号分隔）</text>
          <input v-model="editForm.tags" class="form-input" />
        </view>
        <view class="dialog-buttons">
          <view class="dialog-btn cancel" @tap="showEditDialog = false">取消</view>
          <view class="dialog-btn confirm" @tap="confirmEdit">保存</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, onMounted } from 'vue'

const statusBarHeight = ref(44)
const achievementId = ref('')
const achievement = ref(null)
const loading = ref(true)
const showEditDialog = ref(false)
const editForm = ref({ title: '', content: '', tags: '' })

onMounted(async () => {
  const sysInfo = uni.getSystemInfoSync()
  statusBarHeight.value = sysInfo.statusBarHeight || 44

  const pages = getCurrentPages()
  const currentPage = pages[pages.length - 1]
  const options = currentPage.$page.options || currentPage.options || {}
  achievementId.value = options.id

  if (achievementId.value) {
    await loadDetail()
  }
})

async function loadDetail() {
  loading.value = true
  try {
    const result = await uniCloud.callFunction({
      name: 'getAchievementDetail',
      data: {
        userId: uni.getStorageSync('userId'),
        achievementId: achievementId.value
      }
    })
    if (result.result.code === 0) {
      achievement.value = result.result.data
    }
  } catch (e) {
    uni.showToast({ title: '加载失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function formatDate(timestamp) {
  if (!timestamp) return ''
  const date = new Date(timestamp)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function goBack() {
  uni.navigateBack()
}

function goToConversation() {
  if (achievement.value?.agentId && achievement.value?.conversationId) {
    uni.navigateTo({
      url: `/pages/chat/chat?agentId=${achievement.value.agentId}&conversationId=${achievement.value.conversationId}&agentName=${encodeURIComponent(achievement.value.agent?.name || '')}`
    })
  }
}

async function exportSingle() {
  if (!achievement.value) return
  const item = achievement.value
  const content = `# ${item.title}\n\n${item.content || ''}\n\n---\n*标签：${(item.tags || []).join('、')}*\n*创建时间：${formatDate(item.createdAt)}*`

  const fileName = `${item.title.replace(/[\\/:*?"<>|]/g, '_')}.md`

  try {
    const blob = new Blob([content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.click()
    URL.revokeObjectURL(url)
    uni.showToast({ title: '导出成功', icon: 'success' })
  } catch (e) {
    uni.showToast({ title: '导出失败', icon: 'none' })
  }
}

async function confirmEdit() {
  try {
    const result = await uniCloud.callFunction({
      name: 'updateAchievement',
      data: {
        userId: uni.getStorageSync('userId'),
        achievementId: achievementId.value,
        title: editForm.value.title,
        content: editForm.value.content,
        tags: editForm.value.tags.split(',').map(t => t.trim()).filter(Boolean)
      }
    })
    if (result.result.code === 0) {
      uni.showToast({ title: '更新成功', icon: 'success' })
      showEditDialog.value = false
      await loadDetail()
    }
  } catch (e) {
    uni.showToast({ title: '更新失败', icon: 'none' })
  }
}
</script>

<style scoped>
.detail-page {
  height: 100vh;
  background: #f5f7fa;
}

/* 导航 */
.nav-bar {
  position: fixed;
  top: 0; left: 0; right: 0;
  background: #ffffff;
  border-bottom: 2rpx solid #f0f0f0;
  z-index: 100;
}

.nav-content {
  height: 88rpx;
  display: flex;
  align-items: center;
  padding: 0 30rpx;
}

.nav-back { width: 60rpx; }
.back-icon { font-size: 40rpx; color: #333; }
.nav-title { flex: 1; text-align: center; font-size: 32rpx; font-weight: 600; color: #333; }
.nav-actions { width: 60rpx; }
.nav-btn-icon { font-size: 32rpx; color: #666; }

/* 内容 */
.content-scroll {
  flex: 1;
  height: 100%;
}

.content-wrapper {
  padding: 30rpx;
}

.detail-title {
  font-size: 36rpx;
  font-weight: 700;
  color: #333;
  line-height: 1.4;
  display: block;
}

.meta-bar {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-top: 16rpx;
}

.meta-agent {
  font-size: 22rpx;
  color: #4A90D9;
  background: #f0f7ff;
  padding: 4rpx 16rpx;
  border-radius: 8rpx;
}

.meta-time {
  font-size: 22rpx;
  color: #999;
}

.tags-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  margin-top: 16rpx;
}

.tag {
  font-size: 20rpx;
  color: #666;
  background: #f5f7fa;
  padding: 4rpx 16rpx;
  border-radius: 8rpx;
}

.detail-content {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 30rpx;
  margin-top: 24rpx;
  line-height: 1.8;
  font-size: 28rpx;
  color: #333;
  white-space: pre-wrap;
  word-break: break-word;
}

/* 操作 */
.detail-actions {
  margin-top: 32rpx;
}

.action-card {
  display: flex;
  align-items: center;
  background: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx;
  margin-bottom: 16rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);
}

.action-card:active {
  background: #f8f9fa;
}

.action-card-icon {
  font-size: 36rpx;
  margin-right: 16rpx;
}

.action-card-info {
  flex: 1;
}

.action-card-title {
  font-size: 28rpx;
  font-weight: 500;
  color: #333;
  display: block;
}

.action-card-desc {
  font-size: 22rpx;
  color: #999;
  display: block;
  margin-top: 4rpx;
}

.action-card-arrow {
  font-size: 28rpx;
  color: #ccc;
}

/* 加载 */
.loading-state {
  display: flex;
  justify-content: center;
  padding: 80rpx;
}

.loading-text {
  font-size: 28rpx;
  color: #999;
}

/* 弹窗 */
.mask {
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
}

.edit-dialog {
  width: 600rpx;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 32rpx;
}

.dialog-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #333;
  display: block;
  margin-bottom: 24rpx;
}

.form-group { margin-bottom: 20rpx; }
.form-label { font-size: 24rpx; color: #666; display: block; margin-bottom: 8rpx; }
.form-input, .form-textarea {
  width: 100%;
  background: #f5f7fa;
  border-radius: 8rpx;
  padding: 16rpx 20rpx;
  font-size: 26rpx;
  color: #333;
  border: none;
  outline: none;
  box-sizing: border-box;
}
.form-textarea { min-height: 200rpx; }

.dialog-buttons {
  display: flex;
  justify-content: flex-end;
  gap: 16rpx;
  margin-top: 24rpx;
}

.dialog-btn {
  padding: 16rpx 40rpx;
  border-radius: 12rpx;
  font-size: 28rpx;
  font-weight: 500;
}

.dialog-btn.cancel { background: #f5f7fa; color: #666; }
.dialog-btn.confirm { background: linear-gradient(135deg, #4A90D9, #357ABD); color: #ffffff; }
</style>
