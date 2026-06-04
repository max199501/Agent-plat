<template>
  <view class="import-page" :style="{ paddingTop: statusBarHeight + 88 + 'px' }">
    <!-- 顶部导航 -->
    <view class="nav-bar" :style="{ paddingTop: statusBarHeight + 'px' }">
      <view class="nav-content">
        <view class="nav-back" @tap="goBack">
          <text class="back-icon">←</text>
        </view>
        <text class="nav-title">导入对话</text>
        <view class="nav-placeholder" />
      </view>
    </view>

    <scroll-view class="import-scroll" scroll-y>
      <!-- 选择导入方式 -->
      <view class="section">
        <text class="section-title">导入方式</text>
        <view class="tab-bar">
          <view
            :class="['tab-item', importMode === 'paste' ? 'active' : '']"
            @tap="importMode = 'paste'"
          >
            <text class="tab-icon">📝</text>
            <text class="tab-label">粘贴文本</text>
          </view>
          <view
            :class="['tab-item', importMode === 'file' ? 'active' : '']"
            @tap="importMode = 'file'"
          >
            <text class="tab-icon">📄</text>
            <text class="tab-label">上传文件</text>
          </view>
        </view>
      </view>

      <!-- 选择格式 -->
      <view class="section">
        <text class="section-title">来源格式</text>
        <view class="format-options">
          <view
            v-for="fmt in formats"
            :key="fmt.value"
            :class="['format-item', sourceFormat === fmt.value ? 'active' : '']"
            @tap="sourceFormat = fmt.value"
          >
            <text class="format-label">{{ fmt.label }}</text>
            <text class="format-desc">{{ fmt.desc }}</text>
          </view>
        </view>
      </view>

      <!-- 粘贴/上传区域 -->
      <view class="section" v-if="importMode === 'paste'">
        <text class="section-title">粘贴对话内容</text>
        <textarea
          v-model="pastedText"
          class="paste-textarea"
          placeholder="将对话记录粘贴到这里..."
          placeholder-style="color: #ccc; font-size: 26rpx;"
          :maxlength="50000"
          auto-height
        />
      </view>

      <view class="section" v-if="importMode === 'file'">
        <text class="section-title">上传文件</text>
        <view class="upload-zone" @tap="chooseFile">
          <text class="upload-icon">📂</text>
          <text class="upload-text">点击选择文件</text>
          <text class="upload-hint">支持 TXT、Markdown、JSON 格式</text>
        </view>
        <text v-if="selectedFileName" class="file-name">已选择：{{ selectedFileName }}</text>
      </view>

      <!-- 解析按钮 -->
      <view class="section" v-if="hasContent">
        <view class="parse-btn" @tap="parseContent">
          <text class="parse-btn-text">🔍 解析对话</text>
        </view>
      </view>

      <!-- 解析预览 -->
      <view v-if="parsedData" class="section">
        <view class="preview-header">
          <text class="section-title">解析预览</text>
          <text class="preview-count">识别到 {{ parsedData.messages.length }} 条消息</text>
        </view>

        <!-- 识别结果 -->
        <view class="preview-list">
          <view
            v-for="(msg, index) in parsedData.messages"
            :key="index"
            :class="['preview-item', msg.role === 'user' ? 'user' : 'ai']"
          >
            <text class="preview-role">{{ msg.role === 'user' ? '👤 用户' : '🤖 AI' }}</text>
            <text class="preview-content">{{ msg.content.substring(0, 200) }}</text>
          </view>
        </view>

        <!-- 提取的主题 -->
        <view v-if="parsedData.topic" class="topic-display">
          <text class="topic-label">识别主题：</text>
          <text class="topic-text">{{ parsedData.topic }}</text>
        </view>

        <!-- 保存选项 -->
        <view class="save-options">
          <view class="option-card" @tap="saveAsConversation">
            <text class="option-icon">💬</text>
            <text class="option-text">保存为对话</text>
          </view>
          <view class="option-card" @tap="saveAsAchievement">
            <text class="option-icon">📚</text>
            <text class="option-text">提取关键成果</text>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'

