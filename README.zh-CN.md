# secrets-api-safety skill（密钥与平台 API 防泄露）

[English](README.md) | **简体中文**

一个给同事直接安装使用的 Agent Skill：教 AI 助手在「日常办公 / 调各平台 API / 写脚本 / 做文档、截图、交付包 / git 提交」时守住密钥与平台 API 凭据，不把 key/token/secret 泄露出去。

适用于 **DeepSeek Harness（DSH）、Codex** 以及其他支持 `SKILL.md`（Agent Skills 格式）的编码 agent。

## 一句话安装

**Windows（PowerShell 5.1+）：**

```powershell
irm https://raw.githubusercontent.com/benjaminwng/secrets-api-safety/main/install.ps1 | iex
```

**macOS / Linux（终端）：**

```sh
curl -fsSL https://raw.githubusercontent.com/benjaminwng/secrets-api-safety/main/install.sh | bash
```

安装脚本会把 skill 放进当前用户的 Codex skills 目录（Windows：`%USERPROFILE%\.agents\skills\secrets-api-safety`；macOS/Linux：`~/.agents/skills/secrets-api-safety`）。不需要 Git 或管理员权限，重复执行可以覆盖更新；**装完请新开一个 Codex 会话**。

如果 GitHub raw 打不开，改用 jsDelivr 镜像：

```powershell
# Windows
irm https://cdn.jsdelivr.net/gh/benjaminwng/secrets-api-safety@main/install.ps1 | iex
```

```sh
# macOS / Linux
curl -fsSL https://cdn.jsdelivr.net/gh/benjaminwng/secrets-api-safety@main/install.sh | bash
```

脚本只做这些事：下载本仓库公开 zip → 解压 → 复制到当前用户的 skills 目录 → 校验 `SKILL.md` 存在。运行前可以先看 [`install.ps1`](install.ps1) 和 [`install.sh`](install.sh)。

