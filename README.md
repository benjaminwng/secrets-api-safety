# secrets-api-safety skill（密钥与平台 API 防泄露）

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

装到当前用户的 Codex skills 目录，免 Git、免管理员权限，重复执行会自动覆盖更新；装完**新开一个 Codex 会话**即生效。GitHub raw 打不开时见下方「安装细节与镜像」。

## 安装细节与镜像

如果 GitHub raw 打不开，改用 jsDelivr 镜像：

```powershell
# Windows
irm https://cdn.jsdelivr.net/gh/benjaminwng/secrets-api-safety@main/install.ps1 | iex
```

```sh
# macOS / Linux
curl -fsSL https://cdn.jsdelivr.net/gh/benjaminwng/secrets-api-safety@main/install.sh | bash
```

- 安装位置：Windows 为 `%USERPROFILE%\.agents\skills\secrets-api-safety`，macOS/Linux 为 `~/.agents/skills/secrets-api-safety`。
- 不需要 Git，不需要管理员权限；重复执行会覆盖更新。
- 脚本只做：下载本仓库公开 zip → 解压 → 复制到当前用户的 skills 目录 → 校验 `SKILL.md` 存在。脚本源码是仓库里的 `install.ps1` / `install.sh`，可先查看再执行。
- 装完**新开一个 Codex 会话**即生效。极少数旧版 Codex 读 `%USERPROFILE%\.codex\skills\`（macOS/Linux 为 `~/.codex/skills/`），如果新会话识别不到，把目标改到该目录即可。

## 发给同事的群公告（可直接复制）

```text
【分享】给 Codex 装一个密钥安全 skill：secrets-api-safety
作用：防止 AI 把 API key / token / .env 写进对话、代码、文档、交付包或 git；附带只读扫描脚本和泄露处置 SOP。

Windows（PowerShell，一条命令，免 Git）：
irm https://raw.githubusercontent.com/benjaminwng/secrets-api-safety/main/install.ps1 | iex

macOS / Linux（终端）：
curl -fsSL https://raw.githubusercontent.com/benjaminwng/secrets-api-safety/main/install.sh | bash

装完新开一个 Codex 会话即生效。已脱敏，不含任何密钥。
仓库/说明：https://github.com/benjaminwng/secrets-api-safety
```

## 包里有什么

```
secrets-api-safety/
├─ SKILL.md                         主文件（agent 读这个；带触发说明）
├─ README.md                        本文件（给人看的安装/分享说明）
├─ .gitignore                       防止误提交 .env / 私钥 / 日志等本机凭据文件
├─ install.ps1                      Codex 一键安装脚本（Windows PowerShell，无需 Git）
├─ install.sh                       Codex 一键安装脚本（macOS / Linux，无需 Git）
├─ references/
│   ├─ platforms.md                 各平台凭据速查（ECCANG、Zendesk、飞书/Lark、DeepSeek/DSH、GitHub、云/DB/webhook…）
│   ├─ incident-response.md         泄露处置 SOP + 上报模板
│   └─ field-notes-this-project.md  这个 ecang 项目真实踩过的坑（脱敏）
├─ scripts/
│   ├─ scan-secrets.js              只读密钥扫描器：只报 文件:行:规则+长度，不打印密钥
│   └─ check-env-format.js          .env 格式校验：只看键名/值长度，不打印值
└─ templates/
   ├─ env.example                   占位符 .env 模板
   └─ AGENTS.safety.snippet.md      可贴进 AGENTS.md 的简明红线
```

## 从 GitHub 获取

仓库：<https://github.com/benjaminwng/secrets-api-safety>

```powershell
# 方式一：clone
git clone https://github.com/benjaminwng/secrets-api-safety.git

