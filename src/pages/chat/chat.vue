<template>
  <view class="chat-page" :style="{ paddingTop: statusBarHeight + 88 + 'px' }">
    <!-- 顶部导航 -->
    <view class="nav-bar" :style="{ paddingTop: statusBarHeight + 'px' }">
      <view class="nav-content">
        <view class="nav-back" @tap="goBack">
          <text class="back-icon">←</text>
        </view>
        <view class="nav-info">
          <text class="nav-avatar">{{ agent.icon || '🤖' }}</text>
          <text class="nav-title">{{ agent.name }}</text>
        </view>
        <view class="nav-menu" @tap="showMenu = true">
          <text class="menu-icon">⋯</text>
        </view>
      </view>
    </view>

    <!-- 三栏布局：左侧导航 + 中间对话 + 右侧操作区 -->
    <view class="three-panel">

      <!-- ===== 左侧：导航栏（智能体列表） ===== -->
      <view class="left-panel">
        <text class="panel-title">智能体</text>
        <scroll-view class="left-scroll" scroll-y>
          <view
            v-for="agt in agentList"
            :key="agt._id"
            :class="['agent-nav-item', agt._id === agentId ? 'active' : '']"
            @tap="switchAgent(agt)"
          >
            <text class="agent-nav-icon">{{ agt.icon || '🤖' }}</text>
            <text class="agent-nav-name">{{ agt.name }}</text>
          </view>
        </scroll-view>
        <view class="left-footer">
          <view class="left-footer-btn" @tap="goHome">
            <text class="left-footer-icon">🏠</text>
            <text class="left-footer-text">返回首页</text>
          </view>
        </view>
      </view>

      <!-- ===== 中间：对话窗口 ===== -->
      <view class="center-panel">
        <scroll-view
          class="message-list"
          scroll-y
          :scroll-top="scrollTop"
          :style="{ paddingBottom: keyboardHeight + 120 + 'px' }"
        >
          <view v-if="hasMoreMessages" class="load-more" @tap="loadMoreMessages">
            <text class="load-more-text">加载更早消息</text>
          </view>

          <view
            v-for="(msg, index) in messages"
            :key="msg._id || index"
            :class="['message-item', msg.role === 'user' ? 'user-message' : 'ai-message', msg.animate ? 'message-enter' : '']"
            @longpress="showMessageMenu(msg, $event)"
          >
            <view v-if="msg.role === 'assistant' || msg.role === 'ai'" class="message-avatar">
              {{ agent.icon || '🤖' }}
            </view>
            <view :class="['message-bubble', msg.role === 'user' ? 'user-bubble' : 'ai-bubble']">
              <view v-if="msg.reasoning" class="reasoning-block">
                <view class="reasoning-header" @tap="msg.showReasoning = !msg.showReasoning">
                  <text class="reasoning-icon">💭</text>
                  <text class="reasoning-label">思考过程</text>
                  <text class="reasoning-toggle">{{ msg.showReasoning ? '收起' : '展开' }}</text>
                </view>
                <view v-if="msg.showReasoning" class="reasoning-content">
                  <text class="reasoning-text">{{ msg.reasoning }}</text>
                </view>
              </view>
              <view class="message-text">
                <text>{{ msg.content }}</text>
              </view>
              <view v-if="msg.role === 'assistant' || msg.role === 'ai'" class="message-actions">
                <view class="action-btn" @tap="showSaveDialog(msg)">
                  <text class="action-icon">📥</text>
                  <text class="action-label">存入成果库</text>
                </view>
                <view class="action-btn" @tap="copyMessage(msg)">
                  <text class="action-icon">📋</text>
                  <text class="action-label">复制</text>
                </view>
              </view>
            </view>
          </view>

          <view v-if="isLoading" class="message-item ai-message">
            <view class="message-avatar">{{ agent.icon || '🤖' }}</view>
            <view class="message-bubble ai-bubble loading-bubble">
              <text class="loading-dot">.</text>
              <text class="loading-dot">.</text>
              <text class="loading-dot">.</text>
            </view>
          </view>

          <view v-if="missingHints" class="hint-bar">
            <text class="hint-icon">💡</text>
            <text class="hint-text">{{ missingHints }}</text>
          </view>
        </scroll-view>

        <!-- 输入区域（中间底部） -->
        <view class="input-area">
          <view v-if="showReferencePanel" class="reference-panel">
            <view class="reference-search">
              <input v-model="referenceSearch" class="reference-input" placeholder="搜索成果..." placeholder-style="color: #999; font-size: 24rpx;" />
            </view>
            <scroll-view class="reference-list" scroll-y>
              <view v-for="ref in referenceResults" :key="ref._id" class="reference-item" @tap="selectReference(ref)">
                <text class="ref-title">{{ ref.title }}</text>
                <text class="ref-summary">{{ (ref.summary || ref.content || '').substring(0, 50) }}</text>
              </view>
              <view v-if="referenceResults.length === 0" class="ref-empty">
                <text class="ref-empty-text">没有找到匹配的成果</text>
              </view>
            </scroll-view>
          </view>
          <view class="input-wrapper">
            <view class="textarea-row">
              <textarea
                v-model="inputText" id="chat-input" class="input-textarea"
                placeholder="输入消息..." placeholder-style="color: #999; font-size: 28rpx;"
                :maxlength="4000" :auto-height="true" confirm-type="send"
                @confirm="sendMessage" @input="onInput" @focus="onInputFocus" @blur="onInputBlur"
              />
              <view class="send-btn" @tap="sendMessage">
                <text class="send-icon">➤</text>
              </view>
            </view>
            <view class="input-actions">
              <text class="char-count">{{ inputText.length }}/4000</text>
              <view class="action-row">
                <text class="reference-btn" @tap="insertAtSymbol">@</text>
                <text class="enter-hint">Enter 发送</text>
              </view>
            </view>
          </view>
        </view>
      </view>

      <!-- ===== 右侧：对话操作按钮区 ===== -->
      <view class="right-panel">
        <text class="panel-title">操作</text>
        <view class="right-actions">
          <view class="right-action-btn" @tap="summarizeConversation">
            <text class="ra-icon">📝</text>
            <text class="ra-label">对话提炼</text>
            <text class="ra-desc">总结对话要点</text>
          </view>
          <view class="right-action-btn" @tap="deleteConversation">
            <text class="ra-icon">🗑️</text>
            <text class="ra-label">对话删除</text>
            <text class="ra-desc">清空当前对话</text>
          </view>
          <view class="right-action-btn" @tap="createAgentFromChat">
            <text class="ra-icon">🤖</text>
            <text class="ra-label">生成智能体</text>
            <text class="ra-desc">从对话提炼</text>
          </view>
          <view v-if="pendingAgentForChat" class="right-action-btn confirm" @tap="confirmCreateAgentFromChat">
            <text class="ra-icon">✅</text>
            <text class="ra-label">确认生成</text>
            <text class="ra-desc">{{ pendingAgentForChat.name }}</text>
          </view>
        </view>
      </view>
    </view>

    <!-- 顶部菜单弹窗 -->
    <view v-if="showMenu" class="mask" @tap="showMenu = false">
      <view class="menu-dialog" @tap.stop>
        <text class="menu-title">{{ agent.name }}</text>
        <view class="menu-item" @tap="showAgentDetail">
          <text class="menu-item-icon">📋</text>
          <text class="menu-item-text">查看详情</text>
        </view>
        <view class="menu-item" @tap="showEditPrompt">
          <text class="menu-item-icon">✏️</text>
          <text class="menu-item-text">编辑指令</text>
        </view>
        <view class="menu-item" @tap="showImportPage">
          <text class="menu-item-icon">📥</text>
          <text class="menu-item-text">导入对话</text>
        </view>
        <view class="menu-item cancel" @tap="showMenu = false">取消</view>
      </view>
    </view>

    <!-- 存入成果库弹窗 -->
    <view v-if="showSaveDialogFlag" class="mask" @tap="showSaveDialogFlag = false">
      <view class="save-dialog" @tap.stop>
        <text class="dialog-title">存入成果库</text>
        <view class="form-group">
          <text class="form-label">标题</text>
          <input v-model="saveForm.title" class="form-input" placeholder="给成果取个名字" />
        </view>
        <view class="form-group">
          <text class="form-label">标签（逗号分隔）</text>
          <input v-model="saveForm.tags" class="form-input" placeholder="如：技术,周报,总结" />
        </view>
        <view class="form-group">
          <text class="form-label">分类</text>
          <picker :value="saveForm.categoryIndex" :range="saveCategories" @change="onCategoryChange">
            <view class="form-input">{{ saveCategories[saveForm.categoryIndex] || '请选择' }}</view>
          </picker>
        </view>
        <view class="dialog-buttons">
          <view class="dialog-btn cancel" @tap="showSaveDialogFlag = false">取消</view>
          <view class="dialog-btn confirm" @tap="confirmSave">保存</view>
        </view>
      </view>
    </view>

    <!-- 编辑指令弹窗 -->
    <view v-if="showEditDialog" class="mask" @tap="showEditDialog = false">
      <view class="edit-dialog" @tap.stop>
        <text class="dialog-title">编辑系统指令</text>
        <textarea
          v-model="editPromptText"
          class="edit-textarea"
          placeholder="输入新的系统指令..."
          :maxlength="2000"
          auto-height
        />
        <view class="dialog-buttons">
          <view class="dialog-btn cancel" @tap="showEditDialog = false">取消</view>
          <view class="dialog-btn confirm" @tap="confirmEditPrompt">保存</view>
        </view>
      </view>
    </view>

    <!-- 智能体详情弹窗 -->
    <view v-if="showDetailDialog" class="mask" @tap="showDetailDialog = false">
      <view class="detail-dialog" @tap.stop>
        <text class="dialog-title">智能体详情</text>
        <view class="detail-item">
          <text class="detail-label">名称</text>
          <text class="detail-value">{{ agent.name }}</text>
        </view>
        <view class="detail-item">
          <text class="detail-label">图标</text>
          <text class="detail-value">{{ agent.icon || '🤖' }}</text>
        </view>
        <view class="detail-item">
          <text class="detail-label">分类</text>
          <text class="detail-value">{{ agent.category || '通用' }}</text>
        </view>
        <view class="detail-item">
          <text class="detail-label">创建时间</text>
          <text class="detail-value">{{ $formatTime(agent.createdAt) }}</text>
        </view>
        <view class="detail-item">
          <text class="detail-label">系统指令</text>
          <text class="detail-value detail-prompt">{{ agent.systemPrompt }}</text>
        </view>
        <view class="dialog-buttons">
          <view class="dialog-btn confirm" @tap="showDetailDialog = false">关闭</view>
        </view>
      </view>
    </view>

    <!-- 消息长按菜单 -->
    <view v-if="showMsgMenu" class="mask" @tap="showMsgMenu = false">
      <view class="msg-menu" @tap.stop>
        <view class="menu-item" @tap="copySelectedMessage">
          <text class="menu-item-icon">📋</text>
          <text class="menu-item-text">复制消息</text>
        </view>
        <view v-if="selectedMsg?.role !== 'user'" class="menu-item" @tap="saveSelectedMessage">
          <text class="menu-item-icon">📥</text>
          <text class="menu-item-text">存入成果库</text>
        </view>
        <view class="menu-item cancel" @tap="showMsgMenu = false">取消</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, onMounted, nextTick, onUnmounted } from 'vue'

