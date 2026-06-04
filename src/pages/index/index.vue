<template>
  <view class="index-page">
    <!-- 顶部导航 -->
    <view class="header" :style="{ paddingTop: statusBarHeight + 'px' }">
      <view class="header-content">
        <view class="header-toggle" @tap="sidebarVisible = !sidebarVisible">
          <text class="toggle-icon">{{ sidebarVisible ? '◀' : '▶' }}</text>
        </view>
        <text class="header-title">{{ currentView === 'chat' ? '对话' : currentView === 'achievements' ? '成果库' : '思想报告' }}</text>
        <view class="header-actions">
          <view class="header-icon-btn" @tap="goToSettings">
            <text class="header-icon-text">⚙️</text>
          </view>
        </view>
      </view>
      <!-- API状态条 -->
      <view class="api-status" :class="apiConfigured ? 'configured' : 'unconfigured'" @tap="goToSettings">
        <text class="api-status-dot">{{ apiConfigured ? '●' : '○' }}</text>
        <text class="api-status-text">{{ apiConfigured ? 'API已配置' : '点击配置API密钥' }}</text>
      </view>
    </view>

    <view class="main-content">
      <!-- ===== 左侧导航栏（可隐藏） ===== -->
      <view class="sidebar" v-show="sidebarVisible">
        <scroll-view class="agent-list" scroll-y enhanced show-scrollbar="false">
          <!-- 对话区入口 -->
          <view class="nav-section-label">对话</view>
          <view class="agent-item" :class="{ active: currentView === 'chat' && activeAgentId === null }" @tap="switchView('chat'); selectAgent(null)">
            <text class="agent-icon">🧠</text>
            <view class="agent-info"><text class="agent-name">总智能体</text><text class="agent-desc">思辨伙伴</text></view>
          </view>
          <view v-for="agent in agents" :key="agent._id" class="agent-item" :class="{ active: currentView === 'chat' && activeAgentId === agent._id }" @tap="switchView('chat'); selectAgent(agent._id)">
            <text class="agent-icon">{{ agent.icon || '🤖' }}</text>
            <view class="agent-info"><text class="agent-name">{{ agent.name }}</text><text class="agent-desc">{{ getAgentDesc(agent) }}</text></view>
          </view>
          <view v-if="loading" class="agent-skeleton">
            <view v-for="i in 2" :key="i" class="skeleton-item">
              <view class="skeleton skeleton-icon" /><view class="skeleton-info"><view class="skeleton skeleton-name" /><view class="skeleton skeleton-desc" /></view>
            </view>
          </view>

          <view class="agent-divider" />

          <!-- 功能入口 -->
          <view class="nav-section-label">功能</view>
          <view class="agent-item" :class="{ active: currentView === 'achievements' }" @tap="switchView('achievements')">
            <text class="agent-icon">📚</text>
            <view class="agent-info"><text class="agent-name">成果库</text><text class="agent-desc">管理你的成果</text></view>
          </view>
          <view class="agent-item" :class="{ active: currentView === 'report' }" @tap="switchView('report')">
            <text class="agent-icon">🧠</text>
            <view class="agent-info"><text class="agent-name">思想报告</text><text class="agent-desc">观点演变分析</text></view>
          </view>

          <view class="agent-divider" />

          <!-- 工具入口 -->
          <view class="nav-section-label">工具</view>
          <view class="agent-item" @tap="showCreateDialog = true">
            <text class="agent-icon">＋</text>
            <view class="agent-info"><text class="agent-name">新建智能体</text><text class="agent-desc">快速创建</text></view>
          </view>
          <view class="agent-item" @tap="goToSettings">
            <text class="agent-icon">⚙️</text>
            <view class="agent-info"><text class="agent-name">设置</text><text class="agent-desc">API Key等</text></view>
          </view>
          <view class="agent-item" @tap="goToImport">
            <text class="agent-icon">📥</text>
            <view class="agent-info"><text class="agent-name">导入对话</text><text class="agent-desc">从其他平台</text></view>
          </view>
        </scroll-view>
      </view>

      <!-- ===== 中间主区域（根据 currentView 切换） ===== -->
      <view class="main-area">

        <!-- ===== 对话视图 ===== -->
        <view v-if="currentView === 'chat'" class="main-inner">
          <view class="chat-header">
            <view class="chat-header-info">
              <text class="chat-header-title">{{ activeAgent ? activeAgent.icon + ' ' + activeAgent.name : '🧠 总智能体' }}</text>
              <text class="chat-header-desc">{{ activeAgent ? (activeAgent.systemPrompt || '').substring(0, 60) + '...' : '我是你的思辨伙伴，输入需求可创建新智能体' }}</text>
            </view>
          </view>
          <scroll-view class="message-list" scroll-y :scroll-top="scrollTop">
            <view class="message-item ai-message" v-if="currentMessages.length === 0">
              <view class="message-avatar">{{ activeAgent ? (activeAgent.icon || '🤖') : '🧠' }}</view>
              <view class="message-bubble">
                <text class="message-text">{{ activeAgent ? '你好！我是「' + activeAgent.name + '」' + (activeAgent.icon || '🤖') + '，有什么可以帮你？' : '你好！我是你的思辨伙伴👋' }}</text>
                <text class="message-text" style="margin-top: 16rpx;">{{ activeAgent ? activeAgent.systemPrompt?.substring(0, 100) : '💡 直接提问 ｜ 🤖 说"创建一个帮我..."创建专项智能体' }}</text>
              </view>
            </view>
            <view v-for="(msg, index) in currentMessages" :key="index" :class="['message-item', msg.role === 'user' ? 'user-message' : 'ai-message', msg.animate ? 'message-enter' : '']">
              <view v-if="msg.role === 'ai'" class="message-avatar">{{ activeAgent ? (activeAgent.icon || '🤖') : '🧠' }}</view>
              <view :class="['message-bubble', msg.role === 'user' ? 'user-bubble' : 'ai-bubble']">
                <text class="message-text">{{ msg.content }}</text>
              </view>
            </view>
            <view v-if="isLoading" class="message-item ai-message">
              <view class="message-avatar">{{ activeAgent ? (activeAgent.icon || '🤖') : '🧠' }}</view>
              <view class="message-bubble loading-bubble">
                <text class="loading-dot">.</text><text class="loading-dot">.</text><text class="loading-dot">.</text>
              </view>
            </view>
            <view v-if="hints" class="hints-container">
              <view v-if="hints.missingHints" class="hint-item"><text class="hint-icon">💡</text><text class="hint-text">{{ hints.missingHints }}</text></view>
              <view v-if="hints.contradictions" class="hint-item warning"><text class="hint-icon">⚠️</text><text class="hint-text">{{ hints.contradictions }}</text></view>
            </view>
          </scroll-view>
          <view class="input-area">
            <view class="input-wrapper">
              <view class="textarea-row">
                <textarea v-model="inputText" id="msg-input" class="input-textarea" :placeholder="placeholderText" placeholder-style="color: #999; font-size: 28rpx;" :maxlength="2000" :auto-height="true" confirm-type="send" @confirm="sendMessage" @focus="onInputFocus" @blur="onInputBlur" />
                <view class="send-btn" @tap="sendMessage"><text class="send-icon">➤</text></view>
              </view>
              <view class="input-footer">
                <text class="char-count">{{ inputText.length }}/2000</text>
                <view class="hint-tags">
                  <text v-for="(hint, i) in quickHints" :key="i" class="hint-tag" @tap="useHint(hint)">{{ hint }}</text>
                </view>
                <text class="enter-hint">Enter 发送</text>
              </view>
            </view>
          </view>
        </view>

        <!-- ===== 成果库视图 ===== -->
        <view v-if="currentView === 'achievements'" class="main-inner">
          <view class="chat-header">
            <text class="chat-header-title">📚 成果库</text>
            <text class="chat-header-desc">管理你的知识和成果</text>
            <view class="achievement-search">
              <input v-model="achievementKeyword" class="ach-search-input" placeholder="搜索成果..." @confirm="searchAchievements" />
              <text class="ach-search-btn" @tap="searchAchievements">🔍</text>
            </view>
          </view>
          <scroll-view class="message-list" scroll-y refresher-enabled :refresher-triggered="achRefreshing" @refresherrefresh="loadAchievements">
            <view v-if="achLoading" class="loading-state"><text>加载中...</text></view>
            <view v-else-if="achievements.length === 0" class="empty-state">
              <text class="empty-icon">📚</text>
              <text class="empty-text">还没有成果</text>
              <text class="empty-hint">在对话中点击"存入成果库"来保存</text>
            </view>
            <view v-for="item in achievements" :key="item._id" class="achievement-card" @tap="showAchievementDetail(item)">
              <text class="ach-title">{{ item.title }}</text>
              <text class="ach-summary">{{ (item.summary || item.content || '').substring(0, 100) }}</text>
              <view class="ach-footer">
                <view class="ach-tags">
                  <text v-for="tag in (item.tags || []).slice(0, 3)" :key="tag" class="ach-tag">{{ tag }}</text>
                </view>
                <text class="ach-time">{{ $formatTime(item.createdAt) }}</text>
              </view>
            </view>
          </scroll-view>
        </view>

        <!-- ===== 思想报告视图 ===== -->
        <view v-if="currentView === 'report'" class="main-inner">
          <view class="chat-header">
            <text class="chat-header-title">🧠 思想演化报告</text>
            <text class="chat-header-desc">你的概念、观点和矛盾分析</text>
          </view>
          <scroll-view class="message-list" scroll-y refresher-enabled :refresher-triggered="rpRefreshing" @refresherrefresh="loadReport">
            <view v-if="rpLoading" class="loading-state"><text>加载中...</text></view>
            <view v-else class="report-content">
              <view class="summary-row">
                <view class="summary-item"><text class="summary-num">{{ reportData.summary?.totalConcepts || 0 }}</text><text>概念</text></view>
                <view class="summary-item"><text class="summary-num">{{ reportData.summary?.recentOpinionsCount || 0 }}</text><text>观点</text></view>
                <view class="summary-item"><text class="summary-num">{{ reportData.summary?.activeContradictions || 0 }}</text><text>矛盾</text></view>
              </view>
              <text class="section-label">关注概念</text>
              <view class="concept-cloud">
                <text v-for="c in (reportData.conceptCloud || []).slice(0, 20)" :key="c.name" :class="['cloud-tag', c.weight >= 3 ? 'weight-high' : 'weight-low']">{{ c.name }}</text>
              </view>
              <text class="section-label">近期矛盾</text>
              <view v-if="(reportData.contradictions || []).length === 0" class="empty-tip">暂无检测到矛盾</view>
              <view v-for="(c, i) in (reportData.contradictions || [])" :key="i" class="contradiction-item">
                <text>⚠️ {{ c.fromConceptId }} → {{ c.toConceptId }} ({{ c.relationType }})</text>
              </view>
            </view>
          </scroll-view>
        </view>

      </view>

      <!-- ===== 右侧操作面板（根据 currentView 切换） ===== -->
      <view class="index-right-panel">
        <text class="panel-title">操作</text>
        <view class="index-right-actions">

          <!-- 对话视图的操作按钮 -->
          <template v-if="currentView === 'chat'">
            <view class="right-action-btn" @tap="summarizeIndexChat">
              <text class="ra-icon">📝</text><text class="ra-label">对话提炼</text><text class="ra-desc">总结要点</text>
            </view>
            <view class="right-action-btn" @tap="clearIndexChat">
              <text class="ra-icon">🗑️</text><text class="ra-label">对话删除</text><text class="ra-desc">清空对话</text>
            </view>
            <view class="right-action-btn" @tap="createAgentFromIndexChat">
              <text class="ra-icon">🤖</text><text class="ra-label">生成智能体</text><text class="ra-desc">提炼创建</text>
            </view>
            <view v-if="showConfirmAgent && pendingAgent" class="right-action-btn confirm" @tap="confirmCreateAgent">
              <text class="ra-icon">✅</text><text class="ra-label">确认生成</text><text class="ra-desc">{{ pendingAgent.name }}</text>
            </view>
            <view class="right-action-btn" @tap="saveCurrentAsAchievement">
              <text class="ra-icon">🏆</text><text class="ra-label">生成成果</text><text class="ra-desc">存为成果</text>
            </view>
          </template>

          <!-- 成果库视图的操作按钮 -->
          <template v-if="currentView === 'achievements'">
            <view class="right-action-btn" @tap="searchAchievements">
              <text class="ra-icon">🔍</text><text class="ra-label">搜索</text><text class="ra-desc">关键词检索</text>
            </view>
            <view class="right-action-btn" @tap="refreshAchievements">
              <text class="ra-icon">🔄</text><text class="ra-label">刷新</text><text class="ra-desc">重新加载</text>
            </view>
          </template>

          <!-- 报告视图的操作按钮 -->
          <template v-if="currentView === 'report'">
            <view class="right-action-btn" @tap="loadReport">
              <text class="ra-icon">🔄</text><text class="ra-label">刷新报告</text><text class="ra-desc">重新分析</text>
            </view>
          </template>

        </view>
      </view>
    </view>

    <!-- 新建智能体弹窗 -->
    <view v-if="showCreateDialog" class="dialog-mask" @tap="showCreateDialog = false">
      <view class="dialog" @tap.stop>
        <text class="dialog-title">快速创建智能体</text>
        <textarea
          v-model="createInput"
          class="dialog-textarea"
          placeholder="描述你想创建的智能体，例如：创建一个帮我分析用户反馈的智能体"
          placeholder-style="color: #999; font-size: 26rpx;"
          :maxlength="500"
          auto-height
        />
        <view class="dialog-buttons">
          <view class="dialog-btn cancel" @tap="showCreateDialog = false">取消</view>
          <view class="dialog-btn confirm" @tap="quickCreateAgent">创建</view>
        </view>
      </view>
    </view>

    <!-- 确认创建智能体弹窗 -->
    <view v-if="showConfirmAgent && pendingAgent" class="dialog-mask" @tap="showConfirmAgent = false">
      <view class="dialog" @tap.stop>
        <text class="dialog-title">{{ pendingAgent.icon || '🤖' }} 确认创建智能体</text>
        <view class="confirm-agent-detail">
          <text class="confirm-agent-name">{{ pendingAgent.name }}</text>
          <text class="confirm-agent-label">要点总结</text>
          <text class="confirm-agent-summary">{{ pendingAgent.summary }}</text>
          <text class="confirm-agent-label">系统指令</text>
          <text class="confirm-agent-prompt">{{ pendingAgent.systemPrompt }}</text>
        </view>
        <view class="dialog-buttons">
          <view class="dialog-btn cancel" @tap="showConfirmAgent = false; pendingAgent = null">取消</view>
          <view class="dialog-btn confirm" @tap="confirmCreateAgent">✅ 确认创建</view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, onMounted, computed, nextTick } from 'vue'

