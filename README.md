# AI Voice Drawing Tool

AI 语音绘图工具是一个基于浏览器的课程项目。用户通过中文语音指令完成绘图、编辑、删除、撤销、重做、清空和保存，不使用鼠标或键盘直接进行绘图创作。

当前方案为：浏览器录音后上传到本地 Express 后端，后端使用 Qwen3-ASR-Flash 将语音转换为中文文本，再调用千问模型理解用户绘图意图，并直接输出包含坐标、尺寸、颜色和动作的绘图计划 JSON。前端校验绘图计划后更新 `Shape[]`，再由 Canvas/SVG 渲染。

## 功能列表

- 中文语音识别：使用浏览器 `MediaRecorder` 录音，并通过后端代理调用 Qwen3-ASR-Flash
- 千问绘图规划：根据整句用户意图输出 `intentSummary`、`shapes` 和 `actions`
- 多图形绘制：支持一句话生成多个图形，并由千问规划具体坐标
- Canvas 绘图：支持圆形、矩形、三角形、直线、箭头、文字、太阳、房子、树
- 精确坐标：绘图计划使用 `x/y/width/height/radius`，不依赖固定位置关键词
- 编辑动作：支持清空、撤销、重做、删除、保存 PNG、导出 SVG
- 历史记录：一次语音生成的多个图形作为一步历史记录
- SVG 导出：根据结构化图形对象生成可编辑矢量图
- 语音反馈：使用 SpeechSynthesis 播报执行结果
- 展示面板：包含识别状态、最近识别文本、用户意图解析、执行结果、对象列表和帮助面板

## 技术栈

- Vite
- React
- TypeScript
- Canvas 2D API
- MediaRecorder
- SpeechSynthesis
- Express
- 千问 OpenAI 兼容接口
- Vitest
- lucide-react

## 安装方式

```bash
npm install
```

复制环境变量示例并填入千问 API Key：

```bash
copy .env.example .env.local
```

`.env.local` 示例：

```env
QWEN_API_KEY=your_qwen_api_key_here
QWEN_MODEL=qwen3.7-max
QWEN_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
QWEN_ASR_MODEL=qwen3-asr-flash
QWEN_ASR_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
SERVER_PORT=3001
```

## 运行方式

同时启动前端和本地后端：

```bash
npm run dev:all
```

启动后访问：

```text
http://localhost:5173
```

只启动前端：

```bash
npm run dev
```

只启动本地千问接口：

```bash
npm run dev:api
```

运行测试：

```bash
npm run test
```

检查 TypeScript 并构建生产版本：

```bash
npm run build
```

## 可用语音指令示例

- 画一个红色圆形
- 在画布中央画一个蓝色矩形
- 画一条黑色直线
- 添加文字你好
- 画一个房子，旁边画一棵树，右上角画一个太阳
- 画一排三个不同颜色的气球
- 左下角写你好，右边画一个蓝色矩形
- 画一幅有太阳、房子、树和文字你好的小场景
- 删除刚才那个图形
- 撤销上一步
- 恢复上一步
- 清空画布
- 保存图片
- 导出 SVG
- 保存矢量图

## 语音识别与绘图规划

- 语音转文字：浏览器使用 `MediaRecorder` 录音，上传到 `/api/asr/transcribe`，后端按 Qwen-ASR OpenAI 兼容协议调用 `/chat/completions`，模型默认为 `qwen3-asr-flash`。
- 用户意图解析：所有识别文本都发送到 `/api/llm/plan-drawing`，由千问 3.7 Plus 理解整体绘图意图。
- 绘图计划：千问返回 `{"intentSummary":"","shapes":[],"actions":[]}`，其中 `shapes` 包含具体坐标和尺寸。
- 前端校验：前端会过滤不支持的图形类型、颜色和动作，并把坐标限制在画布范围内。
- 绘图执行：有效 `shapes` 进入 `Shape[]`，Canvas 自动重绘；有效 `actions` 执行清空、撤销、导出等操作。

项目当前不保留本地规则解析作为执行链路，`commandParser.ts` 仅作为课程结构兼容文件保留。

## 浏览器兼容性说明

`MediaRecorder` 和麦克风授权在不同浏览器中的支持不一致，建议使用最新版 Chrome 或 Edge。首次使用语音识别时，浏览器会要求用户点击按钮并授权麦克风，这是浏览器安全策略限制；授权后，绘图创作操作通过语音完成。

如果浏览器不支持 `MediaRecorder` 或 `navigator.mediaDevices.getUserMedia`，页面会显示明确提示。SpeechSynthesis 不可用时，系统仍会显示文字反馈。

## 项目目录说明

```text
ai-voice-drawing-tool/
├── public/                         静态资源目录
├── server/                         本地 Express 后端，封装千问绘图规划 API
├── src/
│   ├── components/                 React 展示组件
│   ├── hooks/                      语音识别和历史记录 Hooks
│   ├── core/                       绘图计划校验、绘图引擎、SVG 导出、语音反馈
│   ├── types/                      TypeScript 类型定义
│   ├── utils/                      颜色、位置和 id 工具
│   ├── tests/                      Vitest 测试
│   ├── App.tsx                     应用主逻辑
│   ├── main.tsx                    React 入口
│   └── index.css                   页面样式
├── docs/
│   └── DESIGN.md                   课程设计文档
├── README.md
├── package.json
├── tsconfig.json
├── vite.config.ts
└── index.html
```
