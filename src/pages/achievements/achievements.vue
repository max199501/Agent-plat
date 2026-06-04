<template>
  <view class="achievements-page" :style="{ paddingTop: statusBarHeight + 'px' }">
    <!-- 顶部 -->
    <view class="header">
      <text class="header-title">成果库</text>
      <view class="header-actions">
        <view class="header-btn" @tap="showImport">
          <text class="btn-icon">📥</text>
        </view>
      </view>
    </view>

    <!-- 搜索栏 -->
    <view class="search-bar">
      <view class="search-input-wrapper">
        <text class="search-icon">🔍</text>
        <input
          v-model="searchKeyword"
          class="search-input"
          placeholder="搜索成果..."
          @confirm="doSearch"
          @input="onSearchInput"
        />
        <text v-if="searchKeyword" class="search-clear" @tap="clearSearch">✕</text>
      </view>
      <view class="filter-btn" @tap="showFilter = !showFilter">
        <text class="filter-icon">☰</text>
      </view>
    </view>

    <!-- 筛选面板 -->
    <view v-if="showFilter" class="filter-panel">
      <view class="filter-section">
        <text class="filter-label">按智能体</text>
        <scroll-view class="filter-options" scroll-x>
          <text
            v-for="agent in agents"
            :key="agent._id"
            :class="['filter-tag', filterAgentId === agent._id ? 'active' : '']"
            @tap="filterByAgent(agent._id)"
          >{{ agent.icon }} {{ agent.name }}</text>
          <text
            :class="['filter-tag', !filterAgentId ? 'active' : '']"
            @tap="filterByAgent('')"
          >全部</text>
        </scroll-view>
      </view>
      <view class="filter-section">
        <text class="filter-label">按标签</text>
        <scroll-view class="filter-options" scroll-x>
          <text
            v-for="tag in tags"
            :key="tag.name"
            :class="['filter-tag', filterTag === tag.name ? 'active' : '']"
            @tap="filterByTag(tag.name)"
          >{{ tag.name }} ({{ tag.count }})</text>
          <text
            :class="['filter-tag', !filterTag ? 'active' : '']"
            @tap="filterByTag('')"
          >全部</text>
        </scroll-view>
      </view>
    </view>

    <!-- 成果列表 -->
    <scroll-view
      class="achievement-list"
      scroll-y
      enhanced
      show-scrollbar="false"
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
      @scrolltolower="loadMore"
    >
      <!-- 骨架屏 -->
      <view v-if="loading" class="skeleton-list">
        <view v-for="i in 3" :key="i" class="skeleton-card">
          <view class="skeleton skeleton-title" />
          <view class="skeleton skeleton-summary" />
          <view class="skeleton skeleton-summary short" />
          <view class="skeleton-row">
            <view class="skeleton skeleton-tag" />
            <view class="skeleton skeleton-tag" />
            <view class="skeleton skeleton-time" />
          </view>
        </view>
      </view>

      <!-- 空状态 -->
      <view v-if="!loading && achievements.length === 0" class="empty-state">
        <text class="empty-icon">📚</text>
        <text class="empty-text">还没有成果</text>
        <text class="empty-hint">在对话中点击"存入成果库"来保存你的成果</text>
      </view>

      <!-- 成果卡片 -->
      <view
        v-for="item in achievements"
        :key="item._id"
        class="achievement-card"
        @tap="goToDetail(item)"
      >
        <view class="card-header">
          <text class="card-title">{{ item.title }}</text>
          <view class="card-menu" @tap.stop="showItemMenu(item)">
            <text class="menu-dots">⋯</text>
          </view>
        </view>
        <text class="card-summary">{{ item.summary || (item.content || '').substring(0, 100) }}</text>
        <view class="card-footer">
          <view class="card-tags">
            <text v-if="item.agentId" class="card-agent">🤖 {{ getAgentName(item.agentId) }}</text>
            <text v-for="tag in (item.tags || []).slice(0, 3)" :key="tag" class="card-tag">{{ tag }}</text>
            <text v-if="(item.tags || []).length > 3" class="card-tag more">+{{ item.tags.length - 3 }}</text>
          </view>
          <text class="card-time">{{ $formatTime(item.createdAt) }}</text>
        </view>
      </view>

      <!-- 加载更多 -->
      <view v-if="loadingMore" class="load-more">
        <text class="load-more-text">加载中...</text>
      </view>
      <view v-if="!hasMore && achievements.length > 0" class="no-more">
        <text class="no-more-text">没有更多了</text>
      </view>
    </scroll-view>

    <!-- 批量导出按钮 -->
    <view v-if="achievements.length > 0" class="batch-export" @tap="batchExport">
      <text class="export-icon">📦</text>
      <text class="export-text">批量导出 ({{ achievements.length }}项)</text>
    </view>

    <!-- 项目菜单弹窗 -->
    <view v-if="showItemMenuFlag" class="mask" @tap="showItemMenuFlag = false">
      <view class="menu-dialog" @tap.stop>
        <view class="menu-item" @tap="editAchievement">
          <text class="menu-item-icon">✏️</text>
          <text class="menu-item-text">编辑</text>
        </view>
        <view class="menu-item" @tap="exportSingle">
          <text class="menu-item-icon">📥</text>
          <text class="menu-item-text">导出为Markdown</text>
        </view>
        <view class="menu-item danger" @tap="confirmDelete">
          <text class="menu-item-icon">🗑️</text>
          <text class="menu-item-text">删除</text>
        </view>
        <view class="menu-item cancel" @tap="showItemMenuFlag = false">取消</view>
      </view>
    </view>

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
const achievements = ref([])
const agents = ref([])
const tags = ref([])
const loading = ref(true)
const loadingMore = ref(false)
const refreshing = ref(false)
const hasMore = ref(true)
const page = ref(1)
const searchKeyword = ref('')
const showFilter = ref(false)
const filterAgentId = ref('')
const filterTag = ref('')