const statusBarHeight = ref(44)
const agents = ref([])
const loading = ref(true)
const inputText = ref('')
const createInput = ref('')
const isLoading = ref(false)
const showCreateDialog = ref(false)
const sidebarVisible = ref(true)
const hints = ref(null)
const scrollTop = ref(0)
let scrollId = 0
const apiConfigured = ref(false)
const showConfirmAgent = ref(false)
const pendingAgent = ref(null)

// 视图切换
const currentView = ref('chat')

function switchView(view) {
  currentView.value = view
}

// 成果库状态
const achievements = ref([])
const achievementKeyword = ref('')
const achLoading = ref(false)
const achRefreshing = ref(false)

// 报告状态
const reportData = ref({ summary: {}, conceptCloud: [], contradictions: [] })
const rpLoading = ref(false)
const rpRefreshing = ref(false)

// 当前选中的智能体ID（null=总智能体）
const activeAgentId = ref(null)

// 当前选中的智能体对象
const activeAgent = computed(() => {
  if (activeAgentId.value === null) return null
  return agents.value.find(a => a._id === activeAgentId.value) || null
})

// 所有智能体的消息存储 {agentId: [messages]}
const allMessages = ref({})

// 当前智能体的消息
const currentMessages = computed(() => {
  const key = activeAgentId.value || 'meta'
  return allMessages.value[key] || []
})

