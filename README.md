# Crescent：互动科普书制作工具

> 项目状态：**仅供本机使用的早期原型**，不是完整 MVP 或生产服务。已接入阿里百炼文本和文生图接口；真实账号、模型权限和计费尚需用户自行验证。没有持久数据库、异步任务或创建者身份。

## 1. 总体介绍

- **目标**：把文章或文档转换为可分享的网页互动书；首版聚焦科普，其他题材以后扩展。
- **适用场景**：创作者将有权使用的科普材料制作成可阅读、可互动的短体验。
- **目标输入**：粘贴文本，或上传可提取文字的 PDF、DOCX、EPUB；扫描版 PDF 不做 OCR。
- **当前原型输入**：粘贴文本或 PDF；DOCX/EPUB 尚未接入。
- **当前原型输出**：单章像素知识冒险，包含固定探索地图、可移动角色、来源线索、事件重组机关、终点谜题、可选概念配对、AI 插图和基于章节的提问；内容和图片暂存在服务进程内存中。
- **目标能力**：文档提取、范围确认、异步模型生成、内容校验、可访问的阅读器和分享。
- **事实边界**：来源片段便于核对，不等于事实正确性保证；模型内容应提示读者核实。

## 2. 目录与模块说明

当前实际内容：

```text
.
├─ README.md
├─ AGENTS.md
├─ apps/
│  ├─ web/                 Next.js 原型（输入页、API、阅读器、校验、PDF 提取）
│  └─ game/                Godot 4.8 2D 像素地图源码、无界面测试与 Web 导出脚本
├─ docs/
│  ├─ architecture.md
│  ├─ content-contract.md
│  ├─ api-and-data.md
│  └─ project-plan.md
├─ sources/
│  └─ galaxy/              独立 Godot 游戏、来源清单与制作脚本；原始 PDF 仅本地
└─ .github/skills/
   ├─ project-bootstrap/SKILL.md
   ├─ testing-and-quality/SKILL.md
   ├─ contracts-and-api/SKILL.md
   ├─ security-and-privacy/SKILL.md
   ├─ document-ingestion/SKILL.md
   ├─ generation-pipeline/SKILL.md
   ├─ model-provider-integration/SKILL.md
   └─ interactive-reader/SKILL.md
```

