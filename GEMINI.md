# 项目名称：Speak20（每天 20 分钟 AI 英语口语私教网页版）

## 1. 产品目标与核心陪练方法论
为小圈子朋友打造一个手机优先（Mobile-First）的英语口语练习网页，无需注册登录，无需后端数据库。
必须严格执行以下 3 条核心陪练逻辑：
1. **防抢话与对话节奏**：
   - AI 每次回复严格限制在 2-3 句英文短句，每轮只问 1 个问题。
   - 绝对不在用户停顿想词时抢话或中途打断纠错。
   - 仅当用户主动点击「卡壳求救」按钮时，给出 1 个英文关键词提示，不替用户说完。
2. **20 分钟黄金三段状态机（前端倒计时自动接管）**：
   - **阶段一（00:00 - 03:00 | 破冰热身 Warmup）**：随便聊今天发生的一件小事，鼓励开口。
   - **阶段二（03:00 - 15:00 | 真实场景实战 Roleplay）**：从内置的 15 个日常高频场景中抽签或自选进行实战对话。
   - **阶段三（15:00 - 20:00 | 停顿诊断与突击抽查 Diagnose）**：AI 扫描用户卡顿和反复用简单词的地方，反推出 3 个地道词块（格式：你刚才说的 vs 母语地道说法 + 1 句中文点拨），当场换 2 个新生活场景考用户运用；并在交互 2 轮后，由前端状态机自动注入一次「突击抽查（Spot-Check）」。
   - **阶段四（结束复盘 Wrap Up）**：生成结构化的「口袋错题卡」，自动存入浏览器本地供明天使用。
3. **跨天记忆闭环**：
   - 第二天打开首页时，自动读取昨天保存的 3 个新话题开头展示成卡片；用户点开聊天时，后台静默把昨天学过的 3 个词块注入 System Prompt，让 AI 找机会抽查。

## 2. 技术栈与防踩坑红线（严禁违反）
- **核心框架**：Next.js（App Router + TypeScript）、Tailwind CSS、`lucide-react` 图标库、`html-to-image`（用于把复盘卡导出成 PNG 图片）。
- **云端账户与用量控费（Supabase 独立表前缀 `speak20_*`）**：共用现有 Supabase 项目，所有表严格以 `speak20_` 开头（与原项目零冲突），由后端 API 代理读写（国内免翻墙）。支持「用户名 + 密码 + 朋友邀请码」注册登录、每人每日默认 10 轮对话上限（管理员 `niaoyufei` 不受限且可在 `/admin` 查看独立用户数、每人每日/累计用量并随时调整限额或停用账号），同时兼容本地 `localStorage` 缓存与首次登录同步。
- **国内网络免翻墙兼容**：
  - **严禁使用浏览器自带的 `SpeechRecognition` / `webkitSpeechRecognition`**（底层连谷歌，国内直接报错）。
  - **语音转文字（STT）**：前端使用 `MediaRecorder` 录音（必须同时兼容安卓 Chrome 的 `audio/webm` 和苹果 Safari 的 `audio/mp4`）-> 发送到后端 `/api/stt` -> 转发给 OpenAI 兼容格式的国内语音识别接口（环境变量：`STT_BASE_URL`、`STT_API_KEY`、`STT_MODEL`）。
  - **对话大脑（LLM）**：前端发送聊天记录与当前阶段状态到 `/api/chat` -> 转发给 DeepSeek API（环境变量：`LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL`）。
  - **AI 语音朗读（TTS）**：调用 `/api/tts`，后端使用 `msedge-tts` 返回 `audio/mpeg` 音频流（默认英文女声 `en-US-JennyNeural`）；如果接口超时或失败，前端自动降级使用系统自带的 `window.speechSynthesis` 朗读。
- **内置演示模式（Mock Mode）**：支持环境变量 `NEXT_PUBLIC_MOCK_MODE=true`，开启后不填真实 API Key 也能跑通完整界面、计时器切换、模拟对话和复盘卡导出，方便调试。
- **暗号门禁与微信防踩坑提示**：
  - 首次打开需输入「朋友暗号」（由环境变量 `APP_ACCESS_CODE` 控制），经 `/api/auth` 验证通过后缓存在本地。
  - 检测到用户在微信内置浏览器（`MicroMessenger`）打开时，顶部弹出醒目提示条，引导「点击右上角 -> 在默认浏览器（Safari/Chrome）打开」，避免微信拦截麦克风和语音播放。