function setMessages(msgs) {
  const key = activeAgentId.value || 'meta'
  allMessages.value[key] = msgs
  // 强制刷新响应式
  allMessages.value = { ...allMessages.value }
  saveMessages()
}

function pushMessage(msg) {
  const key = activeAgentId.value || 'meta'
  if (!allMessages.value[key]) allMessages.value[key] = []
  allMessages.value[key].push(msg)
  allMessages.value = { ...allMessages.value }
  saveMessages()
}

// 持久化所有消息
function saveMessages() {
  uni.setStorageSync('chat_all_messages', JSON.stringify(allMessages.value))
}

function loadMessages() {
  try {
    const saved = uni.getStorageSync('chat_all_messages')
    if (saved) allMessages.value = JSON.parse(saved)
  } catch {}
}

const quickHints = [
  '创建一个帮我写周报的助手',
  '帮我分析项目风险',
  '总结一下今天的思考',
  '创建一个学习规划师'
]

const placeholderText = computed(() => {
  const hints = [
    '输入需求，可创建新智能体或直接对话...',
    '创建一个帮我分析用户反馈的智能体...',
    '帮我总结上周的思考...',
    '与我讨论你的想法...'
  ]
  return hints[Math.floor(Math.random() * hints.length)]
})

onMounted(() => {
  const sysInfo = uni.getSystemInfoSync()
  statusBarHeight.value = sysInfo.statusBarHeight || 44

  checkApiConfig()
  loadMessages()    // 加载所有智能体的历史消息
  loadAgents()

  // #ifdef H5
  setTimeout(() => {
    const el = document.querySelector('textarea')
    if (el) el.addEventListener('keydown', handleKeydown)
  }, 500)
  // #endif
})