通用 Skills 已创建首批，剩余项按[项目计划](docs/project-plan.md#2-skills-建设计划)分阶段补齐。

| 路径 | 作用与输入/输出 | 注意事项 |
| --- | --- | --- |
| [apps/web/src/app/](apps/web/src/app/) | 输入页、API 路由和公开阅读页 | 当前为单进程原型；API 不是生产级任务系统 |
| [apps/game/](apps/game/) 与 [apps/web/src/app/read/[shareId]/exploration-map.tsx](apps/web/src/app/read/[shareId]/exploration-map.tsx) | Godot 2D 像素地图、角色移动、关卡入口及 React 错误提示 | 只接收已校验的场景类型、状态与位置；不执行模型生成的代码；启动失败或超时直接报错 |
| [apps/web/src/lib/](apps/web/src/lib/) | Book v1/v2 schema、PDF/文本提取、百炼模型适配与临时存储 | 无数据库；生成和问答调用外部模型 |
| [docs/architecture.md](docs/architecture.md) | 描述目标组件、数据流和本地原型差异 | 队列、PostgreSQL 和部署方案尚未实现 |
| [docs/content-contract.md](docs/content-contract.md) | 定义内容、来源、互动场景和校验规则 | 运行时 schema 位于 `apps/web/src/lib/book.ts` |
| [docs/api-and-data.md](docs/api-and-data.md) | 记录目标 API、数据模型及当前原型路由 | 创建者令牌和持久化尚未实现 |
| [docs/project-plan.md](docs/project-plan.md) | 给出页面草图、分期、Skills、任务依赖和验收标准 | 原型不代表 P1/MVP 验收完成 |
| [sources/galaxy/](sources/galaxy/) | 天王星主题的独立 Godot 游戏、来源清单、游戏脚本和[制作工具与流程](sources/galaxy/tools-and-workflow.md) | 四幕观测调查与证据结案；独立于新书制作和上传流程 |
| [AGENTS.md](AGENTS.md) | 项目级开发约束和文档入口 | 不得把规划当成已实现 |
| [.github/skills/](.github/skills/) | 项目初始化、测试、协议、隐私及解析/生成/阅读工作流 | 按具体任务按需加载，不代替代码、测试或安全控制 |

目标架构建议的 worker 与共享 packages 仍未创建，详见[架构文档](docs/architecture.md)；目录规划不代表功能已完成。
[通用 Skills 清单与创建顺序](docs/project-plan.md#2-skills-建设计划)见项目计划。

`sources/<项目>/` 用于按书或片段长期保存独立项目资料：`book/` 放用户本地原件，`project.json` 登记项目与来源，`game-script.md` 保存脚本，`content/`、`assets/`、`game/` 放独立内容、素材与 Godot 代码。当前 `galaxy` 已有独立游戏；原始文件不纳入 Git，不会因临时生成或服务重启而被删除。现有 Web 上传/生成流程及进程内临时保存行为未改变。

## 3. 使用说明

### 3.1 环境依赖

- Node.js 24.x（本地验证版本 24.14.0）
- npm（本地验证版本 11.9.0）
- Godot 4.8（本地验证 `4.8.stable.official.6b1d9928d`）；仅修改或重新导出游戏时需要。网页启动直接使用随仓库提供的压缩 Web 运行时，无需安装 Godot 或连接外部 CDN。
- 无需数据库；生成和问答需要阿里百炼 API Key、网络以及文本模型和图片模型的使用权限，调用可能产生费用。

### 3.2 安装和运行

**直接启动本地 Web 服务：**在项目根目录打开 PowerShell，首次安装或锁文件更新后安装依赖，再启动开发服务器：

```powershell
npm --prefix 'apps\web' ci
npm --prefix 'apps\web' run dev -- --hostname 127.0.0.1
```

在终端输出的本机地址打开 Web 应用，通常为 `http://127.0.0.1:3000`。保持该终端运行；按 `Ctrl+C` 停止服务。已经安装依赖时可直接执行第二条命令。

**只想阅读已有的 Galaxy 项目：**服务启动后直接打开 `http://127.0.0.1:3000/projects/galaxy`。不需要先进入首页制作新书、不需要上传 PDF，也不需要百炼 API Key。游戏进度保存在当前浏览器。

| 路径 | 用途 | 是否是启动入口 |
| --- | --- | --- |
| `/projects/galaxy` | 已有的天王星调查游戏 | **是；Galaxy 唯一的用户入口** |
| `/` | 粘贴文本或上传 PDF，制作新的互动书；页面内有 Galaxy 快捷链接 | 否；创建新书不是阅读已有 Galaxy 的前置步骤 |
| `/read/<shareId>` | 打开已有互动书的分享链接 | 是；仅在已有有效分享链接时使用 |
| `/galaxy/index.html`、`/galaxy/index.wasm`、`/galaxy/evidence.json` | Godot 游戏外壳、WASM 加载路由和游戏资料，由 `/projects/galaxy` 内嵌加载 | **否；内部运行资源，不要直接当成项目页面或替代入口** |

不要把 `/galaxy/index.html` 或 `/galaxy/index.wasm` 加入书签来启动游戏；应使用 `/projects/galaxy`。WASM 路由负责解压并以浏览器要求的类型提供运行时，仍是游戏必需依赖，并非废弃代码。

只有需要从首页制作互动书时，才配置 `apps\web\.env.local`（新环境可从 `apps\web\.env.example` 复制），填写 `DASHSCOPE_API_KEY`。不要通过聊天、日志或代码提交密钥。

| 变量 | 默认值与用途 |
| --- | --- |
| `DASHSCOPE_API_KEY` | 必填，百炼 API Key |
| `DASHSCOPE_BASE_URL` | 文本 Responses 接口地址，默认 `https://dashscope.aliyuncs.com`；也可配置 `https://cn-beijing.maas.qianwenaiapi.com/compatible-mode/v1`，需与密钥匹配 |
| `DASHSCOPE_IMAGE_BASE_URL` | 文生图百炼区域根地址；使用上述 Qianwen 文本地址时必填，否则默认采用文本地址的根域名 |
| `DASHSCOPE_TEXT_MODEL` | 默认 `qwen-plus`，用于生成和问答；所选模型须支持 Responses API |
| `DASHSCOPE_IMAGE_MODEL` | 默认 `qwen-image-2.0-pro`，用于生成 PNG 插图 |

文本调用采用 OpenAI 兼容 Responses API，并仅使用最终回答；书籍生成请求的 `max_output_tokens` 为 32,768，需模型支持，思考内容也可能消耗输出预算。图片仍调用百炼文生图接口，不是 Responses API。使用 Qianwen 示例地址时，还需单独配置与同一 API Key、账号和地区兼容的百炼图片服务根地址；两者是否共用凭据取决于实际账号。模型必须在所选地区可用；请核对账号权限、额度及价格。修改环境配置后，停止并重新运行唯一的 `dev` 命令即可。

### 3.3 验证命令

```powershell
npm --prefix 'apps\web' test
npm --prefix 'apps\web' run lint
npm --prefix 'apps\web' run typecheck
npm --prefix 'apps\web' run build
```

Godot 地图开发（修改游戏后才需运行；若 `godot` 不在 PATH，可设置 `$env:GODOT` 为编辑器可执行文件的绝对路径）：

```powershell
npm --prefix 'apps\web' run game:test
npm --prefix 'apps\web' run game:export
```

独立 Galaxy 项目（Godot 4.8；当前本机可执行文件为 `D:\software\Godot_v4.8-stable_win64.exe\Godot_v4.8-stable_win64.exe`，如不在 PATH 可设置 `$env:GODOT`）：

```powershell
npm --prefix 'apps\web' run galaxy:prepare
npm --prefix 'apps\web' run galaxy:test
npm --prefix 'apps\web' run galaxy:export
```

运行 Web 后直接打开 `/projects/galaxy`。也可在首页点 Galaxy 快捷链接，但那只是同一游戏的导航链接，不是另一种启动方式。项目有四幕观测调查、证据图解和结案；浏览器进度保存在当前设备，不跨设备同步。无需模型密钥或重新上传原件；原 PDF 不公开。

导出需要与编辑器精确匹配的 Godot 4.8 Web 模板；本项目不启用线程，无需 COOP/COEP。导出脚本将 `index.wasm` 压缩为 `index.wasm.gz`；Next.js 解压后提供 `application/wasm`，浏览器可协商传输压缩。网页不会下载外部游戏运行时。Godot 运行时的许可随导出产物附在 `apps/web/public/godot/`。外部 2D 游戏、Godot 导出、无界面测试及游戏迭代 Skills 由 `skills-lock.json` 固定来源，保存在 `.agents/skills/`，附 Apache 2.0 许可与 NOTICE；项目阅读器 Skill 仍在 `.github/skills/`。

### 3.4 使用示例和限制

1. **制作一本新书时**，在首页粘贴你有权使用的科普文本，或选择一个可复制文字的 PDF。只阅读已有 Galaxy 项目时，跳过本步骤，直接打开 `/projects/galaxy`。
2. 填写可选标题，确认短体验并同意将内容发送至百炼及可能产生的费用，然后开始生成。
3. 进入**新生成互动书**后，阅读章内容，收集来源线索并完成对应互动；当前浏览器保存探索进度。Galaxy 是独立的预制项目，不经过这条生成流程，其操作说明见下文。
4. 阅读 AI 插图与来源，尝试各类挑战；同意发送章节内容和问题后可向书提问。每次问答独立，不保存聊天上下文。分享链接可转发，角色位置不跨设备同步。

服务端限制：PDF 最大 5 MB、最多 50 页；规范化提取文本最多 20,000 字；不足 100 字会提示用户换用可复制版本或粘贴文本。单章短体验按最多 3,000 个 Unicode 字符、50 个来源段落分块；多块时逐块提取要点和可核验引用，再汇总为一章，最多 16 块。分块数超限会明确拒绝；分块数越多，模型调用次数、耗时和费用可能越高。字符上限不是模型 token 上限；单次生成调用最多等待 180 秒，任一分块失败即终止，不发布半成品。尚不支持整本书逐章生成、OCR、DOCX、EPUB。生成的插图是示意，动画是固定 CSS 效果，不是视频或仿真。校验来源片段存在不代表内容经过事实核查，也不保证摘要覆盖所有信息。

### 3.5 常见问题

- **扫描版 PDF 能用吗？** 不支持 OCR；需上传可复制文字的版本或直接粘贴文本。
- **内容会发送到哪里？** 确认后提取出的文本会发送至阿里百炼文本模型，生成的图片提示词会发送至图片模型；提问时发送问题和公开章节。请仅提交有权处理且适合外部处理的材料。
- **生成失败怎么办？** 检查密钥、区域、模型权限和额度；失败不会发布半成品，但已发出的模型请求仍可能计费。
- **如何排查错误？** 查看 `apps/web/logs/crescent.log`，其中记录服务初始化、生成/问答阶段及安全错误类别，不记录正文、模型输出或密钥。日志上限约 1 MB，写满后在服务终端告警；请自行备份或清理后继续使用。该文件不包含完整终端输出。
- **模型输出达到长度限制怎么办？** 缩短输入后重试；达到输出上限的回答不会用于生成书籍，每次请求仍可能计费。
- **分段提取提示来源不匹配怎么办？** 服务会先按来源 ID 核对，再对中文空白差异定位原文；不匹配时会修复一次，仍失败则中止并不发布。日志区分 ID 无效与引用文字不匹配，不记录正文。
- **主题或互动不贴合怎么办？** 填写明确的体验标题，优先保留源文具体人物、事件或现象；图片是 AI 示意，不等于科学准确，固定模板动画不等于仿真。若生成仍不贴合，可更换材料或重试；接口成功不代表质量已通过人工验收。
- **怎么直接玩 Galaxy？** 启动 Web 服务后打开 `/projects/galaxy`，不上传 PDF。点击选项或星图；方向键选择、Enter 确认，Q 查看手记，Esc 返回。旧版存档可在手记菜单中重开。`/galaxy/index.html` 和 `/galaxy/index.wasm` 是游戏内嵌运行资源，不是游戏入口。
- **新生成书籍的地图无法用键盘操作怎么办？** 点击地图或用 Tab 聚焦后，可用方向键/WASD 移动；也可点击关卡，触屏提供方向按钮。Godot 启动失败或超时会明确报错并允许重试，不切换备用地图。此操作说明针对生成书籍的阅读器地图，不适用于独立 Galaxy 调查游戏。
- **分享链接是私密的吗？** 不是。链接持有者可阅读并转发；数据暂存在同一服务进程，服务重启或四小时后失效。
- **能部署到公网吗？** 不可以。原型没有创建者身份、持久数据库、访问控制、限流、删除管理或生产级任务系统。

## 4. 更新日志

> 时间倒序；重大修改使用 `[MAJOR]`。

- 2026-12-19 `[MAJOR]`：把地图移动与本章内容关联：知识卡成为可收集的来源线索，分步变为有错误反馈与提示的事件重组机关，选择题成为依赖前置线索和事件的终点谜题；概念配对为可选支线。旧 Book v1/v2 仍可读取，新增可选的章节任务文案，不改变 API 或版本。
- 2026-12-19 `[MAJOR]`：将阅读器地图迁移到 Godot 4.8 Web，保留 React 关卡、同源桥接、触屏/键盘控制；引入 2D 游戏、Godot 导出及无界面测试 Skills。引擎启动失败或超时直接报错并可重试；已有 API 和 Book 不变。
- 2026-12-19 `[MAJOR]`：首页与阅读器改为深色 2D 像素知识冒险；新增可移动角色、地图节点、关卡导航、触屏控制和探索进度，保留现有生成、来源、问答和分享。Book v1/v2 格式不变；旧书仍可阅读，进度只在本地浏览器保存。
- 2026-12-19：修复长分块引用定位、用户标题被改写及答错仍计入完成的问题；新增固定可视化步骤模板与主题/互动生成约束，旧书保持可读。
- 2026-12-18 `[MAJOR]`：短体验生成改为分块提取并汇总，文本生成请求输出上限设为 32,768 tokens；多块输入会增加调用次数、耗时和费用，需所选模型支持该上限。公开书籍格式不变。
- 2026-12-18：新增本机安全事件日志，覆盖服务初始化、生成与问答阶段和错误类别；日志不提交，达到上限后停止写入并提示清理。
- 2026-12-18：调整 Responses 输出校验，避免推理项的可选内容影响最终答案，并区分输出截断和异常响应。
- 2026-12-17：修复生产构建中 PDF.js 的 worker 资源解析问题；PDF 仍受原有文件大小、页数和文本长度限制。
- 2026-12-17 `[MAJOR]`：文本生成和问答改用 OpenAI 兼容 Responses 格式；现有文本模型必须支持该接口。新增可独立配置的百炼图片地址，Qianwen 文本地址须显式设置图片地址；重启服务后生效。
- 2026-12-16 `[MAJOR]`：短体验改为百炼文本与文生图生成，新增配对和章节问答；需配置密钥并同意外部处理。Book v2 不替换已有 v1 读取；临时数据无持久迁移。
- 2026-12-16 `[MAJOR]`：加入本地 Next.js 原型、PDF/文本导入、结构校验、固定阅读器、临时分享和测试工具链；仅供本机体验，不兼容或迁移既有生产数据。
- 2026-12-15 `[MAJOR]`：建立产品范围、架构、协议、API、阶段计划及项目 Agent Skills；影响后续首次实现，无已有运行数据需要迁移。

## 5. 编码与实验经验

### 5.1 初始设计取舍

以下是**待验证的设计假设**，不是已完成的实验结果：

- **问题**：长文一次性交给模型可能遗漏内容或超出上下文。**原因**：模型上下文和输出长度有限。**方案**：分块提取、汇总大纲、逐章生成。**建议**：记录覆盖率、失败率与成本后再调整分块策略。
- **问题**：生成网页代码难以稳定渲染与审查。**原因**：模型输出不受组件边界约束。**方案**：使用带版本的结构化内容和固定组件白名单。**建议**：校验通过才发布，并测试恶意文本和无障碍操作。
- **问题**：匿名分享链接易被转发。**原因**：持有链接即拥有阅读能力。**方案**：随机公开链接与单独的创建者能力令牌。**建议**：不要承诺私密性；发布前告知用户。
- **问题**：知识体验需要游戏感，但模型不能生成可执行地图或脚本。**方案**：固定 Godot 地图与 React 交互，只将经过校验的场景映射为节点；引擎失败直接报错并允许重试。**建议**：继续以键盘、触屏和旧 Book 验证；不将视觉效果表述为科学仿真。

### 5.2 后续优化

先用真实授权样本验证提取质量、来源可追溯性、互动帮助程度、生成时间和成本，再决定是否推进整本书。
