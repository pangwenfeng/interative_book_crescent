---
name: project-bootstrap
description: "初始化或调整 Crescent 的 Next.js、TypeScript、npm、环境配置和开发命令时使用；用于脚手架、工具链、依赖和 README 启动说明。"
---

# 项目初始化工作流

## 步骤

1. 阅读 [架构](../../../docs/architecture.md)、[项目计划](../../../docs/project-plan.md)、根目录 [AGENTS.md](../../../AGENTS.md) 和应用级 [AGENTS.md](../../../apps/web/AGENTS.md)；遵循已选定技术栈，不创建并行的嵌套 Git 仓库。
2. 检查当前 Node/npm 版本、`apps/web/package.json`、锁文件和已安装 Next.js 版本的本地开发指引。用 npm 管理 `apps/web`，依赖变更必须更新锁文件。
3. 只创建当前阶段所需应用代码；不要复制脚手架默认页面或提交环境密钥、上传文档、构建产物和 `node_modules`。
4. 所有启动、检查和测试命令先实际运行，再写入 README；若命令未验证，明确标为待补充。
5. 运行 lint、类型检查、相关测试和生产构建；修复由本次修改导致的问题。
6. 同步应用入口、依赖、环境变量说明和仓库 README；确认用户提供的 `books/` 内容未进入提交或日志。