// 菜单
const showItemMenuFlag = ref(false)
const selectedItem = ref(null)
const showEditDialog = ref(false)
const editForm = ref({ title: '', content: '', tags: '' })

onMounted(() => {
  const sysInfo = uni.getSystemInfoSync()
  statusBarHeight.value = sysInfo.statusBarHeight || 44
  loadData()
})

async function loadData() {
  loading.value = true
  page.value = 1
  try {
    await Promise.all([
      loadAchievements(),
      loadAgents(),
      loadTags()
    ])
  } catch (e) {
    console.error('加载数据失败:', e)
  } finally {
    loading.value = false
  }
}

async function loadAchievements() {
  const params = {
    userId: uni.getStorageSync('userId'),
    page: page.value,
    pageSize: 20
  }
  if (filterAgentId.value) params.agentId = filterAgentId.value
  if (filterTag.value) params.tag = filterTag.value
  if (searchKeyword.value) {
    // 使用搜索
    const result = await uniCloud.callFunction({
      name: 'searchAchievements',
      data: { ...params, keyword: searchKeyword.value }
    })
    if (result.result.code === 0) {
      achievements.value = result.result.data.achievements
      hasMore.value = result.result.data.hasMore
    }
    return
  }

  const result = await uniCloud.callFunction({
    name: 'getAchievements',
    data: params
  })
  if (result.result.code === 0) {
    achievements.value = result.result.data.achievements
    hasMore.value = result.result.data.hasMore
  }
}

async function loadAgents() {
  const result = await uniCloud.callFunction({
    name: 'getAgents',
    data: { userId: uni.getStorageSync('userId') }
  })
  if (result.result.code === 0) {
    agents.value = result.result.data
  }
}

async function loadTags() {
  const result = await uniCloud.callFunction({
    name: 'getTagsAggregation',
    data: { userId: uni.getStorageSync('userId') }
  })
  if (result.result.code === 0) {
    tags.value = result.result.data.tags
  }
}

function getAgentName(agentId) {
  const agent = agents.value.find(a => a._id === agentId)
  return agent ? agent.name : '未知智能体'
}

// 搜索
let searchTimer = null
function onSearchInput() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    doSearch()
  }, 500)
}

async function doSearch() {
  page.value = 1
  await loadAchievements()
}

function clearSearch() {
  searchKeyword.value = ''
  doSearch()
}

// 筛选
function filterByAgent(agentId) {
  filterAgentId.value = agentId
  filterTag.value = ''
  loadData()
}

function filterByTag(tag) {
  filterTag.value = tag
  if (tag) filterAgentId.value = ''
  loadData()
}

// 分页
async function loadMore() {
  if (loadingMore.value || !hasMore.value) return
  loadingMore.value = true
  page.value++
  try {
    const result = await uniCloud.callFunction({
      name: 'getAchievements',
      data: {
        userId: uni.getStorageSync('userId'),
        page: page.value,
        pageSize: 20,
        agentId: filterAgentId.value || undefined,
        tag: filterTag.value || undefined
      }
    })
    if (result.result.code === 0) {
      achievements.value = [...achievements.value, ...result.result.data.achievements]
      hasMore.value = result.result.data.hasMore
    }
  } catch (e) {
    page.value--
  } finally {
    loadingMore.value = false
  }
}

