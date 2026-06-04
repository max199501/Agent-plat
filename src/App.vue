<template>
  <view class="app-container">
    <slot />
  </view>
</template>

<script setup>
import { onLaunch, onShow, onHide } from '@dcloudio/uni-app'
import { uniCloudAvailable } from './main'

onLaunch(() => {
  console.log('AI Agent平台启动 v1.0.0')
  // 检查登录状态
  checkLogin()
  // 检查uniCloud
  setTimeout(checkUniCloud, 500)
  // 检查API Key配置
  setTimeout(checkApiConfig, 1000)
})

function checkUniCloud() {
  if (!uniCloudAvailable) {
    setTimeout(() => {
      uni.showModal({
        title: '📡 需要关联云服务空间',
        content: '当前为 CLI 模式运行，uniCloud 功能需先在 HBuilderX 中关联服务空间。\n\n当前可正常使用：\n✅ 界面浏览和交互\n✅ 设置页配置 API Key\n✅ 测试连接\n\n如需完整功能，请用 HBuilderX 打开项目并关联 uniCloud 服务空间。',
        confirmText: '知道了',
        cancelText: '查看文档',
        success: (res) => {
          if (!res.confirm) {
            // 如果用户点击"查看文档"，可以打开SETUP.md
          }
        }
      })
    }, 2000)
  }
}

onShow(() => {
  console.log('App Show')
})

onHide(() => {
  console.log('App Hide')
})

function checkLogin() {
  let userId = uni.getStorageSync('userId')
  if (!userId) {
    // 生成匿名用户ID
    userId = 'anon_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9)
    uni.setStorageSync('userId', userId)
  }
  return userId
}

function checkApiConfig() {
  const apiKey = uni.getStorageSync('deepseek_api_key')
  if (!apiKey) {
    // 延迟显示提示，避免干扰首屏渲染
    setTimeout(() => {
      uni.showModal({
        title: '⚠️ 需要配置API密钥',
        content: '请先在设置中配置DeepSeek API密钥，否则AI功能无法使用。\n\n可在 platform.deepseek.com 获取API Key。',
        confirmText: '去设置',
        cancelText: '稍后',
        success: (res) => {
          if (res.confirm) {
            uni.navigateTo({ url: '/pages/settings/settings' })
          }
        }
      })
    }, 1500)
  }
}
</script>

<style>
/* 全局样式 */
page {
  background-color: #f5f7fa;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  color: #333333;
  font-size: 28rpx;
  line-height: 1.6;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

/* 安全区域适配 */
.safe-area-inset-bottom {
  padding-bottom: constant(safe-area-inset-bottom);
  padding-bottom: env(safe-area-inset-bottom);
}

/* 滚动条样式 */
::-webkit-scrollbar {
  width: 4rpx;
  height: 4rpx;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.15);
  border-radius: 4rpx;
}

/* 骨架屏动画 */
@keyframes shimmer {
  0% {
    background-position: -1000rpx 0;
  }
  100% {
    background-position: 1000rpx 0;
  }
}

.skeleton {
  background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
  background-size: 1000rpx 100%;
  animation: shimmer 2s infinite;
  border-radius: 8rpx;
}

/* 通用按钮样式 */
.btn-primary {
  background: linear-gradient(135deg, #4A90D9, #357ABD);
  color: #ffffff;
  border: none;
  border-radius: 12rpx;
  padding: 20rpx 40rpx;
  font-size: 28rpx;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s ease;
}

.btn-primary:active {
  opacity: 0.85;
  transform: scale(0.98);
}

.btn-secondary {
  background: #ffffff;
  color: #4A90D9;
  border: 2rpx solid #4A90D9;
  border-radius: 12rpx;
  padding: 18rpx 36rpx;
  font-size: 28rpx;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.btn-secondary:active {
  background: #f0f7ff;
}

/* 消息气泡动画 */
@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(20rpx);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.message-enter {
  animation: fadeInUp 0.3s ease;
}

/* 标签样式 */
.tag {
  display: inline-flex;
  align-items: center;
  background: #f0f7ff;
  color: #4A90D9;
  border-radius: 8rpx;
  padding: 4rpx 16rpx;
  font-size: 22rpx;
  margin: 4rpx;
}

/* 卡片样式 */
.card {
  background: #ffffff;
  border-radius: 16rpx;
  box-shadow: 0 2rpx 12rpx rgba(0, 0, 0, 0.06);
  padding: 30rpx;
  margin-bottom: 20rpx;
}

/* 弹窗遮罩 */
.mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  z-index: 999;
}
</style>