// 选择智能体：切换对话
function selectAgent(agentId) {
  // 保存当前对话
  saveMessages()
  // 切换到新智能体
  activeAgentId.value = agentId
  hints.value = null
  scrollTop.value = ++scrollId
}

// #ifdef H5
function handleKeydown(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    sendMessage()
  }
}
// #endif

function checkApiConfig() {
  const apiKey = uni.getStorageSync('deepseek_api_key')
  apiConfigured.value = !!apiKey
}

async function loadAgents() {
  loading.value = true
  try {
    const result = await uniCloud.callFunction({
      name: 'getAgents',
      data: { userId: uni.getStorageSync('userId') }
    })
    if (result.result.code === 0 && result.result.data.length > 0) {
      agents.value = result.result.data
      // 同时缓存到本地
      uni.setStorageSync('local_agents', result.result.data)
    } else {
      throw new Error('no data')
    }
  } catch (e) {
    // CLI 模式：从本地存储加载
    const local = uni.getStorageSync('local_agents')
    agents.value = local || []
    console.log('从本地加载智能体:', agents.value.length)
  } finally {
    loading.value = false
  }
}

// 保存智能体到本地存储（CLI 模式用）
function saveAgentLocally(agent) {
  const local = uni.getStorageSync('local_agents') || []
  local.unshift(agent)
  uni.setStorageSync('local_agents', local)
  agents.value = local
}

function getAgentDesc(agent) {
  if (agent.systemPrompt) {
    return agent.systemPrompt.substring(0, 30) + (agent.systemPrompt.length > 30 ? '...' : '')
  }
  return agent.category || '通用助手'
}

function goToChat(agent) {
  uni.navigateTo({
    url: `/pages/chat/chat?agentId=${agent._id}&agentName=${encodeURIComponent(agent.name)}`
  })
}

function goToAchievements() {
  switchView('achievements')
  loadAchievements()
}

function goToReport() {
  switchView('report')
  loadReport()
}

function goToSettings() {
  uni.navigateTo({ url: '/pages/settings/settings' })
}

function goToImport() {
  uni.navigateTo({ url: '/pages/import/import' })
}

function useHint(hint) {
  inputText.value = hint
}