const statusBarHeight = ref(44)
const keyboardHeight = ref(0)
const agentId = ref('')
const agent = ref({ name: '加载中...', icon: '🤖' })
const agentList = ref([])
const conversationId = ref('')
const messages = ref([])
const inputText = ref('')
const isLoading = ref(false)
const scrollTop = ref(0)
let scrollId = 0
const hasMoreMessages = ref(false)
const currentPage = ref(1)
const missingHints = ref(null)

// 生成智能体（从对话提炼）
const pendingAgentForChat = ref(null)
const isSummarizing = ref(false)

// @引用
const showReferencePanel = ref(false)
const referenceSearch = ref('')
const referenceResults = ref([])
const selectedReferences = ref([])

// 菜单弹窗
const showMenu = ref(false)
const showDetailDialog = ref(false)
const showEditDialog = ref(false)
const editPromptText = ref('')

// 保存成果弹窗
const showSaveDialogFlag = ref(false)
const showMsgMenu = ref(false)
const selectedMsg = ref(null)
const saveForm = ref({
  title: '',
  tags: '',
  categoryIndex: 0
})
const saveCategories = ['通用', '技术', '生活', '工作', '学习', '思考']

onMounted(async () => {
  const sysInfo = uni.getSystemInfoSync()
  statusBarHeight.value = sysInfo.statusBarHeight || 44

  // 获取参数
  const pages = getCurrentPages()
  const currentPage_ = pages[pages.length - 1]
  const options = currentPage_.$page.options || currentPage_.options || {}
  agentId.value = options.agentId
  agent.value.name = decodeURIComponent(options.agentName || '智能体')

  // 监听键盘高度变化
  uni.onKeyboardHeightChange((res) => {
    keyboardHeight.value = res.height || 0
    if (res.height > 0) {
      setTimeout(() => {
        scrollToBottom()
      }, 300)
    }
  })

  // 添加键盘监听：Enter发送，Shift+Enter换行
  // #ifdef H5
  setTimeout(() => {
    const el = document.querySelector('textarea')
    if (el) el.addEventListener('keydown', handleChatKeydown)
  }, 500)
  // #endif

  if (agentId.value) {
    await loadAgentInfo()
    await loadAgentList()
    await initConversation()
    await loadLocalMessages()
  }
})

