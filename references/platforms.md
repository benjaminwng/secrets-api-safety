# 各平台凭据速查（防泄露视角）

> 路径里的 `<用户>`、`<你的项目>` 请按实际替换；示例路径来自本机工作环境。
> **不要打开这些文件去看内容**，这里只列「它是什么、怎么用、泄露会怎样」。

## 通用判断

| 东西 | 是不是密钥 | 说明 |
|---|---|---|
| API 地址 / base URL / 接口文档 | 否 | 可正常写进 README/文档 |
| API 路径 / 参数名 / 错误码 | 否 | 可讨论 |
| app_key / service_id / client_id | 敏感标识，不是密码 | 不要发公开，但也不能当授权凭证 |
| secret / API key / token / password / cookie / 私钥 | **是** | 绝对不能出现在回复、代码、日志、截图、git、公开仓库 |
| 含密码的数据库连接串 / webhook URL / 带 `?token=` 的链接 | **是**（整体当密钥） | 打码要连整段都去掉 |
| 公网证书（CA/cert） | 否 | 私钥 `*.key` / `*.pem` 才是密钥 |

## 易仓 ECCANG（本对话的 ecang 工具）

- 相关文件：`ecang-web/.env`（或同目录部署的 `.env`）；`ecang-api-kit/.env`（给同事的工具包）。
- 变量名：`ECCANG_APP_KEY`、`ECCANG_SERVICE_ID`、`ECCANG_SECRET_KEY`；另可选 `ECCANG_API_URL`、`ECCANG_TIMEOUT_MS`。
- 可能泄露的地方：
  - 读 `.env`、命令行 `curl ... app_key=...&sign=...` 输出、请求日志里打印整条签名参数；
  - 把 `.env` 打进给同事的 zip（尤其是 `*-with-env.zip` 这种命名）；
  - 把带 `ECCANG_*` 的 `.env` 或 `.env.example` 改成真实值后提交到 git；
  - 在聊天里贴报错日志时带上签名字符串/请求体。
- 正确做法：
  - 代码里只读 `process.env.ECCANG_*`；`server.js`/`ecang-api.js` 充当读取层，不打印值；
  - 浏览器前端永远不接触 `SECRET_KEY`；管理接口/预览数据也须鉴权；
  - 交付他人的 SDK 包默认**不带 `.env`**；必须带时按 SKILL.md 第 3.5 节加密 7z + 单独密码渠道；
  - 给同事的是 `ECCANG_*` 四个变量即可，不要带 `ADMIN_PASSWORD_HASH` / `VIEWER_PASSWORD_HASH` / `sessions.json`；
  - 测试只能用假值（如 `test-key/test-secret`），不要拿生产 key 做单元测试。
- 泄露影响：他人可冒用你们的易仓接口读取全部订单/库存/RMA/客户信息，甚至若账号权限含写接口可创建订单。
  → 到易仓开放平台/管理员处重置 `secret_key`，必要时重置 `app_key/service_id` 并限制权限。

## Zendesk

- 本机示例：`C:\Users\<用户>\zendesk-mcp-server\.env`（Zendesk 搜索 MCP 后端用），服务是本机 `127.0.0.1:18889`。
- 变量名：`ZENDESK_SUBDOMAIN`、`ZENDESK_EMAIL`、`ZENDESK_API_KEY`；本地 Web 入口另有 `WEB_AUTH_USER` / `WEB_AUTH_PASS`。
- 风险：`ZENDESK_API_KEY` 等同账号密码（API token）；贴进代码/日志/分享的 `.env` 就等于把工单数据交出去。
- 正确做法：只在后端用；不给浏览器；不把 token 放 URL；Zendesk 后台按最小权限给 agent 账号；
  分享日志/截图时隐去 requester 邮箱、工单正文等客户信息。
- 泄露后：Zendesk Admin Center 撤销 API token / 改密、查看访问日志。

## 飞书 / Lark

