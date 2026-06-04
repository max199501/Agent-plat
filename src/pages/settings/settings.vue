<template>
  <view class="settings-page" :style="{ paddingTop: statusBarHeight + 88 + 'px' }">
    <!-- 顶部导航 -->
    <view class="nav-bar" :style="{ paddingTop: statusBarHeight + 'px' }">
      <view class="nav-content">
        <view class="nav-back" @tap="goBack">
          <text class="back-icon">←</text>
        </view>
        <text class="nav-title">设置</text>
        <view class="nav-placeholder" />
      </view>
    </view>

    <scroll-view class="settings-scroll" scroll-y>
      <!-- API配置 -->
      <view class="section">
        <text class="section-title">🤖 AI接口配置</text>
        <text class="section-desc">配置DeepSeek API信息，所有对话将通过此配置调用AI</text>

        <view class="form-card">
          <view class="form-group">
            <text class="form-label">API密钥 <text class="required">*</text></text>
            <view class="input-wrapper password">
              <input
                v-model="apiKey"
                :type="showApiKey ? 'text' : 'password'"
                class="form-input"
                placeholder="输入您的 DeepSeek API Key"
                placeholder-style="color: #bbb; font-size: 26rpx;"
              />
              <text class="toggle-visibility" @tap="showApiKey = !showApiKey">
                {{ showApiKey ? '🙈' : '👁️' }}
              </text>
            </view>
            <text class="form-hint">可在 platform.deepseek.com 获取</text>
            <view v-if="keySaved" class="saved-badge">
              <text class="saved-icon">✅</text>
              <text class="saved-text">密钥已保存，重启后仍然有效</text>
            </view>
          </view>

          <view class="form-group">
            <text class="form-label">API地址</text>
            <input
              v-model="apiBaseUrl"
              class="form-input"
              placeholder="https://api.deepseek.com"
              placeholder-style="color: #bbb; font-size: 26rpx;"
            />
          </view>

          <view class="form-group">
            <text class="form-label">模型名称</text>
            <input
              v-model="apiModel"
              class="form-input"
              placeholder="deepseek-chat"
              placeholder-style="color: #bbb; font-size: 26rpx;"
            />
          </view>
        </view>

        <!-- 测试连接 -->
        <view class="test-section">
          <view class="test-btn" :class="{ testing: testing }" @tap="testConnection">
            <text class="test-btn-text">{{ testing ? '⏳ 测试中...' : '🔌 测试连接' }}</text>
          </view>
          <view v-if="testResult" :class="['test-result', testResult.success ? 'success' : 'error']">
            <text class="test-result-icon">{{ testResult.success ? '✅' : '❌' }}</text>
            <text class="test-result-text">{{ testResult.message }}</text>
          </view>
        </view>

        <!-- 保存按钮 -->
        <view class="save-btn" @tap="saveSettings">
          <text class="save-btn-text">💾 保存配置</text>
        </view>
      </view>

      <!-- 数据管理 -->
      <view class="section">
        <text class="section-title">📊 数据管理</text>

        <view class="menu-list">
          <view class="menu-item" @tap="showUsageReport">
            <text class="menu-item-icon">📈</text>
            <view class="menu-item-info">
              <text class="menu-item-title">使用量统计</text>
              <text class="menu-item-desc">查看API调用次数和Token消耗</text>
            </view>
            <text class="menu-item-arrow">→</text>
          </view>
          <view class="menu-item" @tap="exportSettings">
            <text class="menu-item-icon">💾</text>
            <view class="menu-item-info">
              <text class="menu-item-title">导出设置</text>
              <text class="menu-item-desc">备份API Key等配置为JSON文件</text>
            </view>
            <text class="menu-item-arrow">→</text>
          </view>
          <view class="menu-item" @tap="importSettings">
            <text class="menu-item-icon">📂</text>
            <view class="menu-item-info">
              <text class="menu-item-title">导入设置</text>
              <text class="menu-item-desc">从备份文件恢复配置</text>
            </view>
            <text class="menu-item-arrow">→</text>
          </view>
          <view class="menu-item" @tap="exportAllData">
            <text class="menu-item-icon">📦</text>
            <view class="menu-item-info">
              <text class="menu-item-title">导出所有数据</text>
              <text class="menu-item-desc">导出智能体、对话记录和成果</text>
            </view>
            <text class="menu-item-arrow">→</text>
          </view>
          <view class="menu-item danger" @tap="clearAllData">
            <text class="menu-item-icon">🗑️</text>
            <view class="menu-item-info">
              <text class="menu-item-title">清除所有数据</text>
              <text class="menu-item-desc danger-desc">删除所有本地数据，不可恢复</text>
            </view>
            <text class="menu-item-arrow">→</text>
          </view>
        </view>
      </view>

      <!-- 关于 -->
      <view class="section">
        <text class="section-title">ℹ️ 关于</text>
        <view class="about-card">
          <view class="about-row">
            <text class="about-label">应用版本</text>
            <text class="about-value">1.0.0</text>
          </view>
          <view class="about-row">
            <text class="about-label">技术栈</text>
            <text class="about-value">uni-app + uniCloud + DeepSeek</text>
          </view>
          <view class="about-row">
            <text class="about-label">数据存储</text>
            <text class="about-value">MongoDB (uniCloud)</text>
          </view>
        </view>
      </view>

      <!-- 底部间距 -->
      <view style="height: 60rpx;" />
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, onMounted } from 'vue'