// #ifdef H5
function handleChatKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    sendMessage()
  }
}
// #endif

onUnmounted(() => {
  uni.offKeyboardHeightChange()
  saveLocalMessages()
})

async function loadAgentInfo() {
  try {
    const result = await uniCloud.callFunction({
      name: 'getAgents',
      data: { userId: uni.getStorageSync('userId') }
    })
    if (result.result.code === 0) {
      const agents = result.result.data
      const found = agents.find(a => a._id === agentId.value)
      if (found) { agent.value = found; return }
    }
    throw new Error('not found')
  } catch (e) {
    // CLI模式：从localStorage加载
    const local = uni.getStorageSync('local_agents') || []
    const found = local.find(a => a._id === agentId.value)
    if (found) {
      agent.value = found
    }
  }
}

async function loadAgentList() {
  try {
    const result = await uniCloud.callFunction({
      name: 'getAgents',
      data: { userId: uni.getStorageSync('userId') }
    })
    if (result.result.code === 0) {
      agentList.value = result.result.data || []
    } else {
      throw new Error('no data')
    }
  } catch {
    const local = uni.getStorageSync('local_agents') || []
    agentList.value = local
  }
}

function switchAgent(agt) {
  // 保存当前对话
  saveLocalMessages()
  // 切换到新智能体
  agentId.value = agt._id
  agent.value = agt
  initConversation()
  loadLocalMessages()
  nextTick(() => scrollToBottom())
}

function goHome() {
  saveLocalMessages()
  uni.navigateBack()
}

async function initConversation() {
  // 使用agentId作为本地对话ID（持久化key）
  conversationId.value = 'conv_' + agentId.value
  
  // 尝试通过uniCloud创建（忽略失败）
  try {
    await uniCloud.callFunction({
      name: 'createConversation',
      data: {
        userId: uni.getStorageSync('userId'),
        agentId: agentId.value
      }
    })
  } catch (e) {
    // CLI模式下忽略
  }
}