// 获取当前智能体的系统指令
function getSystemPrompt() {
  if (activeAgent.value) return activeAgent.value.systemPrompt
  return '你是总智能体——一个思辨伙伴。请以友好、专业的语气回复，回复简洁有深度。如果用户想创建专项智能体，引导ta明确需求。'
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || isLoading.value) return

  // 添加用户消息
  pushMessage({ role: 'user', content, animate: true })
  inputText.value = ''
  hints.value = null
  isLoading.value = true

  nextTick(() => { scrollTop.value = ++scrollId })

  const isMeta = activeAgentId.value === null
  const summarizeKeywords = ['归纳', '总结', '概括', '提炼', '整理成', '创建', '生成']
  const historyRefs = ['上面', '对话', '聊天', '这些', '我们讨论', '刚刚']
  const wantsSummarize = isMeta && summarizeKeywords.some(k => content.includes(k)) &&
                         historyRefs.some(k => content.includes(k)) &&
                         currentMessages.value.length >= 2

  try {
    let reply
    try {
      const result = await uniCloud.callFunction({
        name: isMeta ? 'metaAgent' : 'chat',
        data: {
          userId: uni.getStorageSync('userId'),
          content,
          agentId: activeAgentId.value || 'meta',
          conversationId: 'conv_' + (activeAgentId.value || 'meta'),
          messages: [{ role: 'user', content }]
        }
      })
      if (result.result.code !== 0) throw new Error(result.result.message)
      const data = result.result.data
      if (data.type === 'agent_created') {
        pushMessage({ role: 'ai', content: data.message, animate: true })
        loadAgents()
        isLoading.value = false
        nextTick(() => { scrollTop.value = ++scrollId })
        return
      }
      reply = data.content || data
    } catch {
      // CLI 模式直连 DeepSeek API
      const apiKey = uni.getStorageSync('deepseek_api_key')
      if (!apiKey) throw new Error('请先在设置中配置API密钥')
      const baseUrl = uni.getStorageSync('deepseek_base_url') || 'https://api.deepseek.com'
      const model = uni.getStorageSync('deepseek_model') || 'deepseek-chat'

      if (isMeta && wantsSummarize) {
        const conversationText = currentMessages.value
          .filter(m => m.role === 'user' || m.role === 'ai')
          .map(m => `${m.role === 'user' ? '用户' : 'AI'}：${m.content}`).join('\n\n')

        const sres = await fetch(baseUrl + '/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
          body: JSON.stringify({
            model, temperature: 0.3, max_tokens: 1000,
            messages: [
              { role: 'system', content: '分析对话,返回JSON:{"name":"智能体名称(2-6字)","icon":"emoji","systemPrompt":"指令(300字)","summary":"要点(50字)"}。只返回JSON。' },
              { role: 'user', content: conversationText }
            ]
          })
        })
        const sj = await sres.json()
        let info = JSON.parse(sj.choices[0].message.content.replace(/```json|```/g, '').trim())
        pendingAgent.value = info
        showConfirmAgent.value = true
        reply = `📋 已提炼出专项智能体：\n\n**${info.icon} ${info.name}**\n\n要点：${info.summary}\n\n确认创建？`
      } else {
        const msgs = [
          { role: 'system', content: getSystemPrompt() },
          ...currentMessages.value.filter(m => m.role === 'user' || m.role === 'ai')
            .slice(-20).map(m => ({ role: m.role === 'ai' ? 'assistant' : 'user', content: m.content })),
          { role: 'user', content }
        ]

        const res = await fetch(baseUrl + '/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
          body: JSON.stringify({ model, messages: msgs, temperature: 0.7, max_tokens: 2000 })
        })
        if (!res.ok) throw new Error('API请求失败')
        const json = await res.json()
        reply = json.choices?.[0]?.message?.content || '(无回复)'
      }
    }

    pushMessage({ role: 'ai', content: reply, animate: true })
  } catch (e) {
    pushMessage({ role: 'ai', content: '抱歉，出错了：' + e.message, animate: true })
  } finally {
    isLoading.value = false
    nextTick(() => {
      scrollTop.value = ++scrollId
    })
  }
}

async function quickCreateAgent() {
  if (!createInput.value.trim()) return
  inputText.value = createInput.value
  createInput.value = ''
  showCreateDialog.value = false
  await sendMessage()
}

function confirmCreateAgent() {
  if (!pendingAgent.value) return

  const agent = {
    _id: 'local_' + Date.now(),
    name: pendingAgent.value.name,
    icon: pendingAgent.value.icon || '🤖',
    systemPrompt: pendingAgent.value.systemPrompt,
    category: pendingAgent.value.category || 'general',
    tags: [],
    userId: uni.getStorageSync('userId'),
    createdAt: Date.now(),
    updatedAt: Date.now()
  }

  saveAgentLocally(agent)
  showConfirmAgent.value = false
  pendingAgent.value = null

  uni.showToast({ title: `智能体「${agent.name}」已创建`, icon: 'success' })

  // 自动切换到新智能体
  pushMessage({
    role: 'ai',
    content: `✅ 智能体「${agent.icon} ${agent.name}」已创建！\n\n左侧列表已选中，开始对话吧。`,
    animate: true
  })
  nextTick(() => { scrollTop.value = ++scrollId })
}

// ===== 首页右侧操作按钮功能 =====

/** 提炼当前对话 */
async function summarizeIndexChat() {
  if (currentMessages.value.length === 0) {
    uni.showToast({ title: '还没有消息可以提炼', icon: 'none' }); return
  }
  const apiKey = uni.getStorageSync('deepseek_api_key')
  if (!apiKey) { uni.showToast({ title: '请先配置API密钥', icon: 'none' }); return }
  const baseUrl = uni.getStorageSync('deepseek_base_url') || 'https://api.deepseek.com'
  const model = uni.getStorageSync('deepseek_model') || 'deepseek-chat'

  isLoading.value = true
  try {
    const text = currentMessages.value
      .map(m => `${m.role === 'user' ? '用户' : 'AI'}：${m.content.substring(0, 500)}`).join('\n\n')
    const res = await fetch(baseUrl + '/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
      body: JSON.stringify({ model, temperature: 0.3, max_tokens: 500,
        messages: [{ role: 'system', content: '请将以下对话总结为要点列表' }, { role: 'user', content: text }] })
    })
    const json = await res.json()
    pushMessage({ role: 'ai', content: '📝 **对话提炼结果**\n\n' + json.choices[0].message.content, animate: true })
    nextTick(() => { scrollTop.value = ++scrollId })
  } catch (e) { uni.showToast({ title: '提炼失败', icon: 'none' })
  } finally { isLoading.value = false }
}

/** 清空当前对话 */
function clearIndexChat() {
  uni.showModal({
    title: '确认删除',
    content: '清空当前对话？',
    success: (r) => { if (r.confirm) { setMessages([]); uni.showToast({ title: '已清空', icon: 'success' }) } }
  })
}