const statusBarHeight = ref(44)
const apiKey = ref('')
const apiBaseUrl = ref('https://api.deepseek.com')
const apiModel = ref('deepseek-chat')
const showApiKey = ref(false)
const testing = ref(false)
const testResult = ref(null)
const keySaved = ref(false)

onMounted(() => {
  const sysInfo = uni.getSystemInfoSync()
  statusBarHeight.value = sysInfo.statusBarHeight || 44
  loadSettings()
})

function loadSettings() {
  apiKey.value = uni.getStorageSync('deepseek_api_key') || ''
  apiBaseUrl.value = uni.getStorageSync('deepseek_base_url') || 'https://api.deepseek.com'
  apiModel.value = uni.getStorageSync('deepseek_model') || 'deepseek-chat'
  keySaved.value = !!apiKey.value
}

function saveSettings() {
  if (!apiKey.value.trim()) {
    uni.showToast({ title: '请输入API密钥', icon: 'none' })
    return
  }

  uni.setStorageSync('deepseek_api_key', apiKey.value.trim())
  uni.setStorageSync('deepseek_base_url', apiBaseUrl.value.trim() || 'https://api.deepseek.com')
  uni.setStorageSync('deepseek_model', apiModel.value.trim() || 'deepseek-chat')
  keySaved.value = true

  uni.showToast({ title: '配置已保存，关闭页面或重启后仍然有效', icon: 'success', duration: 3000 })
}

function exportSettings() {
  const data = {
    deepseek_api_key: apiKey.value,
    deepseek_base_url: apiBaseUrl.value,
    deepseek_model: apiModel.value,
    exportTime: new Date().toISOString()
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'ai-agent-settings.json'
  a.click()
  URL.revokeObjectURL(url)
  uni.showToast({ title: '设置已导出', icon: 'success' })
}

function importSettings() {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = '.json'
  input.onchange = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result)
        if (data.deepseek_api_key) {
          apiKey.value = data.deepseek_api_key
          apiBaseUrl.value = data.deepseek_base_url || 'https://api.deepseek.com'
          apiModel.value = data.deepseek_model || 'deepseek-chat'
          saveSettings()
          uni.showToast({ title: '设置已导入并保存', icon: 'success' })
        } else {
          uni.showToast({ title: '无效的设置文件', icon: 'none' })
        }
      } catch {
        uni.showToast({ title: '文件解析失败', icon: 'none' })
      }
    }
    reader.readAsText(file)
  }
  input.click()
}