## 3. 交互与界面规范
- **手动控制说话，彻底杜绝抢话**：不做自动静音截断。屏幕底部放一个大按钮（按住说话，或点一下开始、再点一下发送），用户想词停顿半分钟也不会被打断。
- **辅助按钮**：
  - 「卡壳求救（1 词提示）」：只向 AI 要 1 个英文关键词，不推进下一轮对话。
  - 「提前诊断 / 立即复盘」：允许用户随时手动跳转阶段，方便提前结束或测试。
- **打卡图导出**：复盘弹窗提供「保存打卡图（PNG）」按钮，把今日日期、练习时长和 3 句地道改写排版成极简卡片导出到相册。

### 内置 15 个日常高频实战场景池（中英双语）
阶段二（Roleplay）支持“随机抽签”或“自选场景”，内置以下 15 个覆盖生活、出行、职场与社交的高频场景：
1. **咖啡店/餐厅点餐**（Ordering at a Café / Restaurant）：自定义口味、忌口与结账。
2. **酒店入住与换房**（Hotel Check-in & Room Change）：沟通房间问题并礼貌要求更换。
3. **职场会议汇报**（Work Standup / Meeting Update）：简明同步进度、卡点与下一步计划。
4. **机场值机与登机沟通**（Airport Check-in & Boarding）：选座、托运行李与延误改签。
5. **超市/商场购物与退换货**（Shopping & Returning an Item）：询问尺码、折扣及退换理由。
6. **打车与问路指路**（Taking a Ride & Asking for Directions）：确认路线、下车点与交通方式。
7. **周末计划与约饭**（Making Weekend Plans）：邀请朋友、协商时间地点。
8. **新朋友破冰闲聊**（Small Talk with a New Friend）：聊兴趣爱好、近况与城市生活。
9. **看病与药店买药**（Doctor Visit & Pharmacy）：描述常见症状并询问用药方式。
10. **健身房/兴趣班咨询**（Gym & Hobby Class Inquiry）：了解课程安排、费用与体验课。
11. **电影/剧集/播客讨论**（Talking About a Movie or Show）：分享观后感与推荐理由。
12. **职场请假与改期**（Requesting Time Off & Rescheduling）：礼貌说明原因并交接安排。
13. **客服投诉与售后沟通**（Customer Service & Troubleshooting）：反馈订单或账单问题并寻求解决。
14. **租房看房与生活维修**（Renting & Home Maintenance）：沟通房屋设施、报修与房租细节。
15. **聚会分享最近的新鲜事**（Catching Up at a Party）：自然讲述近期趣事或旅行见闻。

## 4. 数据格式约定（前后端统一标准）

### A. 结束复盘（Wrap Up）时，AI 必须返回纯 JSON 格式：
```json
{
  "rewrites": [
    {
      "userSaid": "用户刚才说的不自然原句",
      "nativeWay": "母语者地道说法",
      "tipZh": "1句极简中文点拨"
    }
  ],
  "chunks": [
    {
      "phrase": "可复用的高频地道词组",
      "meaningZh": "中文意思",
      "example": "地道短例句"
    }
  ],
  "tomorrowStarters": [
    {
      "topicTitleZh": "明天的新话题中文标题",
      "openingQuestionEn": "能顺手用上今天词块的英文开场问题"
    }
  ]
}
```

### B. 浏览器本地存储（`localStorage`）固定键名：
- `speak20_auth`：存放暗号验证状态 `{ verified: boolean, code: string }`
- `speak20_library`：存放《专属表达库》词块数组（每条附带存入时间 `createdAt` 和练熟次数 `masteredCount`）
- `speak20_last_wrapup`：存放最近一次的复盘 JSON（用于第二天首页渲染 3 个新话题卡片）

## 5. 代码质量与验收要求
- **错误处理与超时保护**：所有后端 API 路由必须做好错误捕获和超时保护（如接口超时或网络异常，防止页面一直转圈卡死，并向前端返回清晰的中文错误提示与重试引导）。
- **移动端视口验收**：每次修改 UI 后，必须按标准手机屏幕尺寸（`390×844`）进行布局检查，确保无按钮遮挡、无排版错位、无横向滚动条。