/** 从当前对话生成智能体 */
async function createAgentFromIndexChat() {
  if (currentMessages.value.length < 2) {
    uni.showToast({ title: '内容太少', icon: 'none' }); return
  }
  const apiKey = uni.getStorageSync('deepseek_api_key')
  if (!apiKey) { uni.showToast({ title: '请先配置API密钥', icon: 'none' }); return }
  const baseUrl = uni.getStorageSync('deepseek_base_url') || 'https://api.deepseek.com'
  const model = uni.getStorageSync('deepseek_model') || 'deepseek-chat'

  uni.showLoading({ title: '分析中...' })
  try {
    const text = currentMessages.value
      .map(m => `${m.role === 'user' ? '用户' : 'AI'}：${m.content.substring(0, 300)}`).join('\n\n')
    const res = await fetch(baseUrl + '/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
      body: JSON.stringify({ model, temperature: 0.3, max_tokens: 1000,
        messages: [{ role: 'system', content: '分析对话,返回JSON:{"name":"智能体名称(2-6字)","icon":"emoji","systemPrompt":"详细系统指令(300字)","summary":"要点(50字)"}。只返回JSON。' }, { role: 'user', content: text }] })
    })
    const json = await res.json()
    let info = JSON.parse(json.choices[0].message.content.replace(/```json|```/g, '').trim())
    pendingAgent.value = info
    showConfirmAgent.value = true
    uni.hideLoading()
    pushMessage({ role: 'ai', content: `📋 已提炼出专项智能体：\n\n**${info.icon} ${info.name}**\n\n要点：${info.summary}\n\n点击右侧「✅ 确认生成」创建。`, animate: true })
    nextTick(() => { scrollTop.value = ++scrollId })
  } catch (e) { uni.hideLoading(); uni.showToast({ title: '生成失败', icon: 'none' }) }
}

// ===== 成果库功能 =====
async function loadAchievements() {
  achLoading.value = true
  try {
    const result = await uniCloud.callFunction({ name: 'getAchievements', data: { userId: uni.getStorageSync('userId') } })
    if (result.result.code === 0) achievements.value = result.result.data.achievements
    else throw new Error()
  } catch { achievements.value = [] }
  finally { achLoading.value = false; achRefreshing.value = false }
}

function refreshAchievements() { achRefreshing.value = true; loadAchievements() }

async function searchAchievements() {
  if (!achievementKeyword.value.trim()) { loadAchievements(); return }
  achLoading.value = true
  try {
    const result = await uniCloud.callFunction({ name: 'searchAchievements', data: { userId: uni.getStorageSync('userId'), keyword: achievementKeyword.value } })
    if (result.result.code === 0) achievements.value = result.result.data.achievements
    else throw new Error()
  } catch { uni.showToast({ title: '搜索失败', icon: 'none' }) }
  finally { achLoading.value = false }
}

function showAchievementDetail(item) {
  uni.showModal({ title: item.title, content: (item.content || '').substring(0, 500), showCancel: false })
}

// ===== 思想报告功能 =====
async function loadReport() {
  rpLoading.value = true
  try {
    const result = await uniCloud.callFunction({ name: 'getThinkingReport', data: { userId: uni.getStorageSync('userId') } })
    if (result.result.code === 0) reportData.value = result.result.data
  } catch {}
  finally { rpLoading.value = false; rpRefreshing.value = false }
}

// ===== 生成成果：将当前对话的最新AI回复存入成果库 =====
async function saveCurrentAsAchievement() {
  const msgs = currentMessages.value
  const lastAi = [...msgs].reverse().find(m => m.role === 'ai')
  if (!lastAi) { uni.showToast({ title: '没有AI回复可保存', icon: 'none' }); return }

  uni.showModal({
    title: '存入成果库',
    content: '将最新AI回复保存为成果？',
    success: async (r) => {
      if (!r.confirm) return
      try {
        await uniCloud.callFunction({
          name: 'saveAchievement',
          data: {
            userId: uni.getStorageSync('userId'),
            title: (activeAgent.value?.name || '总智能体') + ' - 对话成果',
            content: lastAi.content,
            summary: lastAi.content.substring(0, 200),
            agentId: activeAgentId.value || '',
            tags: [activeAgent.value?.name || '总智能体'],
            category: 'general'
          }
        })
        uni.showToast({ title: '已存入成果库', icon: 'success' })
      } catch (e) {
        // CLI模式存本地
        const local = uni.getStorageSync('local_achievements') || []
        local.unshift({
          _id: 'ach_' + Date.now(),
          title: (activeAgent.value?.name || '总智能体') + ' - 对话成果',
          content: lastAi.content,
          summary: lastAi.content.substring(0, 200),
          tags: [activeAgent.value?.name || '总智能体'],
          createdAt: Date.now()
        })
        uni.setStorageSync('local_achievements', local)
        uni.showToast({ title: '已本地保存', icon: 'success' })
      }
    }
  })
}

function onInputFocus() {
  setTimeout(() => { scrollTop.value = ++scrollId }, 300)
}
function onInputBlur() {}
</script>

<style scoped>
.index-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f5f7fa;
}

/* 顶部导航 */
.header {
  background: linear-gradient(135deg, #4A90D9, #357ABD);
  padding: 20rpx 30rpx;
  padding-bottom: 30rpx;
}

.header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-toggle {
  width: 48rpx;
  height: 48rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255,255,255,0.15);
  border-radius: 50%;
  margin-right: 12rpx;
  cursor: pointer;
  flex-shrink: 0;
}

.header-toggle:active {
  background: rgba(255,255,255,0.3);
}

.toggle-icon {
  font-size: 24rpx;
  color: #fff;
}

.header-title {
  font-size: 40rpx;
  font-weight: 700;
  color: #ffffff;
  flex: 1;
}

/* API状态条 */
.api-status {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 6rpx 0;
  margin-top: 12rpx;
  border-radius: 20rpx;
  gap: 8rpx;
}

.api-status.configured {
  background: rgba(255, 255, 255, 0.1);
}

.api-status.unconfigured {
  background: rgba(255, 200, 50, 0.25);
  animation: pulse-warning 2s infinite;
}

