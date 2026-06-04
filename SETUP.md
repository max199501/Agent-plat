# AI Agent平台 - 部署说明

## 项目概述
个人知识管理型多AI Agent平台，基于 uni-app + uniCloud + MongoDB 构建。

## 环境要求
- HBuilderX 3.8.12+
- 阿里云 uniCloud 账号
- DeepSeek API Key

## 部署步骤

### 1. HBuilderX 打开项目
1. 启动 HBuilderX
2. 点击菜单 `文件` -> `打开目录`
3. 选择项目根目录 `d:\LJcode\Agent-plat`
4. 等待项目加载完成

### 2. uniCloud 初始化
1. 在 HBuilderX 中，点击左侧 `uniCloud` 工具栏
2. 点击 `初始化云服务空间`
3. 选择或创建阿里云服务空间
4. 等待初始化完成（约1-2分钟）

### 3. 上传云函数
1. 右键 `uniCloud-aliyun/cloudfunctions` 目录
2. 选择 `上传所有云函数`
3. 确认上传列表包含所有云函数：
   - getAgents、createAgent、metaAgent
   - getMessages、createConversation、chat、saveAchievement、updateAgent
   - getAchievements、searchAchievements、getAchievementDetail
   - updateAchievement、deleteAchievement、exportAchievements、getTagsAggregation
   - analyzeConversation、checkMissingDimensions、checkContradictions
   - getThinkingReport、getMissingHints
   - searchAchievementsForReference
   - parseImportedConversation、saveImportedConversation
   - summarizeMessages、getUsageReport
4. 点击 `上传`

### 4. 初始化数据库
1. 右键 `uniCloud-aliyun/database/db_init.json`
2. 选择 `初始化数据库`
3. 确认数据库集合创建成功：
   - agents、conversations、messages、achievements
   - userProfile、concepts、opinions、relations、usageStats

### 5. 配置环境变量
在 uniCloud 控制台（Web端）配置以下环境变量：

1. 打开 uniCloud 控制台：`https://unicloud.dcloud.net.cn/`
2. 进入你的服务空间
3. 选择 `云函数` -> `环境变量`
4. 添加以下变量：

| 变量名 | 值 | 说明 |
|--------|-----|------|
| DEEPSEEK_API_KEY | sk-your-key-here | DeepSeek API密钥 |
| DEEPSEEK_BASE_URL | https://api.deepseek.com | API基础地址 |
| DEEPSEEK_MODEL | deepseek-chat | 使用的模型名称 |

5. 保存配置
6. 重新上传所有云函数使环境变量生效

### 6. 运行项目

#### 运行到浏览器（H5）
1. 点击 HBuilderX 工具栏的 `运行` 按钮
2. 选择 `运行到浏览器` -> `Chrome`
3. 等待编译完成，浏览器自动打开

#### 运行到真机调试
1. 手机连接电脑，开启USB调试
2. 点击 `运行` -> `运行到手机或模拟器`
3. 选择已连接的设备

#### 打包为Android App
1. 点击 `发行` -> `原生App-云打包`
2. 配置Android证书（可使用云端证书）
3. 点击 `打包`

#### 打包为微信小程序
1. 在 `manifest.json` 中配置微信小程序的 `appid`
2. 点击 `发行` -> `小程序-微信`
3. 用微信开发者工具打开生成的目录

#### PWA部署
1. 构建H5版本：`npm run build:h5`
2. 将 `dist/build/h5` 目录部署到静态服务器
3. 确保 `service-worker.js` 在根目录
4. 访问部署后的URL，Chrome会提示安装PWA

## 项目结构

```
Agent-plat/
├── pages/                    # 页面文件
│   ├── index/index.vue      # 首页/总对话框
│   ├── chat/chat.vue        # 对话页面
│   ├── achievements/        # 成果库列表
│   ├── achievement/detail.vue # 成果详情
│   ├── report/thinking-report.vue # 思想报告
│   └── import/import.vue    # 数据导入
├── uniCloud-aliyun/
│   ├── cloudfunctions/      # 云函数（27个）
│   └── database/
│       └── db_init.json     # 数据库初始化
├── App.vue                  # 应用入口
├── main.js                  # JS入口
├── manifest.json            # 应用配置
├── pages.json               # 页面路由
├── uni.scss                 # 全局样式变量
└── service-worker.js        # PWA离线缓存
```

## 常见问题

### Q: 云函数上传失败
A: 检查网络连接，确认已登录 uniCloud 账号，尝试重新上传。

### Q: 数据库初始化失败
A: 在 uniCloud 控制台手动创建集合，然后导入 `db_init.json` 中的索引配置。

### Q: AI返回"服务不可用"
A: 检查环境变量 `DEEPSEEK_API_KEY` 是否正确配置，确认API余额充足。

### Q: 页面白屏
A: 检查控制台错误，确认依赖已安装。运行 `npm install` 安装依赖。