// 本地消息持久化
function getStorageKey() {
  return 'chat_msgs_' + agentId.value
}

function loadLocalMessages() {
  const saved = uni.getStorageSync(getStorageKey())
  if (saved) {
    try {
      messages.value = JSON.parse(saved)
    } catch {}
  }
}

function saveLocalMessages() {
  if (messages.value.length > 0) {
    uni.setStorageSync(getStorageKey(), JSON.stringify(messages.value.slice(-100)))
  }
}

async function loadMessages(page = 1) {
  if (!conversationId.value) return

  try {
    const result = await uniCloud.callFunction({
      name: 'getMessages',
      data: {
        conversationId: conversationId.value,
        page,
        pageSize: 20
      }
    })
    if (result.result.code === 0) {
      const data = result.result.data
      if (page === 1) {
        messages.value = data.messages.map(m => ({
          ...m,
          showReasoning: false,
          animate: true
        }))
      } else {
        messages.value = [...data.messages.map(m => ({
          ...m,
          showReasoning: false
        })), ...messages.value]
      }
      hasMoreMessages.value = data.hasMore
      currentPage.value = page

      nextTick(() => {
        scrollToBottom()
      })
    }
  } catch (e) {
    console.error('加载消息失败:', e)
  }
}

async function loadMoreMessages() {
  if (!hasMoreMessages.value || isLoading.value) return
  await loadMessages(currentPage.value + 1)
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || isLoading.value || !conversationId.value) return

  // 处理@引用
  let finalContent = content
  const references = []
  const refRegex = /\[成果：([^\]]+)\]/g
  let match
  while ((match = refRegex.exec(content)) !== null) {
    const ref = selectedReferences.value.find(r => r.title === match[1])
    if (ref) {
      references.push(ref)
    }
  }

  if (references.length > 0) {
    finalContent += '\n\n【引用成果】\n' + references.map(r =>
      `- ${r.title}: ${(r.summary || r.content || '').substring(0, 200)}`
    ).join('\n')
  }

  // 添加用户消息
  messages.value.push({
    role: 'user',
    content: finalContent,
    animate: true,
    _id: 'temp_' + Date.now()
  })
  inputText.value = ''
  showReferencePanel.value = false
  isLoading.value = true
  missingHints.value = null

  nextTick(() => scrollToBottom())

  try {
    // 构建历史消息（最多最近20条）
    const historyMessages = messages.value
      .filter(m => m.role === 'user' || m.role === 'assistant' || m.role === 'ai')
      .slice(-20)
      .map(m => ({
        role: m.role === 'ai' ? 'assistant' : m.role,
        content: m.content
      }))

    let reply
    try {
      const result = await uniCloud.callFunction({
        name: 'chat',
        data: {
          userId: uni.getStorageSync('userId'),
          agentId: agentId.value,
          conversationId: conversationId.value,
          messages: historyMessages,
          stream: false
        }
      })

      if (result.result.code !== 0) throw new Error(result.result.message)

      reply = result.result.data.content

      if (result.result.data.missingHints) {
        missingHints.value = result.result.data.missingHints
      }
    } catch (cfErr) {
      // uniCloud 不可用，直连 DeepSeek API
      const apiKey = uni.getStorageSync('deepseek_api_key')
      if (!apiKey) throw new Error('请先在设置中配置API密钥')

      const systemPrompt = agent.value.systemPrompt || '你是一个有用的AI助手。'
      const apiMessages = [
        { role: 'system', content: systemPrompt },
        ...historyMessages
      ]

      const res = await fetch('https://api.deepseek.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + apiKey
        },
        body: JSON.stringify({
          model: uni.getStorageSync('deepseek_model') || 'deepseek-chat',
          messages: apiMessages,
          temperature: 0.7,
          max_tokens: 4096
        })
      })
      if (!res.ok) throw new Error('API请求失败 (' + res.status + ')')
      const json = await res.json()
      reply = json.choices?.[0]?.message?.content || '(无回复)'
    }

    // 添加AI回复
    messages.value.push({
      role: 'assistant',
      content: reply,
      _id: 'ai_' + Date.now(),
      animate: true,
      showReasoning: false
    })
  } catch (e) {
    messages.value.push({
      role: 'assistant',
      content: '抱歉，出错了：' + e.message,
      animate: true,
      showReasoning: false
    })
  } finally {
    isLoading.value = false
    saveLocalMessages()
    // 更新对话标题
    if (messages.value.length <= 2) {
      const firstMsg = messages.value.find(m => m.role === 'user')
      if (firstMsg) {
        updateConversationTitle(firstMsg.content.substring(0, 20))
      }
    }
    nextTick(() => scrollToBottom())
  }
}

async function updateConversationTitle(title) {
  try {
    const db = uniCloud.database()
    await db.collection('conversations').doc(conversationId.value).update({
      title
    })
  } catch (e) {
    console.error('更新标题失败:', e)
  }
}

// @引用功能
function onInput(e) {
  const value = e.detail.value
  const cursorPos = e.detail.cursor
  const beforeCursor = value.substring(0, cursorPos)
  const atIndex = beforeCursor.lastIndexOf('@')

  if (atIndex >= 0 && beforeCursor.substring(atIndex).length === 1) {
    showReferencePanel.value = true
    referenceSearch.value = ''
    searchReferences('')
  } else if (showReferencePanel.value && atIndex < 0) {
    showReferencePanel.value = false
  }
}