- 本机通过 `lark-cli`（`C:\Users\<用户>\.dsh\profiles\desktop\node_modules\@larksuite\cli\bin\lark-cli.exe`）访问。
- 凭据类型：`app_id`、`app_secret`、`tenant_access_token`、`user_access_token`、refresh token、事件订阅 Encrypt Key / Verification Token；CLI 的登录态/profile 配置文件里会有这些。
- 风险：app_secret 不落前端、不发群；token 可能出现在调试日志/URL；带 `?token=` 的分享链接等同访问权。
- 正确做法：
  - 不整份拷贝/转发 lark-cli 的配置或 DSH 的 profile 目录；
  - 发飞书文档前确认链接权限（仅指定人/组织内 vs 任何人可看）；
  - 不要在群里贴含 token 的截图/调试输出；
  - 给同事的自动化单独建应用或让其自己授权，不共用个人 access token。
- 泄露后：飞书开放平台重置 app_secret / 撤销应用令牌；重新授权。

## DeepSeek / DSH / 其他 LLM 平台

- 本机 DSH 相关：`%USERPROFILE%\.dsh\.credentials.yaml`、`%USERPROFILE%\.dsh\profiles\desktop\cordis.patch.yml`。
  `cordis.patch.yml` 里可能有 provider 的 `baseURL`、`headers.Authorization: Bearer ...`、`apiKeyEnv` 引用；**不要整份转发给同事**。
- 环境变量名：如 `DEEPSEEK_FLASH_API_KEY`、其他 `*_API_KEY`；它们通常只被 provider 配置引用。
- 风险：把 `.credentials.yaml` / 带 Authorization header 的配置发到群里；把终端里的环境变量输出截出去；
  让 agent 打印 `process.env` / 配置文件全文。
- 正确做法：配置里用 `apiKeyEnv` 引用环境变量；需要共享模型供应商配置时只写非敏感字段（baseURL/model id），
  headers 中的 key 用占位符；每个人各自申请 key / 用公司网关配额；用完 key 可撤销。
- 泄露后：到对应平台控制台吊销 API key（DeepSeek/OpenAI/Anthropic 等），检查用量。

## GitHub / GitLab

- 常见：PAT（`ghp_…`/`github_pat_…`）、SSH 私钥（`~/.ssh/id_*`）、`~/.git-credentials`、`~/.config/gh/hosts.yml`。
- 风险：把 token 放在 remote URL（`https://user:TOKEN@github.com/...`）、提交到仓库、贴在 issue、连接串进日志。
- 正确做法：用 credential manager / `gh auth login`；`.gitignore` 覆盖 `.env*`（保留 example）、`*.key`、`*.pem`；
  PR 前自助扫描；别把 PAT 写在脚本/README 里。
- 泄露后：GitHub Settings → Developer settings 撤销 PAT；检查 audit log 和 repository/branch 变更。

## 云平台 / 数据库 / 其他

- AWS：`AKIA…` access key id + secret、`~/.aws/credentials`；GCP：`service-account*.json`、`~/.config/gcloud/`；
  Azure：`~/.azure/`。优先短期角色/环境变量；不要共享个人 key/JSON；泄露后立即停用并轮换。
- 数据库/缓存连接串：`postgres://user:password@host/db`、`redis://:pass@host`、`DATABASE_URL` 等整体视为密钥；
  日志里要去掉密码段（只显示 host/db）。
- Slack / 企业微信 / 钉钉 incoming webhook URL 本身即凭据，任何人拿到可发消息；不要贴到工单/日志/公开群，泄露就删除重建。
- Stripe/Google Maps 等前端可见的 key：限制 API 范围/referrer，能公开的也只是受限的 publishable key，secret key 永不进前端。

## 快速判定：这个字符串能不能贴出去？

- 名字叫 key/secret/token/password/cookie/Private Key/连接串含密码 → **不能**。
- 以 `sk-`、`ghp_`、`github_pat_`、`AKIA`、`AIza`、`xox?`、`eyJ…`（JWT）开头的长串 → **不能**。
- `Authorization: Bearer ...`、`Set-Cookie: ...`、`Cookie: ...` 整行 → **不能**。
- 拿不准 → 按不能处理：换成 `<REDACTED>` 或 `<YOUR_VAR_NAME>`。