const statusBarHeight = ref(44)
const importMode = ref('paste')
const sourceFormat = ref('general')
const pastedText = ref('')
const selectedFileName = ref('')
const selectedFileContent = ref('')
const parsedData = ref(null)
const parsing = ref(false)

const formats = [
  { value: 'general', label: '通用格式', desc: '自动识别角色标签' },
  { value: 'doubao', label: '豆包格式', desc: '"用户："和"助手："开头' },
  { value: 'deepseek', label: 'DeepSeek格式', desc: '"User："和"Assistant："开头' }
]

const hasContent = computed(() => {
  return (importMode.value === 'paste' && pastedText.value.trim()) ||
         (importMode.value === 'file' && selectedFileContent.value)
})

onMounted(() => {
  const sysInfo = uni.getSystemInfoSync()
  statusBarHeight.value = sysInfo.statusBarHeight || 44
})

function goBack() {
  uni.navigateBack()
}

function chooseFile() {
  uni.chooseMessageFile ? uni.chooseMessageFile({
    count: 1,
    type: 'file',
    extension: ['txt', 'md', 'json'],
    success: (res) => {
      const file = res.tempFiles[0]
      selectedFileName.value = file.name
      readFileContent(file.path)
    }
  }) : uni.showToast({ title: '当前环境不支持文件选择', icon: 'none' })
}

function readFileContent(filePath) {
  const fs = uni.getFileSystemManager()
  try {
    const content = fs.readFileSync(filePath, 'utf-8')
    selectedFileContent.value = content
  } catch (e) {
    uni.showToast({ title: '读取文件失败', icon: 'none' })
  }
}

async function parseContent() {
  const text = importMode.value === 'paste' ? pastedText.value : selectedFileContent.value
  if (!text.trim()) return

  parsing.value = true
  try {
    const result = await uniCloud.callFunction({
      name: 'parseImportedConversation',
      data: {
        content: text,
        format: sourceFormat.value
      }
    })
    if (result.result.code === 0) {
      parsedData.value = result.result.data
    } else {
      throw new Error(result.result.message)
    }
  } catch (e) {
    uni.showToast({ title: '解析失败：' + e.message, icon: 'none' })
  } finally {
    parsing.value = false
  }
}

async function saveAsConversation() {
  if (!parsedData.value) return

  uni.showLoading({ title: '保存中...' })
  try {
    const result = await uniCloud.callFunction({
      name: 'saveImportedConversation',
      data: {
        userId: uni.getStorageSync('userId'),
        messages: parsedData.value.messages,
        topic: parsedData.value.topic,
        saveAsConversation: true,
        saveAsAchievement: false
      }
    })
    if (result.result.code === 0) {
      uni.hideLoading()
      uni.showModal({
        title: '保存成功',
        content: result.result.data.message,
        success: () => {
          uni.navigateBack()
        }
      })
    } else {
      throw new Error(result.result.message)
    }
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: '保存失败：' + e.message, icon: 'none' })
  }
}

async function saveAsAchievement() {
  if (!parsedData.value) return

  uni.showLoading({ title: '提取中...' })
  try {
    const result = await uniCloud.callFunction({
      name: 'saveImportedConversation',
      data: {
        userId: uni.getStorageSync('userId'),
        messages: parsedData.value.messages,
        topic: parsedData.value.topic,
        saveAsConversation: false,
        saveAsAchievement: true
      }
    })
    if (result.result.code === 0) {
      uni.hideLoading()
      uni.showModal({
        title: '保存成功',
        content: result.result.data.message,
        success: () => {
          uni.navigateBack()
        }
      })
    } else {
      throw new Error(result.result.message)
    }
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: '提取失败：' + e.message, icon: 'none' })
  }
}
</script>

<style scoped>
.import-page {
  height: 100vh;
  background: #f5f7fa;
}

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

.import-scroll {
  flex: 1;
  height: 100%;
  padding: 30rpx;
}

