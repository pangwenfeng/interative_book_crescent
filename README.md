# Crescent：互动科普书制作工具

> 项目状态：**可本地运行的早期原型**，不是完整 MVP 或生产服务。当前支持粘贴文本/PDF、规则式来源片段预览和临时分享；没有真实模型、持久数据库、异步任务或创建者身份。

## 1. 总体介绍

- **目标**：把文章或文档转换为可分享的网页互动书；首版聚焦科普，其他题材以后扩展。
- **适用场景**：创作者将有权使用的科普材料制作成可阅读、可互动的短体验。
- **目标输入**：粘贴文本，或上传可提取文字的 PDF、DOCX、EPUB；扫描版 PDF 不做 OCR。
- **当前原型输入**：粘贴文本或 PDF；DOCX/EPUB 尚未接入。
- **当前原型输出**：一个包含来源摘录、知识卡片、分步阅读和演示选择题的短体验；分享 ID 暂存在服务进程内存中。
- **目标能力**：文档提取、范围确认、异步模型生成、内容校验、可访问的阅读器和分享。
- **事实边界**：来源片段便于核对，不等于事实正确性保证；模型内容应提示读者核实。

## 2. 目录与模块说明

当前实际内容：

```text
.
├─ README.md
├─ AGENTS.md
├─ apps/
│  └─ web/                 Next.js 原型（输入页、API、阅读器、校验、PDF 提取）
├─ docs/
│  ├─ architecture.md
│  ├─ content-contract.md
│  ├─ api-and-data.md
│  └─ project-plan.md
└─ .github/skills/
   ├─ project-bootstrap/SKILL.md
   ├─ testing-and-quality/SKILL.md
   ├─ contracts-and-api/SKILL.md
   ├─ security-and-privacy/SKILL.md
   ├─ document-ingestion/SKILL.md
   ├─ generation-pipeline/SKILL.md
   └─ interactive-reader/SKILL.md
```

通用 Skills 已创建首批，剩余项按[项目计划](docs/project-plan.md#2-skills-建设计划)分阶段补齐。

| 路径 | 作用与输入/输出 | 注意事项 |
| --- | --- | --- |
| [apps/web/src/app/](apps/web/src/app/) | 输入页、API 路由和公开阅读页 | 当前为单进程原型；API 不是生产级任务系统 |
| [apps/web/src/lib/](apps/web/src/lib/) | Book v1 schema、PDF/文本提取、演示生成与临时存储 | 无数据库；演示生成不调用模型 |
| [docs/architecture.md](docs/architecture.md) | 描述目标组件、数据流和本地原型差异 | 队列、PostgreSQL 和部署方案尚未实现 |
| [docs/content-contract.md](docs/content-contract.md) | 定义内容、来源、互动场景和校验规则 | 运行时 schema 位于 `apps/web/src/lib/book.ts` |
| [docs/api-and-data.md](docs/api-and-data.md) | 记录目标 API、数据模型及当前原型路由 | 创建者令牌和持久化尚未实现 |
| [docs/project-plan.md](docs/project-plan.md) | 给出页面草图、分期、Skills、任务依赖和验收标准 | 原型不代表 P1/MVP 验收完成 |
| [AGENTS.md](AGENTS.md) | 项目级开发约束和文档入口 | 不得把规划当成已实现 |
| [.github/skills/](.github/skills/) | 项目初始化、测试、协议、隐私及解析/生成/阅读工作流 | 按具体任务按需加载，不代替代码、测试或安全控制 |

目标架构建议的 worker 与共享 packages 仍未创建，详见[架构文档](docs/architecture.md)；目录规划不代表功能已完成。
[通用 Skills 清单与创建顺序](docs/project-plan.md#2-skills-建设计划)见项目计划。

## 3. 使用说明

### 3.1 环境依赖

- Node.js 24.x（本地验证版本 24.14.0）
- npm（本地验证版本 11.9.0）
- 不需要数据库、模型 API 密钥或外部服务。

### 3.2 安装和运行

```powershell
npm --prefix apps/web ci
npm --prefix apps/web run dev -- --hostname 127.0.0.1
```

打开终端输出中的本地地址。仅在本机回环地址运行；当前分享链接任何持有者都可阅读，且服务重启或四小时后失效。

### 3.3 验证命令

```powershell
npm --prefix apps/web test
npm --prefix apps/web run lint
npm --prefix apps/web run typecheck
npm --prefix apps/web run build
```

### 3.4 使用示例和限制

1. 在首页粘贴你有权使用的科普文本，或选择一个可复制文字的 PDF。
2. 填写可选标题，确认使用“短体验”范围并开始。
3. 阅读来源摘录、分步提示和演示选择题；分享链接可在当前进程存活期间打开。

服务端限制：PDF 最大 5 MB、最多 50 页；规范化提取文本最多 20,000 字；不足 100 字会提示用户换用可复制版本或粘贴文本。只处理 PDF，不支持 OCR、DOCX、EPUB。当前内容是规则式预览，不是模型摘要、事实核查结果或学习效果证明。

### 3.5 常见问题

- **扫描版 PDF 能用吗？** 不支持 OCR；需上传可复制文字的版本或直接粘贴文本。
- **这是 AI 生成的吗？** 不是。当前原型不调用外部模型，只从输入中生成短来源摘录并展示固定互动模板。
- **分享链接是私密的吗？** 不是。链接持有者可阅读并转发；数据暂存在同一服务进程，服务重启或四小时后失效。
- **能部署到公网吗？** 不可以。原型没有创建者身份、持久数据库、访问控制、限流、删除管理或生产级任务系统。

## 4. 更新日志

> 时间倒序；重大修改使用 `[MAJOR]`。

- 2026-12-16 `[MAJOR]`：加入本地 Next.js 原型、PDF/文本导入、结构校验、固定阅读器、临时分享和测试工具链；仅供本机体验，不兼容或迁移既有生产数据。
- 2026-12-15 `[MAJOR]`：建立产品范围、架构、协议、API、阶段计划及项目 Agent Skills；影响后续首次实现，无已有运行数据需要迁移。

## 5. 编码与实验经验

### 5.1 初始设计取舍

以下是**待验证的设计假设**，不是已完成的实验结果：

- **问题**：长文一次性交给模型可能遗漏内容或超出上下文。**原因**：模型上下文和输出长度有限。**方案**：分块提取、汇总大纲、逐章生成。**建议**：记录覆盖率、失败率与成本后再调整分块策略。
- **问题**：生成网页代码难以稳定渲染与审查。**原因**：模型输出不受组件边界约束。**方案**：使用带版本的结构化内容和固定组件白名单。**建议**：校验通过才发布，并测试恶意文本和无障碍操作。
- **问题**：匿名分享链接易被转发。**原因**：持有链接即拥有阅读能力。**方案**：随机公开链接与单独的创建者能力令牌。**建议**：不要承诺私密性；发布前告知用户。

### 5.2 后续优化

先用真实授权样本验证提取质量、来源可追溯性、互动帮助程度、生成时间和成本，再决定是否推进整本书。