function insertAtSymbol() {
  inputText.value += '@'
  showReferencePanel.value = true
  referenceSearch.value = ''
  searchReferences('')
}

async function searchReferences(keyword) {
  try {
    const result = await uniCloud.callFunction({
      name: 'searchAchievementsForReference',
      data: {
        userId: uni.getStorageSync('userId'),
        keyword
      }
    })
    if (result.result.code === 0) {
      referenceResults.value = result.result.data
    }
  } catch (e) {
    console.error('搜索成果失败:', e)
  }
}

function selectReference(ref) {
  selectedReferences.value.push(ref)
  // 替换最后一个@为引用标记
  const lastAtIndex = inputText.value.lastIndexOf('@')
  if (lastAtIndex >= 0) {
    inputText.value = inputText.value.substring(0, lastAtIndex) + `[成果：${ref.title}] `
  }
  showReferencePanel.value = false
}

// 存入成果库
function showSaveDialog(msg) {
  selectedMsg.value = msg
  saveForm.value = {
    title: '',
    tags: '',
    categoryIndex: 0
  }
  showSaveDialogFlag.value = true
}

function onCategoryChange(e) {
  saveForm.value.categoryIndex = e.detail.value
}

async function confirmSave() {
  if (!saveForm.value.title.trim()) {
    uni.showToast({ title: '请输入标题', icon: 'none' })
    return
  }

  try {
    const result = await uniCloud.callFunction({
      name: 'saveAchievement',
      data: {
        userId: uni.getStorageSync('userId'),
        title: saveForm.value.title,
        content: selectedMsg.value.content,
        agentId: agentId.value,
        conversationId: conversationId.value,
        sourceMessageId: selectedMsg.value._id,
        tags: saveForm.value.tags.split(',').map(t => t.trim()).filter(Boolean),
        category: saveCategories[saveForm.value.categoryIndex]
      }
    })

    if (result.result.code === 0) {
      uni.showToast({ title: '已存入成果库', icon: 'success' })
      showSaveDialogFlag.value = false
    } else {
      throw new Error(result.result.message)
    }
  } catch (e) {
    uni.showToast({ title: '保存失败：' + e.message, icon: 'none' })
  }
}

// 菜单功能
function showAgentDetail() {
  showMenu.value = false
  showDetailDialog.value = true
}

function showEditPrompt() {
  showMenu.value = false
  editPromptText.value = agent.value.systemPrompt || ''
  showEditDialog.value = true
}

async function confirmEditPrompt() {
  if (!editPromptText.value.trim()) return

  try {
    const result = await uniCloud.callFunction({
      name: 'updateAgent',
      data: {
        userId: uni.getStorageSync('userId'),
        agentId: agentId.value,
        systemPrompt: editPromptText.value
      }
    })
    if (result.result.code === 0) {
      agent.value.systemPrompt = editPromptText.value
      uni.showToast({ title: '指令已更新', icon: 'success' })
      showEditDialog.value = false
    }
  } catch (e) {
    uni.showToast({ title: '更新失败', icon: 'none' })
  }
}

function showImportPage() {
  showMenu.value = false
  uni.navigateTo({ url: '/pages/import/import' })
}

// 消息菜单
function showMessageMenu(msg, event) {
  selectedMsg.value = msg
  showMsgMenu.value = true
}

function copyMessage(msg) {
  uni.setClipboardData({
    data: msg.content,
    success: () => {
      uni.showToast({ title: '已复制', icon: 'success' })
    }
  })
}

function copySelectedMessage() {
  if (selectedMsg.value) {
    copyMessage(selectedMsg.value)
  }
  showMsgMenu.value = false
}

function saveSelectedMessage() {
  showMsgMenu.value = false
  showSaveDialog(selectedMsg.value)
}

// 其他
// ===== 对话操作区功能 =====

/** 对话提炼：调用AI总结当前对话 */
async function summarizeConversation() {
  if (messages.value.length === 0) {
    uni.showToast({ title: '还没有消息可以提炼', icon: 'none' })
    return
  }
  isSummarizing.value = true
  try {
    const apiKey = uni.getStorageSync('deepseek_api_key')
    if (!apiKey) { uni.showToast({ title: '请先配置API密钥', icon: 'none' }); return }
    const baseUrl = uni.getStorageSync('deepseek_base_url') || 'https://api.deepseek.com'
    const model = uni.getStorageSync('deepseek_model') || 'deepseek-chat'

    const conversationText = messages.value
      .filter(m => m.role === 'user' || m.role === 'assistant' || m.role === 'ai')
      .map(m => `${m.role === 'user' ? '👤 用户' : '🤖 AI'}：${m.content.substring(0, 500)}`)
      .join('\n\n')

    const res = await fetch(baseUrl + '/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: '请将以下对话总结为要点列表，每个要点一行，不超过200字。' },
          { role: 'user', content: conversationText }
        ],
        temperature: 0.3,
        max_tokens: 500
      })
    })
    if (!res.ok) throw new Error('请求失败')
    const json = await res.json()
    const summary = json.choices[0].message.content

    messages.value.push({
      role: 'assistant',
      content: '📝 **对话提炼结果**\n\n' + summary,
      _id: 'summary_' + Date.now(),
      animate: true
    })
    saveLocalMessages()
    nextTick(() => scrollToBottom())
  } catch (e) {
    uni.showToast({ title: '提炼失败：' + e.message, icon: 'none' })
  } finally {
    isSummarizing.value = false
  }
}