.section {
  margin-bottom: 32rpx;
}

.section-title {
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
  display: block;
  margin-bottom: 16rpx;
}

/* Tab */
.tab-bar {
  display: flex;
  gap: 16rpx;
}

.tab-item {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  background: #ffffff;
  border: 2rpx solid #e8e8e8;
  border-radius: 16rpx;
  padding: 24rpx;
}

.tab-item.active {
  border-color: #4A90D9;
  background: #f0f7ff;
}

.tab-icon { font-size: 36rpx; }
.tab-label { font-size: 26rpx; color: #333; font-weight: 500; }

/* 格式选项 */
.format-options {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.format-item {
  display: flex;
  flex-direction: column;
  background: #ffffff;
  border: 2rpx solid #e8e8e8;
  border-radius: 12rpx;
  padding: 20rpx;
}

.format-item.active {
  border-color: #4A90D9;
  background: #f0f7ff;
}

.format-label {
  font-size: 26rpx;
  color: #333;
  font-weight: 500;
}

.format-desc {
  font-size: 22rpx;
  color: #999;
  margin-top: 4rpx;
}

/* 粘贴区 */
.paste-textarea {
  width: 100%;
  min-height: 300rpx;
  background: #ffffff;
  border: 2rpx solid #e8e8e8;
  border-radius: 16rpx;
  padding: 24rpx;
  font-size: 26rpx;
  color: #333;
  line-height: 1.8;
  box-sizing: border-box;
}

/* 上传区 */
.upload-zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: #ffffff;
  border: 4rpx dashed #e8e8e8;
  border-radius: 16rpx;
  padding: 60rpx;
}

.upload-zone:active {
  border-color: #4A90D9;
  background: #f0f7ff;
}

.upload-icon { font-size: 64rpx; margin-bottom: 16rpx; }
.upload-text { font-size: 28rpx; color: #666; }
.upload-hint { font-size: 22rpx; color: #ccc; margin-top: 8rpx; }

.file-name {
  font-size: 24rpx;
  color: #4A90D9;
  display: block;
  margin-top: 12rpx;
}

/* 解析按钮 */
.parse-btn {
  background: linear-gradient(135deg, #4A90D9, #357ABD);
  border-radius: 16rpx;
  padding: 24rpx;
  text-align: center;
}

.parse-btn:active { opacity: 0.8; }

.parse-btn-text {
  font-size: 28rpx;
  color: #ffffff;
  font-weight: 500;
}

/* 预览 */
.preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16rpx;
}

.preview-count {
  font-size: 22rpx;
  color: #4A90D9;
}

.preview-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}

.preview-item {
  background: #ffffff;
  border-radius: 12rpx;
  padding: 16rpx;
  border-left: 6rpx solid #e8e8e8;
}

.preview-item.user {
  border-left-color: #4A90D9;
}

.preview-item.ai {
  border-left-color: #52c41a;
}

.preview-role {
  font-size: 22rpx;
  font-weight: 600;
  display: block;
  margin-bottom: 4rpx;
}

.preview-content {
  font-size: 24rpx;
  color: #666;
  line-height: 1.5;
  display: block;
}

/* 主题 */
.topic-display {
  background: #f0f7ff;
  border-radius: 12rpx;
  padding: 16rpx;
  margin-top: 16rpx;
}

.topic-label {
  font-size: 22rpx;
  color: #666;
}

.topic-text {
  font-size: 24rpx;
  color: #4A90D9;
  font-weight: 500;
}

/* 保存选项 */
.save-options {
  display: flex;
  gap: 16rpx;
  margin-top: 16rpx;
}

.option-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  background: #ffffff;
  border: 2rpx solid #e8e8e8;
  border-radius: 16rpx;
  padding: 24rpx;
}

.option-card:active {
  border-color: #4A90D9;
  background: #f0f7ff;
}

.option-icon { font-size: 40rpx; margin-bottom: 8rpx; }
.option-text { font-size: 24rpx; color: #333; }
</style>
