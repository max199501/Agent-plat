import { createSSRApp } from 'vue'
import App from './App.vue'

// uniCloud 是否可用
let uniCloudAvailable = false

try {
  if (typeof uniCloud !== 'undefined') {
    // 尝试初始化 uniCloud（CLI 模式下需要先关联服务空间）
    uniCloud.init()
    uniCloudAvailable = true
  }
} catch (e) {
  console.warn('uniCloud 初始化失败，请先在 HBuilderX 中关联服务空间:', e.message)
  uniCloudAvailable = false
}

export { uniCloudAvailable }

/**
 * 通用数据获取方法（自动注入userId和API配置）
 * 优先使用 uniCloud，不可用时返回 mock 数据
 */
export async function callCloudFunction(name, data = {}) {
  const userId = uni.getStorageSync('userId') || ''
  const apiKey = uni.getStorageSync('deepseek_api_key') || ''
  const apiBaseUrl = uni.getStorageSync('deepseek_base_url') || ''
  const apiModel = uni.getStorageSync('deepseek_model') || ''

  if (!uniCloudAvailable) {
    console.warn(`[mock] ${name} 被调用，参数:`, { ...data, userId })
    throw new Error('请在 HBuilderX 中关联 uniCloud 服务空间后使用完整功能。设置页中的 API Key 配置和测试连接功能仍可使用。')
  }

  const result = await uniCloud.callFunction({
    name,
    data: {
      ...data,
      userId,
      ...(apiKey ? { _apiKey: apiKey } : {}),
      ...(apiBaseUrl ? { _apiBaseUrl: apiBaseUrl } : {}),
      ...(apiModel ? { _apiModel: apiModel } : {})
    }
  })

  if (result.result.code !== 0) {
    throw new Error(result.result.message || '请求失败')
  }
  return result.result.data
}

export function createApp() {
  const app = createSSRApp(App)

  // 全局provide云函数调用器，方便 <script setup> 使用
  app.provide('$cf', callCloudFunction)

  // 全局混入 - 通用方法
  app.mixin({
    methods: {
      // 格式化时间
      $formatTime(timestamp) {
        if (!timestamp) return ''
        const date = new Date(timestamp)
        const now = new Date()
        const diff = now - date
        const minutes = Math.floor(diff / 60000)
        const hours = Math.floor(diff / 3600000)
        const days = Math.floor(diff / 86400000)

        if (minutes < 1) return '刚刚'
        if (minutes < 60) return minutes + '分钟前'
        if (hours < 24) return hours + '小时前'
        if (days < 7) return days + '天前'

        const year = date.getFullYear()
        const month = String(date.getMonth() + 1).padStart(2, '0')
        const day = String(date.getDate()).padStart(2, '0')
        if (year === now.getFullYear()) {
          return month + '-' + day
        }
        return year + '-' + month + '-' + day
      },

      // 调用云函数（自动注入userId和API配置）
      async $callFunction(name, data = {}) {
        try {
          const userId = uni.getStorageSync('userId') || ''
          const apiKey = uni.getStorageSync('deepseek_api_key') || ''
          const apiBaseUrl = uni.getStorageSync('deepseek_base_url') || ''
          const apiModel = uni.getStorageSync('deepseek_model') || ''
          
          const result = await uniCloud.callFunction({
            name,
            data: {
              ...data,
              userId,
              ...(apiKey ? { _apiKey: apiKey } : {}),
              ...(apiBaseUrl ? { _apiBaseUrl: apiBaseUrl } : {}),
              ...(apiModel ? { _apiModel: apiModel } : {})
            }
          })
          if (result.result.code !== 0) {
            throw new Error(result.result.message || '请求失败')
          }
          return result.result.data
        } catch (e) {
          console.error(`云函数 ${name} 调用失败:`, e)
          uni.showToast({
            title: e.message || '网络错误，请稍后重试',
            icon: 'none',
            duration: 3000
          })
          throw e
        }
      },

      // 显示成功提示
      $showSuccess(title) {
        uni.showToast({
          title,
          icon: 'success',
          duration: 2000
        })
      },

      // 显示错误提示
      $showError(title) {
        uni.showToast({
          title,
          icon: 'none',
          duration: 3000
        })
      },

      // 导航到页面
      $navigateTo(url, params = {}) {
        const query = Object.entries(params)
          .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
          .join('&')
        const fullUrl = query ? `${url}?${query}` : url
        uni.navigateTo({ url: fullUrl })
      }
    }
  })

  return {
    app
  }
}