/** 对话删除：清空当前对话 */
function deleteConversation() {
  uni.showModal({
    title: '确认删除',
    content: '确定要删除当前对话的所有消息吗？',
    success: (res) => {
      if (res.confirm) {
        messages.value = []
        uni.removeStorageSync(getStorageKey())
        uni.showToast({ title: '对话已清空', icon: 'success' })
      }
    }
  })
}

/** 生成智能体：从对话提炼出智能体配置 */
async function createAgentFromChat() {
  if (messages.value.length < 2) {
    uni.showToast({ title: '对话内容太少，多聊几句再试试', icon: 'none' })
    return
  }
  try {
    const apiKey = uni.getStorageSync('deepseek_api_key')
    if (!apiKey) { uni.showToast({ title: '请先配置API密钥', icon: 'none' }); return }
    const baseUrl = uni.getStorageSync('deepseek_base_url') || 'https://api.deepseek.com'
    const model = uni.getStorageSync('deepseek_model') || 'deepseek-chat'

    const conversationText = messages.value
      .filter(m => m.role === 'user' || m.role === 'assistant' || m.role === 'ai')
      .map(m => `${m.role === 'user' ? '用户' : 'AI'}：${m.content.substring(0, 300)}`)
      .join('\n\n')

    uni.showLoading({ title: '分析对话中...' })

    const res = await fetch(baseUrl + '/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: '分析下面的对话,返回JSON:{"name":"智能体名称(2-6字)","icon":"适量emoji","systemPrompt":"详细系统指令(300字)","summary":"要点总结(50字)"}。只返回JSON。' },
          { role: 'user', content: conversationText }
        ],
        temperature: 0.3,
        max_tokens: 1000
      })
    })
    if (!res.ok) throw new Error('请求失败')
    const json = await res.json()
    let info
    try {
      info = JSON.parse(json.choices[0].message.content.replace(/```json|```/g, '').trim())
    } catch {
      throw new Error('解析失败，请重试')
    }

    pendingAgentForChat.value = info
    uni.hideLoading()
    uni.showToast({ title: '已生成智能体配置，点击"确认生成"创建', icon: 'none', duration: 3000 })
  } catch (e) {
    uni.hideLoading()
    uni.showToast({ title: '生成失败：' + e.message, icon: 'none' })
  }
}

/** 确认生成智能体 */
function confirmCreateAgentFromChat() {
  if (!pendingAgentForChat.value) return
  const info = pendingAgentForChat.value

  const newAgent = {
    _id: 'local_' + Date.now(),
    name: info.name,
    icon: info.icon || '🤖',
    systemPrompt: info.systemPrompt,
    category: 'general',
    tags: [],
    userId: uni.getStorageSync('userId'),
    createdAt: Date.now(),
    updatedAt: Date.now()
  }

  const local = uni.getStorageSync('local_agents') || []
  local.unshift(newAgent)
  uni.setStorageSync('local_agents', local)

  pendingAgentForChat.value = null
  uni.showToast({ title: `智能体「${newAgent.name}」已创建`, icon: 'success' })

  messages.value.push({
    role: 'assistant',
    content: `✅ 智能体「${newAgent.icon} ${newAgent.name}」已创建！\n\n返回首页即可在左侧列表看到并使用。`,
    animate: true
  })
  saveLocalMessages()
  nextTick(() => scrollToBottom())
}

function goBack() {
  saveLocalMessages()
  uni.navigateBack()
}

function scrollToBottom() {
  nextTick(() => {
    scrollTop.value = ++scrollId
  })
}

function onInputFocus() {
  setTimeout(() => scrollToBottom(), 300)
}

function onInputBlur() {
  // 键盘收起
}
</script>

<style scoped>
.chat-page {
  height: 100vh;
  background: #f5f7fa;
  display: flex;
  flex-direction: column;
  position: relative;
}

/* 三栏布局 */
.three-panel {
  flex: 1;
  display: flex;
  min-height: 0;
  overflow: hidden;
}

/* 左侧导航栏 */
.left-panel {
  width: 200rpx;
  background: #ffffff;
  border-right: 2rpx solid #f0f0f0;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
}

.panel-title {
  font-size: 24rpx;
  font-weight: 600;
  color: #999;
  padding: 20rpx 16rpx 12rpx;
  text-transform: uppercase;
  letter-spacing: 2rpx;
}

.left-scroll {
  flex: 1;
  padding: 0 8rpx;
}

.agent-nav-item {
  display: flex;
  align-items: center;
  gap: 10rpx;
  padding: 14rpx 12rpx;
  border-radius: 10rpx;
  margin-bottom: 4rpx;
  cursor: pointer;
}

.agent-nav-item:active {
  background: #f5f7fa;
}

.agent-nav-item.active {
  background: #e8f0fe;
}

.agent-nav-icon {
  font-size: 28rpx;
}