@keyframes pulse-warning {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.7; }
}

.api-status-dot {
  font-size: 16rpx;
}

.api-status.configured .api-status-dot {
  color: #52c41a;
}

.api-status.unconfigured .api-status-dot {
  color: #ffd700;
}

.api-status-text {
  font-size: 20rpx;
  color: rgba(255, 255, 255, 0.85);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.header-icon-btn {
  width: 60rpx;
  height: 60rpx;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.header-icon-btn:active {
  background: rgba(255, 255, 255, 0.35);
}

.header-icon-text {
  font-size: 28rpx;
}

.header-avatar {
  width: 72rpx;
  height: 72rpx;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.avatar-text {
  font-size: 36rpx;
}

/* 主内容区 */
.main-content {
  flex: 1;
  display: flex;
  overflow: hidden;
}

/* 侧边栏 */
.sidebar {
  width: 280rpx;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  border-right: 2rpx solid #f0f0f0;
  flex-shrink: 0;
}

.agent-list {
  flex: 1;
  padding: 16rpx;
}

.nav-section-label {
  font-size: 20rpx;
  font-weight: 600;
  color: #bbb;
  text-transform: uppercase;
  letter-spacing: 2rpx;
  padding: 16rpx 16rpx 8rpx;
}

.agent-item {
  display: flex;
  align-items: center;
  padding: 16rpx 14rpx;
  border-radius: 10rpx;
  margin-bottom: 4rpx;
  transition: background 0.2s;
}

.agent-item:active {
  background: #f0f7ff;
}

.agent-item.active {
  background: #e8f0fe;
  border-left: 6rpx solid #4A90D9;
}

.agent-item.active .agent-name {
  color: #4A90D9;
  font-weight: 700;
}

.agent-divider {
  height: 2rpx;
  background: #f0f0f0;
  margin: 8rpx 16rpx;
}

/* 成果库卡片 */
.achievement-search {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-top: 12rpx;
}

.ach-search-input {
  flex: 1;
  height: 56rpx;
  background: #f5f7fa;
  border-radius: 8rpx;
  padding: 0 16rpx;
  font-size: 24rpx;
  border: none;
  outline: none;
}

.ach-search-btn { font-size: 28rpx; padding: 8rpx; }

.achievement-card {
  background: #ffffff;
  border-radius: 12rpx;
  padding: 24rpx;
  margin-bottom: 16rpx;
  box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.04);
}

.ach-title {
  font-size: 28rpx;
  font-weight: 600;
  color: #333;
  display: block;
  margin-bottom: 8rpx;
}

.ach-summary {
  font-size: 24rpx;
  color: #666;
  line-height: 1.5;
  display: block;
  margin-bottom: 12rpx;
}

.ach-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.ach-tags { display: flex; gap: 6rpx; flex-wrap: wrap; }
.ach-tag { font-size: 18rpx; color: #4A90D9; background: #f0f7ff; padding: 2rpx 10rpx; border-radius: 6rpx; }
.ach-time { font-size: 18rpx; color: #ccc; }

/* 报告样式 */
.summary-row {
  display: flex;
  gap: 12rpx;
  margin-bottom: 24rpx;
}

.summary-item {
  flex: 1;
  background: #ffffff;
  border-radius: 12rpx;
  padding: 20rpx;
  text-align: center;
  font-size: 22rpx;
  color: #999;
}

.summary-num {
  font-size: 40rpx;
  font-weight: 700;
  color: #4A90D9;
  display: block;
}

.section-label {
  font-size: 26rpx;
  font-weight: 600;
  color: #333;
  display: block;
  margin: 16rpx 0 12rpx;
}

.concept-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 8rpx;
  background: #ffffff;
  border-radius: 12rpx;
  padding: 20rpx;
}

.cloud-tag { padding: 6rpx 16rpx; border-radius: 16rpx; }
.weight-high { font-size: 28rpx; color: #4A90D9; background: #e8f0fe; font-weight: 600; }
.weight-low { font-size: 22rpx; color: #666; background: #f5f7fa; }

.contradiction-item {
  background: #fffbe6;
  border-radius: 8rpx;
  padding: 16rpx;
  margin-bottom: 8rpx;
  font-size: 24rpx;
  color: #666;
}

.loading-state, .empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80rpx 0;
  font-size: 28rpx;
  color: #999;
}

.empty-icon { font-size: 64rpx; margin-bottom: 16rpx; }
.empty-hint { font-size: 22rpx; color: #ccc; margin-top: 8rpx; }
.empty-tip { font-size: 24rpx; color: #ccc; text-align: center; padding: 32rpx; }

.agent-icon {
  font-size: 36rpx;
  margin-right: 12rpx;
  flex-shrink: 0;
}

.agent-info {
  flex: 1;
  min-width: 0;
}

.agent-name {
  font-size: 26rpx;
  font-weight: 600;
  color: #333;
  display: block;
}

.agent-desc {
  font-size: 20rpx;
  color: #999;
  display: block;
  margin-top: 4rpx;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 骨架屏 */
.agent-skeleton {
  padding: 16rpx;
}

.skeleton-item {
  display: flex;
  align-items: center;
  margin-bottom: 24rpx;
}

.skeleton-icon {
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  margin-right: 12rpx;
}

.skeleton-info {
  flex: 1;
}

.skeleton-name {
  height: 24rpx;
  width: 60%;
  margin-bottom: 8rpx;
}

.skeleton-desc {
  height: 18rpx;
  width: 80%;
}

/* 空状态 */
.empty-agents {
  padding: 40rpx 16rpx;
  text-align: center;
}

.empty-text {
  font-size: 24rpx;
  color: #999;
}

.empty-hint {
  font-size: 20rpx;
  color: #ccc;
  margin-top: 8rpx;
}

/* 主区域 */
.main-area {
  flex: 1;
  display: flex;
  background: #fafbfc;
  min-height: 0;
  overflow: hidden;
}

.main-inner {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

/* 首页右侧操作面板 */
.index-right-panel {
  width: 200rpx;
  background: #ffffff;
  border-left: 2rpx solid #f0f0f0;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
}

.index-right-actions {
  flex: 1;
  padding: 8rpx;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

/* 右侧操作按钮（与chat.vue共享样式） */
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

.ra-icon { font-size: 36rpx; margin-bottom: 6rpx; }
.ra-label { font-size: 22rpx; color: #333; font-weight: 600; }
.ra-desc { font-size: 18rpx; color: #999; margin-top: 4rpx; }
.right-action-btn.confirm .ra-label { color: #52c41a; }
.right-action-btn.confirm .ra-desc { color: #52c41a; }

/* 聊天头部 */
.chat-header {
  padding: 24rpx 30rpx;
  background: #ffffff;
  border-bottom: 2rpx solid #f0f0f0;
}

.chat-header-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #333;
}

.chat-header-desc {
  font-size: 24rpx;
  color: #999;
  margin-top: 8rpx;
  display: block;
}

/* 消息列表 */
.message-list {
  flex: 1;
  height: 0;
  min-height: 0;
  padding: 24rpx 30rpx;
  overflow-y: auto;
}

.message-item {
  display: flex;
  margin-bottom: 24rpx;
  max-width: 85%;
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

/* 加载动画 */
.loading-bubble {
  background: #ffffff;
  border: 2rpx solid #e8e8e8;
  min-width: 120rpx;
}

.loading-dot {
  font-size: 48rpx;
  color: #4A90D9;
  animation: blink 1.4s infinite;
  margin-right: 4rpx;
}

.loading-dot:nth-child(2) {
  animation-delay: 0.2s;
}

.loading-dot:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes blink {
  0%, 20% { opacity: 0; }
  50% { opacity: 1; }
  100% { opacity: 0; }
}

/* 提示区域 */
.hints-container {
  padding: 16rpx;
  background: #fffbe6;
  border-radius: 12rpx;
  margin-bottom: 16rpx;
}

.hint-item {
  display: flex;
  align-items: flex-start;
  margin-bottom: 8rpx;
}

.hint-item.warning {
  color: #faad14;
}

.hint-icon {
  margin-right: 8rpx;
  font-size: 24rpx;
}

.hint-text {
  font-size: 22rpx;
  color: #666;
  flex: 1;
}

/* 输入区域 */
.input-area {
  padding: 12rpx 20rpx;
  padding-bottom: calc(12rpx + constant(safe-area-inset-bottom));
  padding-bottom: calc(12rpx + env(safe-area-inset-bottom));
  background: #ffffff;
  border-top: 2rpx solid #f0f0f0;
}

.input-wrapper {
  background: #f5f7fa;
  border-radius: 16rpx;
  padding: 12rpx 16rpx;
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
  font-size: 28rpx;
  color: #333;
  background: transparent;
  border: none;
  outline: none;
  line-height: 1.5;
  padding: 4rpx 0;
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

.input-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 8rpx;
  padding-left: 4rpx;
}

.char-count {
  font-size: 20rpx;
  color: #ccc;
  flex-shrink: 0;
}

.hint-tags {
  flex: 1;
  display: flex;
  overflow-x: auto;
  margin: 0 8rpx;
  gap: 6rpx;
  scrollbar-width: none;
}

.hint-tag {
  font-size: 20rpx;
  color: #4A90D9;
  background: #e8f0fe;
  padding: 4rpx 12rpx;
  border-radius: 20rpx;
  white-space: nowrap;
  cursor: pointer;
  flex-shrink: 0;
}

.hint-tag:active {
  background: #d6e8ff;
}

.enter-hint {
  font-size: 18rpx;
  color: #ccc;
  flex-shrink: 0;
}

/* 弹窗 */
.dialog-mask {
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

.dialog {
  width: 600rpx;
  background: #ffffff;
  border-radius: 24rpx;
  padding: 40rpx;
}

.dialog-title {
  font-size: 32rpx;
  font-weight: 700;
  color: #333;
  margin-bottom: 24rpx;
  display: block;
}

.confirm-agent-detail {
  background: #f8f9fa;
  border-radius: 12rpx;
  padding: 20rpx;
  margin-bottom: 16rpx;
}

.confirm-agent-name {
  font-size: 32rpx;
  font-weight: 700;
  color: #333;
  display: block;
  margin-bottom: 16rpx;
}

.confirm-agent-label {
  font-size: 22rpx;
  color: #999;
  display: block;
  margin-top: 12rpx;
  margin-bottom: 6rpx;
}

.confirm-agent-summary,
.confirm-agent-prompt {
  font-size: 26rpx;
  color: #555;
  line-height: 1.6;
  display: block;
  background: #ffffff;
  padding: 12rpx;
  border-radius: 8rpx;
  white-space: pre-wrap;
}

.dialog-textarea {
  width: 100%;
  min-height: 160rpx;
  background: #f5f7fa;
  border-radius: 12rpx;
  padding: 20rpx;
  font-size: 26rpx;
  color: #333;
  border: none;
  outline: none;
}

.dialog-buttons {
  display: flex;
  justify-content: flex-end;
  margin-top: 24rpx;
  gap: 16rpx;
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
</style>