async function onRefresh() {
  refreshing.value = true
  await loadData()
  refreshing.value = false
}

// 导航
function goToDetail(item) {
  uni.navigateTo({
    url: `/pages/achievement/detail?id=${item._id}`
  })
}

function showImport() {
  uni.navigateTo({ url: '/pages/import/import' })
}

// 菜单操作
function showItemMenu(item) {
  selectedItem.value = item
  showItemMenuFlag.value = true
}

function editAchievement() {
  showItemMenuFlag.value = false
  const item = selectedItem.value
  editForm.value = {
    title: item.title,
    content: item.content || '',
    tags: (item.tags || []).join(',')
  }
  showEditDialog.value = true
}

async function confirmEdit() {
  try {
    const result = await uniCloud.callFunction({
      name: 'updateAchievement',
      data: {
        userId: uni.getStorageSync('userId'),
        achievementId: selectedItem.value._id,
        title: editForm.value.title,
        content: editForm.value.content,
        tags: editForm.value.tags.split(',').map(t => t.trim()).filter(Boolean)
      }
    })
    if (result.result.code === 0) {
      uni.showToast({ title: '更新成功', icon: 'success' })
      showEditDialog.value = false
      loadAchievements()
    }
  } catch (e) {
    uni.showToast({ title: '更新失败', icon: 'none' })
  }
}

function confirmDelete() {
  showItemMenuFlag.value = false
  uni.showModal({
    title: '确认删除',
    content: '确定要删除这个成果吗？',
    success: async (res) => {
      if (res.confirm) {
        try {
          await uniCloud.callFunction({
            name: 'deleteAchievement',
            data: {
              userId: uni.getStorageSync('userId'),
              achievementId: selectedItem.value._id
            }
          })
          uni.showToast({ title: '已删除', icon: 'success' })
          loadAchievements()
        } catch (e) {
          uni.showToast({ title: '删除失败', icon: 'none' })
        }
      }
    }
  })
}

async function exportSingle() {
  showItemMenuFlag.value = false
  const item = selectedItem.value
  const content = `# ${item.title}\n\n${item.content || ''}\n\n---\n*标签：${(item.tags || []).join('、')}*\n*创建时间：${new Date(item.createdAt).toLocaleString()}*`

  // 下载到本地
  const fs = uni.getFileSystemManager()
  const fileName = `${item.title.replace(/[\\/:*?"<>|]/g, '_')}.md`
  const filePath = `${uni.env.USER_DATA_PATH}/${fileName}`
  
  try {
    fs.writeFileSync(filePath, content, 'utf-8')
    uni.openDocument({
      filePath,
      success: () => {
        uni.showToast({ title: '导出成功', icon: 'success' })
      }
    })
  } catch (e) {
    // 兼容H5
    const blob = new Blob([content], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.click()
    URL.revokeObjectURL(url)
  }
}

async function batchExport() {
  uni.showLoading({ title: '导出中...' })
  try {
    const result = await uniCloud.callFunction({
      name: 'exportAchievements',
      data: {
        userId: uni.getStorageSync('userId')
      }
    })
    if (result.result.code === 0) {
      const { files } = result.result.data
      // 逐个导出Markdown
      for (const file of files) {
        if (file.fileName.endsWith('.md')) {
          const content = file.content
          const fileName = file.fileName
          const blob = new Blob([content], { type: 'text/markdown' })
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = fileName
          a.click()
          URL.revokeObjectURL(url)
        }
      }
      uni.hideLoading()
      uni.showToast({ title: `已导出${files.length - 1}个文件`, icon: 'success' })
    }
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: '导出失败', icon: 'none' })
  }
}
</script>

<style scoped>
.achievements-page {
  height: 100vh;
  background: #f5f7fa;
  display: flex;
  flex-direction: column;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20rpx 30rpx;
  background: #ffffff;
}

.header-title {
  font-size: 40rpx;
  font-weight: 700;
  color: #333;
}

.header-actions {
  display: flex;
  gap: 16rpx;
}

.header-btn {
  padding: 8rpx 16rpx;
}

.btn-icon { font-size: 36rpx; }

/* 搜索栏 */
.search-bar {
  display: flex;
  padding: 16rpx 30rpx;
  background: #ffffff;
  gap: 16rpx;
  border-bottom: 2rpx solid #f0f0f0;
}

.search-input-wrapper {
  flex: 1;
  display: flex;
  align-items: center;
  background: #f5f7fa;
  border-radius: 12rpx;
  padding: 0 20rpx;
}