async function testConnection() {
  if (!apiKey.value.trim()) {
    uni.showToast({ title: '请先输入API密钥', icon: 'none' })
    return
  }

  testing.value = true
  testResult.value = null

  try {
    // 直接调用 DeepSeek API 进行测试（绕过 uniCloud）
    const baseUrl = apiBaseUrl.value.trim() || 'https://api.deepseek.com'
    const model = apiModel.value.trim() || 'deepseek-chat'

    const response = await fetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey.value.trim()}`
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: '你好，请回复"连接成功"四个字' }],
        temperature: 0.3,
        max_tokens: 100
      })
    })

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(`HTTP ${response.status}: ${errText.substring(0, 100)}`)
    }

    const data = await response.json()
    const reply = data.choices?.[0]?.message?.content || ''

    testResult.value = {
      success: true,
      message: '连接成功！AI回复：' + reply.substring(0, 50)
    }
  } catch (e) {
    testResult.value = {
      success: false,
      message: '连接失败：' + (e.message || '网络错误')
    }
  } finally {
    testing.value = false
  }
}

async function showUsageReport() {
  try {
    const result = await uniCloud.callFunction({
      name: 'getUsageReport',
      data: {
        userId: uni.getStorageSync('userId'),
        period: 'weekly'
      }
    })
    if (result.result.code === 0) {
      const data = result.result.data
      const summary = data.summary
      uni.showModal({
        title: '📊 本周使用统计',
        content: [
          `调用次数：${summary.totalCalls} 次`,
          `Token消耗：${summary.totalTokens} tokens`,
          `预估费用：¥${summary.estimatedCost}`,
          `活跃天数：${summary.daysActive} 天`,
          '',
          ...data.moduleStats.map(m => `  ${m.module}：${m.calls}次 / ${m.tokens}tokens`)
        ].join('\n'),
        showCancel: false
      })
    }
  } catch (e) {
    uni.showToast({ title: '获取统计失败', icon: 'none' })
  }
}

async function exportAllData() {
  uni.showLoading({ title: '导出中...' })
  try {
    const result = await uniCloud.callFunction({
      name: 'exportAchievements',
      data: { userId: uni.getStorageSync('userId') }
    })
    if (result.result.code === 0) {
      uni.hideLoading()
      const { files } = result.result.data
      let exported = 0
      for (const file of files) {
        if (file.fileName.endsWith('.md')) {
          const blob = new Blob([file.content], { type: 'text/markdown' })
          const url = URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = url
          a.download = file.fileName
          a.click()
          URL.revokeObjectURL(url)
          exported++
          await new Promise(r => setTimeout(r, 300))
        }
      }
      uni.showToast({ title: `已导出 ${exported} 个文件`, icon: 'success' })
    }
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: '导出失败', icon: 'none' })
  }
}

function clearAllData() {
  uni.showModal({
    title: '⚠️ 清除所有数据',
    content: '确定要清除所有本地设置数据吗？云端的对话和成果不受影响。',
    success: (res) => {
      if (res.confirm) {
        uni.removeStorageSync('deepseek_api_key')
        uni.removeStorageSync('deepseek_base_url')
        uni.removeStorageSync('deepseek_model')
        loadSettings()
        uni.showToast({ title: '已清除本地配置', icon: 'success' })
      }
    }
  })
}

function goBack() {
  uni.navigateBack()
}
</script>

<style scoped>
.settings-page {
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
.nav-placeholder { width: 60rpx; }

.settings-scroll {
  flex: 1;
  height: 100%;
  padding: 30rpx;
}

/* 区块 */
.section {
  margin-bottom: 32rpx;
}

.section-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #333;
  display: block;
  margin-bottom: 8rpx;
}

.section-desc {
  font-size: 24rpx;
  color: #999;
  display: block;
  margin-bottom: 20rpx;
}

/* 表单卡片 */
.form-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 30rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);
}

.form-group {
  margin-bottom: 24rpx;
}

.form-label {
  font-size: 26rpx;
  font-weight: 500;
  color: #333;
  display: block;
  margin-bottom: 10rpx;
}

.required {
  color: #ff4d4f;
}

.input-wrapper {
  position: relative;
}

.input-wrapper.password {
  display: flex;
  align-items: center;
  background: #f5f7fa;
  border-radius: 12rpx;
  padding-right: 20rpx;
}

.form-input {
  flex: 1;
  height: 72rpx;
  background: #f5f7fa;
  border-radius: 12rpx;
  padding: 0 20rpx;
  font-size: 26rpx;
  color: #333;
  border: none;
  outline: none;
  box-sizing: border-box;
  width: 100%;
}

.input-wrapper.password .form-input {
  background: transparent;
  padding: 0 12rpx;
}

.toggle-visibility {
  font-size: 32rpx;
  padding: 8rpx;
  cursor: pointer;
}

.form-hint {
  font-size: 20rpx;
  color: #bbb;
  display: block;
  margin-top: 6rpx;
  padding-left: 4rpx;
}

.saved-badge {
  display: flex;
  align-items: center;
  gap: 6rpx;
  margin-top: 8rpx;
  padding: 8rpx 12rpx;
  background: #f0f9f0;
  border-radius: 8rpx;
}

.saved-icon {
  font-size: 20rpx;
}

.saved-text {
  font-size: 20rpx;
  color: #52c41a;
}

/* 测试连接 */
.test-section {
  margin-top: 20rpx;
}

.test-btn {
  background: #ffffff;
  border: 2rpx solid #4A90D9;
  border-radius: 12rpx;
  padding: 20rpx;
  text-align: center;
}

.test-btn:active {
  background: #f0f7ff;
}

.test-btn.testing {
  opacity: 0.7;
  border-color: #ccc;
}

.test-btn-text {
  font-size: 26rpx;
  color: #4A90D9;
  font-weight: 500;
}

.test-result {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 16rpx 20rpx;
  border-radius: 12rpx;
  margin-top: 12rpx;
}

.test-result.success {
  background: #f0f9f0;
}

.test-result.error {
  background: #fff0f0;
}

.test-result-icon {
  font-size: 28rpx;
}

.test-result-text {
  font-size: 24rpx;
  color: #333;
  flex: 1;
}

/* 保存按钮 */
.save-btn {
  background: linear-gradient(135deg, #4A90D9, #357ABD);
  border-radius: 12rpx;
  padding: 24rpx;
  text-align: center;
  margin-top: 20rpx;
}

.save-btn:active {
  opacity: 0.85;
}

.save-btn-text {
  font-size: 28rpx;
  color: #ffffff;
  font-weight: 600;
}

/* 菜单列表 */
.menu-list {
  background: #ffffff;
  border-radius: 16rpx;
  overflow: hidden;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);
}

.menu-item {
  display: flex;
  align-items: center;
  padding: 28rpx 24rpx;
  border-bottom: 2rpx solid #f5f7fa;
}

.menu-item:last-child {
  border-bottom: none;
}

.menu-item:active {
  background: #f8f9fa;
}

.menu-item.danger:active {
  background: #fff5f5;
}

.menu-item-icon {
  font-size: 32rpx;
  margin-right: 16rpx;
  width: 44rpx;
  text-align: center;
}

.menu-item-info {
  flex: 1;
}

.menu-item-title {
  font-size: 26rpx;
  color: #333;
  font-weight: 500;
  display: block;
}

.menu-item-desc {
  font-size: 22rpx;
  color: #999;
  display: block;
  margin-top: 4rpx;
}

.danger-desc {
  color: #ff4d4f;
}

.menu-item-arrow {
  font-size: 28rpx;
  color: #ccc;
}

/* 关于 */
.about-card {
  background: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);
}

.about-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16rpx 0;
  border-bottom: 2rpx solid #f5f7fa;
}

.about-row:last-child {
  border-bottom: none;
}

.about-label {
  font-size: 24rpx;
  color: #666;
}

.about-value {
  font-size: 24rpx;
  color: #333;
  font-weight: 500;
}
</style>