# 方式二：在 GitHub 页面 Code → Download ZIP，解压得到 secrets-api-safety 文件夹
```

如果不用一键脚本（例如 DSH），拿到 `secrets-api-safety` 文件夹后按下面「安装到 DSH / 手动安装到 Codex」复制到对应 skills 目录即可。

## 安装到 DeepSeek Harness（DSH）

把整个 `secrets-api-safety` 文件夹复制到用户的 DSH skills 目录（本机实测 DSH 从 `%USERPROFILE%\.dsh\skills\<name>\SKILL.md` 读取）；然后**新开一个会话**，skill 目录里就会出现它（skill 目录在会话开始时生成）。

```powershell
# 在解压后的上级目录执行（确保当前目录下有 secrets-api-safety 文件夹）
New-Item -ItemType Directory -Force "$env:USERPROFILE\.dsh\skills" | Out-Null
Copy-Item -Recurse -Force .\secrets-api-safety "$env:USERPROFILE\.dsh\skills\secrets-api-safety"
Get-ChildItem "$env:USERPROFILE\.dsh\skills\secrets-api-safety" -Recurse -File | Select-Object FullName
```

之后在会话里正常提需求，agent 会按 `description` 自动加载；也可以直接说「用 secrets-api-safety skill」。

## 手动安装到 Codex（不用脚本）

Codex 官方文档（`developers.openai.com/codex/skills`，2026-12-28 查阅）的 Skill 位置：
- 用户级：`$HOME/.agents/skills/`（Windows 即 `%USERPROFILE%\.agents\skills\`）
- 仓库级：仓库根（或 cwd 到仓库根之间目录）的 `.agents/skills/`

```powershell
# 用户级（所有项目可用）
New-Item -ItemType Directory -Force "$env:USERPROFILE\.agents\skills" | Out-Null
Copy-Item -Recurse -Force .\secrets-api-safety "$env:USERPROFILE\.agents\skills\secrets-api-safety"

# 或：团队仓库里共享（提交到 git）
New-Item -ItemType Directory -Force .agents\skills | Out-Null
Copy-Item -Recurse -Force .\secrets-api-safety .agents\skills\secrets-api-safety
```

> 有些旧版 Codex 资料写 `~/.codex/skills`；如果 `~/.agents/skills` 没识别到，按你当前 Codex 版本的 skills 文档/选择器核对。文件夹名要叫 `secrets-api-safety`，里面直接是 `SKILL.md`。

其他支持 Agent Skills 的工具（如 Claude Code `~/.claude/skills/`）按各自文档放到 skills 目录即可；核心 `SKILL.md` 是通用的。

## 和 CC Safety Net 的关系（建议一起用）

本 skill 是**行为规则**（教 agent 不该做什么），CC Safety Net 是**硬拦截**（真去读 `.env` 会被拦）。建议同时装：

- 配套的 `cc-safety-net-kit`（策略 JSON + README，可向发包人索取；不含凭据）：DSH 里 `npx -y cc-safety-net@latest install --deepseek-harness`（先退出 DSH Desktop；需 Node >=22 + pnpm）。
- 用 `npx cc-safety-net status` / `doctor` 确认 `ready` / `Configured / Verified` 后再信它。

## 两个小脚本（给 agent 或自己用）

```powershell
# 提交/外发前扫描一个目录（只读；只输出命中位置+规则，不打印内容）
node .\secrets-api-safety\scripts\scan-secrets.js .\你的项目目录

# 检查 .env 格式（只看 key 名和值长度，不打印值）
node .\secrets-api-safety\scripts\check-env-format.js .\你的项目\.env --required ECCANG_APP_KEY,ECCANG_SERVICE_ID,ECCANG_SECRET_KEY
```

> 脚本是启发式辅助；不会替代人工判断，也不会检查聊天记录/截图。

## 怎么分享给同事

- 最省事：直接把上面「发给同事的群公告」整段发给同事，或只发「一句话安装」里对应系统的那条命令。
- 把整个 `secrets-api-safety` 文件夹打 zip 发给他（里面**没有**任何密钥、没有个人信息，可直接发飞书/邮件）。
- 对方解压后按上面「安装到 DSH / 手动安装到 Codex」复制到对应目录，新开会话即可。
- 团队共同的仓库可直接把 `.agents/skills/secrets-api-safety` 提交到仓库，大家自动有。

## 来源

基于 2026-11/12 这个工作区 `ecang-api-kit`、`ecang-web` 交付过程与 `cc-safety-net-kit` 的实际经验整理（详见 `references/field-notes-this-project.md`）。已脱敏：文档中所有 API key、订单号、客户信息均为占位符。