.search-icon { font-size: 28rpx; margin-right: 12rpx; }

.search-input {
  flex: 1;
  height: 64rpx;
  font-size: 26rpx;
  color: #333;
}

.search-clear {
  font-size: 24rpx;
  color: #999;
  padding: 8rpx;
}

.filter-btn {
  width: 64rpx;
  height: 64rpx;
  background: #f5f7fa;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.filter-icon { font-size: 28rpx; color: #666; }

/* 筛选面板 */
.filter-panel {
  background: #ffffff;
  padding: 16rpx 30rpx;
  border-bottom: 2rpx solid #f0f0f0;
}

.filter-section {
  margin-bottom: 12rpx;
}

.filter-label {
  font-size: 22rpx;
  color: #999;
  margin-bottom: 8rpx;
  display: block;
}

.filter-options {
  display: flex;
  white-space: nowrap;
  gap: 8rpx;
}

.filter-tag {
  font-size: 22rpx;
  color: #666;
  background: #f5f7fa;
  padding: 6rpx 20rpx;
  border-radius: 20rpx;
  margin-right: 8rpx;
  display: inline-block;
}

.filter-tag.active {
  background: #4A90D9;
  color: #ffffff;
}

/* 列表 */
.achievement-list {
  flex: 1;
  padding: 16rpx 30rpx;
}

/* 骨架屏 */
.skeleton-list {
  padding: 16rpx 0;
}

.skeleton-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
}

.skeleton {
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 1000rpx 100%;
  animation: shimmer 2s infinite;
  border-radius: 8rpx;
}

.skeleton-title {
  height: 32rpx;
  width: 60%;
  margin-bottom: 16rpx;
}

.skeleton-summary {
  height: 20rpx;
  width: 100%;
  margin-bottom: 8rpx;
}

.skeleton-summary.short {
  width: 70%;
}

.skeleton-row {
  display: flex;
  gap: 12rpx;
  margin-top: 16rpx;
}

.skeleton-tag {
  height: 24rpx;
  width: 80rpx;
}

.skeleton-time {
  height: 24rpx;
  width: 120rpx;
  margin-left: auto;
}

@keyframes shimmer {
  0% { background-position: -1000rpx 0; }
  100% { background-position: 1000rpx 0; }
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80rpx 0;
}

.empty-icon { font-size: 80rpx; margin-bottom: 24rpx; }
.empty-text { font-size: 28rpx; color: #999; margin-bottom: 12rpx; }
.empty-hint { font-size: 24rpx; color: #ccc; }

/* 成果卡片 */
.achievement-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 30rpx;
  margin-bottom: 20rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 12rpx;
}

.card-title {
  font-size: 30rpx;
  font-weight: 600;
  color: #333;
  flex: 1;
}

.menu-dots {
  font-size: 32rpx;
  color: #999;
  padding: 8rpx;
}

.card-summary {
  font-size: 24rpx;
  color: #666;
  line-height: 1.5;
  display: block;
  margin-bottom: 16rpx;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  flex: 1;
}

.card-agent {
  font-size: 20rpx;
  color: #4A90D9;
  background: #f0f7ff;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
}

.card-tag {
  font-size: 20rpx;
  color: #666;
  background: #f5f7fa;
  padding: 4rpx 12rpx;
  border-radius: 8rpx;
}

.card-tag.more {
  color: #999;
}

.card-time {
  font-size: 20rpx;
  color: #ccc;
  flex-shrink: 0;
  margin-left: 16rpx;
}

/* 加载更多 */
.load-more, .no-more {
  text-align: center;
  padding: 24rpx;
}

.load-more-text, .no-more-text {
  font-size: 24rpx;
  color: #ccc;
}

/* 批量导出 */
.batch-export {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24rpx;
  background: #ffffff;
  border-top: 2rpx solid #f0f0f0;
  gap: 8rpx;
}

.export-icon { font-size: 28rpx; }
.export-text { font-size: 26rpx; color: #4A90D9; font-weight: 500; }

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

.menu-dialog, .edit-dialog {
  width: 600rpx;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 32rpx;
}

.menu-item {
  display: flex;
  align-items: center;
  padding: 20rpx;
  border-radius: 12rpx;
  margin-bottom: 8rpx;
}

.menu-item:active { background: #f5f7fa; }
.menu-item.cancel { justify-content: center; margin-top: 16rpx; }
.menu-item.danger .menu-item-text { color: #ff4d4f; }

.menu-item-icon { font-size: 32rpx; margin-right: 16rpx; }
.menu-item-text { font-size: 28rpx; color: #333; }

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
