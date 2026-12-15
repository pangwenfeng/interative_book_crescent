# API、数据模型与任务状态

状态：本节中的草稿、任务和出版 API 为目标契约，当前未实现。`apps/web/` 另提供本机原型 API：`POST /api/books` 接受文本或 PDF 并同步返回短体验 ID；`GET /api/books/{share_id}` 返回进程内临时保存的公开书籍。原型无创建者令牌、数据库、后台任务和删除端点，不应公开部署。

原型接受 `multipart/form-data`，恰好含非空 `text` 或 PDF `file`，可选 `title`；服务端检查 PDF 扩展名与文件签名并应用 README 所列限制。响应只返回随机分享 ID；访问 API 的链接持有者可读取内容，服务重启或四小时后失效。目标 API 表仍不代表原型实现。

## 1. 匿名身份和能力

创建草稿时服务端以加密安全随机数生成至少 256 位创建者令牌，仅在创建响应返回一次；数据库只存安全散列。后续所有私有 API 使用 `Authorization: Bearer <creator_token>`，令牌授权该草稿及其派生任务/书籍的管理。令牌不可进入 URL、日志、公开响应或分析事件。前端可以仅在当前标签页的 `sessionStorage` 中保存，提示关闭标签页可能丢失管理能力；这不是对 XSS 的防护，必须有严格 CSP 和依赖安全措施。首版无账号和找回能力。

公开链接使用独立的、不可预测的至少 128 位随机标识；获得链接即可阅读和转发，不视为访问控制或私密分享。发布需创建者令牌。公开页面不返回创建者令牌或草稿原文。避免将链接泄露到第三方资源或外链的 `Referer`，设置适当的 `Referrer-Policy`。

## 2. 接口

所有 `/api` 接口下面的对象和错误仅为计划；`draft_id`、`job_id`、`book_id` 不承担鉴权。异步任务返回 `202`，资源创建返回 `201`。传入 `Idempotency-Key` 的写操作应按授权主体、方法、路径及请求内容去重；相同 key 与不同内容返回 `409`。匿名创建草稿没有授权主体，此时客户端必须使用至少 256 位加密随机、一次一用的幂等键，并将其视为短期秘密、不记录日志；以该键、方法、路径和请求摘要限定重放。创建者令牌仅在创建响应及其短期幂等重放中出现；若创建响应丢失而发生重试，应短时安全重放相同令牌（例如对响应加密保存到受限、短期过期的幂等记录），不得把 token 存成明文或通过公开查询找回。限制重放次数和过期时间；无需幂等时不要自动重试创建请求。

| 方法和路径 | 权限 | 请求 / 成功响应 |
| --- | --- | --- |
| `POST /api/drafts` | 无 | JSON `{ "text": "..." }` 或 multipart 文件字段 `file`，恰好一种；`201` 返回 `{ "draft_id", "creator_token", "extraction_job_id" }`，并创建提取任务 |
| `GET /api/drafts/{draft_id}` | 创建者 | 草稿提取状态、提取字符数、来源类型、范围建议与可用范围；不返回原始文件 |
| `GET /api/jobs/{job_id}` | 创建者 | 返回任务类型、状态、阶段、可展示错误以及完成时的 `draft_id` 或 `book_id` |
| `POST /api/drafts/{draft_id}/generations` | 创建者 | `{ "scope": "short" }`；`202` 返回 `{ "job_id" }`。仅提取成功后允许，未开放的 `full` 明确拒绝 |
| `GET /api/books/{book_id}` | 创建者 | 返回经过校验的 Book v1 与发布状态 |
| `POST /api/books/{book_id}/publications` | 创建者 | 对已完成的书建立不可变快照；`201` 返回 `{ "share_url" }`；重复请求按幂等键处理 |
| `GET /api/publications/{share_id}` | 公开 | 返回 Book v1 发布快照，不返回内部数据；不存在和已撤销统一 `404` |

草稿查询在提取完成后返回 `suggested_scope: "short" | "full"`、`available_scopes: ["short"]`、`text_length`；长度按规范化后 Unicode 码点统计。建议阈值与提取上限由部署配置决定，向用户解释整本书未开放。PDF 没有足够可用文字时返回 `INSUFFICIENT_EXTRACTABLE_TEXT`，提示提供可复制文字的版本或粘贴文字，不把所有这种情况断言为扫描 PDF。

失败统一示例：`{ "error": { "code": "INPUT_TOO_LARGE", "message": "输入超过允许的大小", "request_id": "..." } }`。参数无效 `400`，无效令牌 `401`，未授权的资源统一 `404`，冲突或状态不允许 `409`，超限 `413`，类型不支持 `415`，限流 `429`，服务不可用 `503`。响应不得泄露异常堆栈、源文或令牌。任务失败时通过任务对象的 `error` 返回安全错误码及提示；建议区分解析失败、扫描或文字不足、模型不可用、模型输出无效、来源核验失败。

## 3. 任务状态与状态转换

提取和生成共用任务表，`kind` 分别为 `extract`、`generate`。状态如下：

```text
queued → running → succeeded
                  ↘ failed
running → queued   （可重试错误或租约过期，未超过次数）
```

`failed` 和 `succeeded` 为终态；新尝试需创建新任务。每次领取生成唯一租约，完成/心跳/失败写入必须比较租约与过期时间；事务提交结果和终态。过期 worker 不得写入结果。阶段仅在 `running` 公开：提取为 `extracting`；生成为 `outlining`、`writing`、`validating`、`saving`。`queued` 及终态的阶段为 `null`。不得以某个章节的成功掩盖整体失败。

## 4. PostgreSQL 与对象存储

| 实体 | 关键字段与约束 |
| --- | --- |
| `drafts` | `id`、`creator_token_hash`、输入类型、原始文件对象键（可空）、冻结的规范化段落及元数据、提取状态、创建/过期时间；原始文本也应按用户内容保护 |
| `jobs` | `id`、`draft_id`、`kind`、`status`、`stage`、`attempt`、`lease_id`、`lease_expires_at`、安全错误码、结果 `book_id`、时间戳；状态与租约更新使用条件事务 |
| `books` | `id`、`draft_id`、`generation_job_id` 唯一、`schema_version`、校验通过的 Book JSON、创建时间 |
| `publications` | 内部 `id`、`book_id`、随机 `share_id` 唯一、发布快照、创建/撤销时间；不能依赖可枚举 ID |
| `idempotency_records` | 授权范围、方法、路径、key、请求摘要、响应状态和受保护的短期响应、过期时间；唯一约束防并发重复创建 |

私有对象存储不对公网暴露上传文件；对象键随机且不包含原文件名。只有 API/worker 服务角色可访问，部署侧配置加密与最小权限。数据库与对象存储的写入不是一个事务：需设计上传失败补偿和孤儿对象清理，不能先声称提交成功再丢失文件。对任务、草稿、对象和发布快照设明确的保留/删除策略和过期清理；测试数据库删除和对象删除的部分失败重试。产品上线前确定具体期限和创作者可执行的撤销/删除入口；当前接口尚未覆盖这些能力，**因此不能直接用于生产上线**。