.agent-nav-name {
  font-size: 22rpx;
  color: #333;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.left-footer {
  padding: 12rpx;
  border-top: 2rpx solid #f0f0f0;
}

.left-footer-btn {
  display: flex;
  align-items: center;
  gap: 8rpx;
  padding: 12rpx;
  border-radius: 10rpx;
  cursor: pointer;
}

.left-footer-btn:active {
  background: #f5f7fa;
}

.left-footer-icon {
  font-size: 24rpx;
}

.left-footer-text {
  font-size: 22rpx;
  color: #666;
}

/* 中间对话区 */
.center-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: #fafbfc;
}

/* 右侧操作面板 */
.right-panel {
  width: 200rpx;
  background: #ffffff;
  border-left: 2rpx solid #f0f0f0;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
}

.right-actions {
  flex: 1;
  padding: 8rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.right-action-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  padding: 20rpx 12rpx;
  border-radius: 12rpx;
  background: #f8f9fa;
  border: 2rpx solid #eee;
  cursor: pointer;
  transition: all 0.2s;
}

.right-action-btn:active {
  background: #e8f0fe;
  border-color: #4A90D9;
  transform: translateY(-2rpx);
}

.right-action-btn.confirm {
  background: #f0f9f0;
  border-color: #52c41a;
}

.ra-icon {
  font-size: 36rpx;
  margin-bottom: 6rpx;
}

.ra-label {
  font-size: 22rpx;
  color: #333;
  font-weight: 600;
}

.ra-desc {
  font-size: 18rpx;
  color: #999;
  margin-top: 4rpx;
}

.right-action-btn.confirm .ra-label {
  color: #52c41a;
}