> 用 DSH 或旧版 Codex？见下方[手动安装](#手动安装)。DSH 需要把 `secrets-api-safety` 文件夹复制到 `%USERPROFILE%\.dsh\skills\secrets-api-safety`，然后新开会话。

## 安全策略

> API 凭据只应存在于「运行时该读它的地方」（本机密钥文件 / 环境变量 / 密钥管理器），永远不要进入对话、代码、文档、日志、截图、git、明文压缩包。

### 五条红线（任何情况下都成立）

1. **不读、不打印、不复制凭据值。** `.env`、`*.key`、`*.pem`、`id_rsa`、`.credentials*`、带 token 的配置文件、浏览器 Cookie、云平台凭据 JSON 一律不当普通文件读。
   - 需要确认“有没有配”：只判断存在 / 非空 / 长度，绝不输出内容。
   - 需要确认“配得对不对”：跑程序自己的 smoke test，只看返回的 `success:true`；不把密钥打印出来“核对”。
2. **被安全策略拦截 = 立即停止。** 返回了 `BLOCKED … secret.basename.env` 或类似规则 ID 时：
   - 停止，不换路径、不换工具、不 base64/编码/拆分、不让另一进程代读；
   - 告诉用户：被哪条规则拦了、原计划要做什么、有什么用户本机可执行的替代办法。
3. **零密钥输出。** 对话回复、代码、注释、示例、测试、文档、日志、报错、截图、commit、PR、issue 里都不能出现真实值。示例一律用明显占位符：`<YOUR_API_KEY>`、`your-secret-key`、`test-secret`、`example`。即使打码成 `ab****cd` 也最好别打；最多说“已配置（长度 N）”。
4. **密钥不进命令行参数、URL、前端。** 不放 `curl ...?key=...`、不放命令行 `-p` 参数（进程列表/历史可见）、不写进浏览器 JS/localStorage/二维码。只用环境变量或程序内部读取本地配置文件。
5. **泄露先止血：吊销/轮换密钥才是止血。** 删消息、删提交、改文档都只是清理。

### 三类东西先分清

| 类别 | 例子 | 处理 |
|---|---|---|
| 密钥（secret） | app secret、API key、token、password、cookie、私钥、webhook URL、含密码的连接串 | 绝不出现在输出里；只在运行时使用 |
| 标识（identifier） | app_key、service_id、client_id、租户 ID、域名、base URL | 不是密码，但也不要公开贴；不要拿它当“授权” |
| 公开（public） | API 文档、接口路径、公共证书、示例代码 | 可正常讨论 |

不确定时按密钥处理。**“需要什么数据”和“凭什么允许调用”是两回事：给再多 SKU/文件名也补不上凭据。**

### 工作流程

#### 任务开始前（30 秒）

- 这个任务要调用哪些平台？用哪几个凭据变量（名字）？
- 凭据在哪：用户本机 `.env` / 环境变量 / 密钥管理器 / 已登录的 CLI 配置。**只用引用，不取回值。**
- 输出是什么：代码、文档、邮件、截图、压缩包、提交？在哪一步可能带出值？
- 缺失凭据时：说明缺哪几个变量名，让用户本机配置（`.env`、系统环境变量或密钥管理器）；**不要在聊天里向用户索要密钥原文**，不要从别的项目/历史记录里翻找现成 key 来用。

#### 写代码 / 调 API

- 凭据只从 `process.env` / 本地 `.env`（运行时读，不打印）获取；配置示例只写 `.env.example` 占位符。
- 请求日志只记：method + 主机/去掉 query 的路径 + HTTP 状态 + 耗时。**禁止打印** `Authorization` 头、签名串、`biz_content` 中的敏感值、带 token 的完整 URL、请求体里的密钥。
- 错误处理兜底：捕获异常后不要 `console.log(err)` 整份带 headers 的对象；只输出脱敏消息。
- 报错信息、URL、前端 bundle、截图里出现密钥等同于泄露。
- 用最小权限凭据（只读 key、单独环境/测试 key、限制 IP）；同事尽量各用各的 key。离职/换人立即回收。

#### 分享 / 交付文件前

- 先列文件清单：有没有 `.env` / `*.key` / 凭据缓存 / 含 token 的配置文件？没有 `.env.example` 以外都别进包。
- 文档和测试里的真实客户资料（姓名、邮箱、地址、订单号、跟踪号）先换成占位符再外发。
- 交付 SDK / 工具包时：`README` 只写变量名与占位值；测试用 `test-key` 这类假值；**不要把含真密钥的 zip 当普通附件发**。
- 必须带凭据交付时，按下方「必须发带凭据的包怎么办」做加密；否则走「用户自己在本机填 `.env`」。
- 交付前跑扫描：`node scripts/scan-secrets.js <要交付的目录>`（只读，不打印密钥）；有 HIGH/CRITICAL 就处理完再发。
- 截图前裁剪/打码：API key、token、手机号、邮箱、地址、订单号、内部链接；不要把整个环境变量页面截出去。

#### Git / 仓库

- `.gitignore` 加入：`.env`、`.env.*`（保留 `!.env.example`）、`*.key`、`*.pem`、`*.p12`、日志、本地 credential 文件。
- 提交前看 `git diff --cached`；不自动 `git commit / push`（除非用户明确要求）。
- 不把 token 放 remote URL、分支名、commit message、PR 描述里。
- **已经进 git 历史就算泄露**：先吊销/轮换，再清理历史（且历史清理后旧副本仍要当作泄露处理）。

#### 必须发「带凭据的包」怎么办

1. 最好不给共用 key：让易仓/平台管理员给同事单独开一套权限（越小越好）。
2. 只能用现有 key 时：只提取**需要的几项**（如 `ECCANG_APP_KEY`、`ECCANG_SERVICE_ID`、`ECCANG_SECRET_KEY`、`ECCANG_API_URL`），**不带**管理员/查看者密码哈希等无关敏感项。
3. 生成 `.env` 用「用户本机执行」的脚本读原 `.env` 写给 kit，不显示值；写完后只做**格式校验**（每行 `KEY=.+`）。
4. 打包加密：**7z + AES-256 + 加密文件名 `-mhe=on`**；用随机强密码，**密码不显示在聊天**（单独放本地文件），只通过电话/当面/另一条私聊渠道告诉对方。
5. 发前验证：正确密码能解开、错误密码列不出文件名；只走私聊/内网受限渠道，绝不发群/公网。
6. 对方先用一次 smoke test 确认凭据可用；双方用完删掉明文密码文件、未加密 zip。
7. 如果发过明文 zip（哪怕格式坏了）→ 当泄露风险处理：删除所有副本，必要时轮换密钥。

#### 怀疑 / 确认泄露

1. **停止**继续使用/传播该密钥；不要为了“验证是否有效”再拿它调接口。
2. 确认范围：哪个平台、哪个 key 名称、出现在哪里（聊天/日志/截图/git/zip/网盘）、暴露给谁、多久。
3. **通知 owner，立即在平台后台吊销/轮换该 key**；作废旧 token/session；查审计日志/用量/账单有无异常调用。
4. 清理可见副本（删除消息/文件、改历史、更新文档），但清理不代替轮换。
5. 记录事件（不含密钥原文）：时间线、根因、修复、改进守卫；遵守公司安全上报流程。

完整处置流程见 [`references/incident-response.md`](references/incident-response.md)。

### 平台速查

| 平台 | 常见凭据 | 关键点 |
|---|---|---|
| 易仓 ECCANG | `ECCANG_APP_KEY`、`ECCANG_SERVICE_ID`、`ECCANG_SECRET_KEY` | secret 仅用于 MD5 签名；签名串不打印；base URL 不是密钥；`.env` 不进前端/zip |
| Zendesk | `ZENDESK_API_KEY`、`ZENDESK_EMAIL` | API token 等同密码；只在服务器端/本地配置用 |
| 飞书 / Lark | app_id、app_secret、tenant/user access token | secret 不下发前端；分享文档注意链接权限；token 不进日志 |
| DeepSeek / DSH / LLM | 环境变量里的 `*_API_KEY`、`~/.dsh/.credentials.yaml`、profile 配置 | 不整份转发 profile 配置文件（里面可能有鉴权头/内部 baseURL）；用 env 引用 |
| GitHub / GitLab | PAT（`ghp_…` / `github_pat_…`）、SSH 私钥 | 不用带 token 的 remote URL；泄露后立刻 revoke，查 audit |
| 云 / 数据库 | AWS access key、服务账号 JSON、带密码连接串 | 优先短期角色；连接串含密码=secret；日志里去掉密码段 |
| 聊天机器人 webhook | Slack/企微/钉钉 webhook URL | URL 本身即凭据；不给群外，不贴工单/日志 |

完整说明（凭据存放位置、泄露影响、处置）见 [`references/platforms.md`](references/platforms.md)。

### 配套硬拦截（建议一起用）

本 skill 是**行为规则**（教 agent 不该做什么）；CC Safety Net 是**硬拦截**（真去读 `.env` 会被拦）。建议同时装：

- DSH 里安装：`npx -y cc-safety-net@latest install --deepseek-harness`（先退出 DSH Desktop；需要 Node 22+ 和 pnpm）。
- 用 `npx cc-safety-net status` / `doctor` 确认 `ready` / `Configured / Verified` 后再信它。
- 它**不是沙箱**：不隔离进程、不看网络出口；插件自带 shell 工具（如 `ops_bash`）要 `cc-safety-net rule tool add` 声明后才被检查；`run_code` 直接写文件等路径不经过它。
- 没有 CC Safety Net 时，五条红线仍然必须遵守，靠本 skill 自我约束。

### 输出前自检

- [ ] 回复/代码/文档/测试/日志/截图里没有任何真实密钥值（只有变量名/占位符）
- [ ] 没有把密钥放到命令行参数、URL query、前端代码里
- [ ] 交付目录不含 `.env`/私钥/凭据缓存（除非走加密交付流程，且密码没进聊天）
- [ ] `node scripts/scan-secrets.js <交付目录或仓库>` 无 HIGH 发现（或已解释）
- [ ] 示例里的客户姓名/邮箱/订单号/跟踪号等已脱敏
- [ ] `.gitignore` 覆盖 `.env*`（保留 example）、`*.key`、`*.pem`
- [ ] git 提交前看过 `git diff --cached`，未擅自 commit/push
- [ ] 若缺失凭据：已告诉用户缺哪些变量名，请用户本机配置；没有要求用户在聊天里发密钥
- [ ] 若被安全策略拦截：已停止、已报告规则 ID、没有绕过

## 包里有什么

```text
secrets-api-safety/
├─ SKILL.md                         主文件（agent 读这个；带触发说明）
├─ README.md                        English overview（默认英文）
├─ README.zh-CN.md                  中文说明（本文件）
├─ .gitignore                       防止误提交 .env / 私钥 / 日志等本机凭据文件
├─ install.ps1                      Codex 一键安装脚本（Windows PowerShell，无需 Git）
├─ install.sh                       Codex 一键安装脚本（macOS / Linux，无需 Git）
├─ references/
│  ├─ platforms.md                  各平台凭据速查（ECCANG、Zendesk、飞书/Lark、DeepSeek/DSH、GitHub、云/DB/webhook…）
│  ├─ incident-response.md          泄露处置 SOP + 上报模板
│  └─ field-notes-this-project.md   这个 ecang 项目真实踩过的坑（脱敏）
├─ scripts/
│  ├─ scan-secrets.js               只读密钥扫描器：只报 文件:行:规则+长度，不打印密钥
│  └─ check-env-format.js           .env 格式校验：只看键名/值长度，不打印值
└─ templates/
   ├─ env.example                   占位符 .env 模板
   └─ AGENTS.safety.snippet.md      可贴进 AGENTS.md 的简明红线
```

`SKILL.md` 是给 agent 读的主文件（中文）；上面的「安全策略」是它在 README 中的中文呈现。`scripts/scan-secrets.js` 只读，只输出文件、行号、规则和匹配长度，不打印命中的内容；遇到 `.env`、`*.pem`、`*.key` 只报文件名。`scripts/check-env-format.js` 只输出键名和值长度，能抓出空值、值掉到下一行这类问题。

```powershell
# 提交/外发前扫描一个目录（只读；只输出命中位置+规则，不打印内容）
node .\secrets-api-safety\scripts\scan-secrets.js .\你的项目目录

# 检查 .env 格式（只看 key 名和值长度，不打印值）
node .\secrets-api-safety\scripts\check-env-format.js .\你的项目\.env --required ECCANG_APP_KEY,ECCANG_SERVICE_ID,ECCANG_SECRET_KEY
```

> 脚本是启发式辅助，不会替代人工判断，也不会检查聊天记录/截图。

## 手动安装

### Codex（用户级，所有项目可用）

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.agents\skills" | Out-Null
Copy-Item -Recurse -Force .\secrets-api-safety "$env:USERPROFILE\.agents\skills\secrets-api-safety"
```

### DSH

把整个 `secrets-api-safety` 文件夹复制到 DSH skills 目录（本机实测 DSH 从 `%USERPROFILE%\.dsh\skills\<name>\SKILL.md` 读取）；然后**新开一个会话**。

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.dsh\skills" | Out-Null
Copy-Item -Recurse -Force .\secrets-api-safety "$env:USERPROFILE\.dsh\skills\secrets-api-safety"
Get-ChildItem "$env:USERPROFILE\.dsh\skills\secrets-api-safety" -Recurse -File | Select-Object FullName
```

### 团队仓库共享

```powershell
New-Item -ItemType Directory -Force .agents\skills | Out-Null
Copy-Item -Recurse -Force .\secrets-api-safety .agents\skills\secrets-api-safety
```

> 有些旧版 Codex 资料写 `~/.codex/skills`；如果 `~/.agents/skills` 没识别到，按你当前 Codex 版本的 skills 文档/选择器核对。文件夹名要叫 `secrets-api-safety`，里面直接是 `SKILL.md`。

## 怎么分享给同事

直接把上面的「一句话安装」命令发给同事（GitHub raw 打不开时发 jsDelivr 镜像命令），或分享本仓库。本包已脱敏，不含任何真实密钥或客户数据。用 DSH 或需要手动安装的同事，看[手动安装](#手动安装)。英文版见 [README.md](README.md)。

## 来源与边界

基于 2026 年 11–12 月工作区 `ecang-api-kit`、`ecang-web` 交付过程与 `cc-safety-net-kit` 的实际经验整理（详见 [`references/field-notes-this-project.md`](references/field-notes-this-project.md)）。已脱敏：文档中所有 API key、订单号、客户信息均为占位符。

本 skill 是软约束，不是强制拦截层；真正要防手滑仍建议同时使用 CC Safety Net，并保留人工复核。