/* 导航栏 */
.nav-bar {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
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

.nav-back {
  width: 60rpx;
  height: 60rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.back-icon {
  font-size: 40rpx;
  color: #333;
}

.nav-info {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
}

.nav-avatar {
  font-size: 36rpx;
}

.nav-title {
  font-size: 32rpx;
  font-weight: 600;
  color: #333;
}

.nav-menu {
  width: 60rpx;
  height: 60rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.menu-icon {
  font-size: 40rpx;
  color: #666;
}

/* 消息列表 */
.message-list {
  flex: 1;
  height: 0;
  min-height: 0;
  padding: 24rpx 30rpx;
  overflow-y: auto;
}

.load-more {
  text-align: center;
  padding: 20rpx;
}

.load-more-text {
  font-size: 24rpx;
  color: #4A90D9;
}

.message-item {
  display: flex;
  margin-bottom: 24rpx;
  max-width: 90%;
}

.user-message {
  justify-content: flex-end;
  margin-left: auto;
}

.ai-message {
  justify-content: flex-start;
}

.message-avatar {
  width: 56rpx;
  height: 56rpx;
  background: #f0f7ff;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
  margin-right: 16rpx;
  flex-shrink: 0;
}

.message-bubble {
  padding: 20rpx 24rpx;
  border-radius: 16rpx;
  max-width: 100%;
}

.user-bubble {
  background: #4A90D9;
  border-bottom-right-radius: 4rpx;
}

.ai-bubble {
  background: #ffffff;
  border: 2rpx solid #e8e8e8;
  border-bottom-left-radius: 4rpx;
}

.message-text {
  font-size: 28rpx;
  line-height: 1.6;
  color: #333;
  display: block;
  white-space: pre-wrap;
  word-break: break-word;
}

.user-bubble .message-text {
  color: #ffffff;
}

/* 思考过程 */
.reasoning-block {
  margin-bottom: 12rpx;
  background: #f8f9fa;
  border-radius: 8rpx;
  overflow: hidden;
}

.reasoning-header {
  display: flex;
  align-items: center;
  padding: 12rpx 16rpx;
  gap: 8rpx;
}

.reasoning-icon {
  font-size: 24rpx;
}

.reasoning-label {
  font-size: 22rpx;
  color: #666;
  flex: 1;
}

.reasoning-toggle {
  font-size: 20rpx;
  color: #4A90D9;
}

.reasoning-content {
  padding: 12rpx 16rpx;
  border-top: 2rpx solid #e8e8e8;
}

.reasoning-text {
  font-size: 22rpx;
  color: #888;
  line-height: 1.5;
}

/* 消息操作按钮 */
.message-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 12rpx;
  padding-top: 12rpx;
  border-top: 2rpx solid #f0f0f0;
}

.action-btn {
  display: flex;
  align-items: center;
  gap: 4rpx;
}

.action-icon {
  font-size: 24rpx;
}

.action-label {
  font-size: 20rpx;
  color: #999;
}

/* 加载动画 */
.loading-bubble {
  min-width: 120rpx;
}

.loading-dot {
  font-size: 48rpx;
  color: #4A90D9;
  animation: blink 1.4s infinite;
  margin-right: 4rpx;
}

.loading-dot:nth-child(2) { animation-delay: 0.2s; }
.loading-dot:nth-child(3) { animation-delay: 0.4s; }

@keyframes blink {
  0%, 20% { opacity: 0; }
  50% { opacity: 1; }
  100% { opacity: 0; }
}

/* 提示条 */
.hint-bar {
  display: flex;
  align-items: flex-start;
  padding: 16rpx;
  background: #fffbe6;
  border-radius: 12rpx;
  margin-bottom: 16rpx;
  gap: 8rpx;
}

.hint-icon { font-size: 24rpx; }
.hint-text { font-size: 22rpx; color: #666; flex: 1; }

/* 输入区域 */
.input-area {
  flex-shrink: 0;
  background: #ffffff;
  border-top: 2rpx solid #f0f0f0;
}

/* @引用面板 */
.reference-panel {
  background: #ffffff;
  border-bottom: 2rpx solid #f0f0f0;
  max-height: 400rpx;
}

.reference-search {
  padding: 16rpx;
  border-bottom: 2rpx solid #f0f0f0;
}

.reference-input {
  background: #f5f7fa;
  border-radius: 8rpx;
  padding: 12rpx 20rpx;
  font-size: 24rpx;
}

.reference-list {
  max-height: 300rpx;
}

.reference-item {
  padding: 16rpx 24rpx;
  border-bottom: 2rpx solid #f0f0f0;
}

.reference-item:active {
  background: #f0f7ff;
}

.ref-title {
  font-size: 24rpx;
  font-weight: 600;
  color: #333;
  display: block;
}

.ref-summary {
  font-size: 20rpx;
  color: #999;
  display: block;
  margin-top: 4rpx;
}

.ref-empty {
  padding: 40rpx;
  text-align: center;
}

.ref-empty-text {
  font-size: 24rpx;
  color: #ccc;
}

.input-wrapper {
  padding: 12rpx 20rpx;
  padding-bottom: calc(12rpx + constant(safe-area-inset-bottom));
  padding-bottom: calc(12rpx + env(safe-area-inset-bottom));
}

.textarea-row {
  display: flex;
  align-items: flex-end;
  gap: 12rpx;
}

.input-textarea {
  flex: 1;
  min-height: 44rpx;
  max-height: 160rpx;
  background: #f5f7fa;
  border-radius: 12rpx;
  padding: 12rpx 16rpx;
  font-size: 28rpx;
  color: #333;
  border: none;
  outline: none;
  box-sizing: border-box;
  line-height: 1.5;
}

.input-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8rpx;
  padding-left: 4rpx;
}

.char-count {
  font-size: 20rpx;
  color: #ccc;
}

.action-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.reference-btn {
  font-size: 36rpx;
  color: #4A90D9;
  padding: 8rpx;
}

.reference-btn:active {
  opacity: 0.7;
}

.send-btn {
  width: 72rpx;
  height: 72rpx;
  min-height: 72rpx;
  background: linear-gradient(135deg, #4A90D9, #357ABD);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  cursor: pointer;
  box-shadow: 0 4rpx 12rpx rgba(74, 144, 217, 0.3);
}

.send-btn:active {
  opacity: 0.8;
  transform: scale(0.95);
}

.send-icon {
  font-size: 32rpx;
  color: #ffffff;
}

.enter-hint {
  font-size: 18rpx;
  color: #ccc;
}

/* 弹窗通用 */
.mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
}

.menu-dialog,
.save-dialog,
.edit-dialog,
.detail-dialog {
  width: 600rpx;
  max-height: 80vh;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 32rpx;
  overflow-y: auto;
}

.menu-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #333;
  display: block;
  margin-bottom: 24rpx;
  text-align: center;
}

.menu-item {
  display: flex;
  align-items: center;
  padding: 20rpx;
  border-radius: 12rpx;
  margin-bottom: 8rpx;
}

.menu-item:active {
  background: #f5f7fa;
}

.menu-item.cancel {
  justify-content: center;
  margin-top: 16rpx;
  color: #999;
}

.menu-item-icon {
  font-size: 32rpx;
  margin-right: 16rpx;
}

.menu-item-text {
  font-size: 28rpx;
  color: #333;
}

.cancel .menu-item-text {
  color: #999;
}

/* 表单 */
.form-group {
  margin-bottom: 20rpx;
}

.form-label {
  font-size: 24rpx;
  color: #666;
  display: block;
  margin-bottom: 8rpx;
}

.form-input {
  background: #f5f7fa;
  border-radius: 8rpx;
  padding: 16rpx 20rpx;
  font-size: 26rpx;
  color: #333;
}

.dialog-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #333;
  display: block;
  margin-bottom: 24rpx;
}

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

.dialog-btn.cancel {
  background: #f5f7fa;
  color: #666;
}

.dialog-btn.confirm {
  background: linear-gradient(135deg, #4A90D9, #357ABD);
  color: #ffffff;
}

.edit-textarea {
  width: 100%;
  min-height: 300rpx;
  background: #f5f7fa;
  border-radius: 12rpx;
  padding: 20rpx;
  font-size: 26rpx;
  color: #333;
  border: none;
  outline: none;
}

/* 详情 */
.detail-item {
  margin-bottom: 16rpx;
}

.detail-label {
  font-size: 24rpx;
  color: #999;
  display: block;
  margin-bottom: 4rpx;
}

.detail-value {
  font-size: 28rpx;
  color: #333;
  display: block;
}

.detail-prompt {
  background: #f5f7fa;
  padding: 16rpx;
  border-radius: 8rpx;
  font-size: 24rpx;
  line-height: 1.5;
}

/* 消息菜单 */
.msg-menu {
  width: 400rpx;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 32rpx;
}
</style>
