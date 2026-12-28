# 本对话 / ecang 项目踩过的真实坑（已脱敏，作为 skill 的来源）

> 都是「工作里真的发生过」的事，不是理论。给同事看最有说服力。

## 1. Agent 想读 `.env` 提取凭据 → 被安全策略拦截

- 背景：`ecang-web/.env` 里有易仓 `ECCANG_APP_KEY / ECCANG_SERVICE_ID / ECCANG_SECRET_KEY / ECCANG_API_URL`。
- 做法：Agent 试图用 PowerShell/`node -e` 读取该文件发给同事的 kit → 返回
  `BLOCKED by CC Safety Net … Rule: secret.basename.env … Access to a sensitive path is not allowed`。
- 正确应对：**不重试、不换路径**。改为给用户一个本地脚本 `make-colleague-env.ps1` / `.cmd`，由用户在本人机器上运行：
  从 `ecang-web/.env` 只挑出 4 个 `ECCANG_*` 变量写到 `ecang-api-kit/.env` 并重新打包，输出不显示值。
- 学到的规则：`.env` 类路径是硬禁区；Agent 可以准备脚本/模板，但不能代读代填。
- 注意：后来我们把 `.env.example` 直接写在 kit 里（占位符），这是允许的；`policy` / 规则不拦占位模板，但不要往里写真值。

## 2. PowerShell 写出「看似成功」的坏 `.env`

- 现象：脚本打印 `credential lines written: 4`，但 `node examples/smoke-test.js` 报「缺少易仓凭据」。
- 根因：PowerShell 里数组写法
  `'ECCANG_APP_KEY=' + $got['ECCANG_APP_KEY'],`（行尾逗号 + `+` 的优先级）把键名和值拆成两个数组元素，
  生成的 `.env` 是 `ECCANG_APP_KEY=` 空值一行、值单独一行。
- 修复：用字符串插值 `"ECCANG_APP_KEY=$($got['ECCANG_APP_KEY'])"`，并加**格式自检**：每行必须匹配 `^KEY=.+$`。
- 可复用教训：
  - 「脚本没报错」≠「文件对了」；要读回 shape 验证：行数、每行 `KEY=value`、值长度>0。
  - 诊断只打印 key 名、值长度、是否带引号/空格，**绝不打印值**。当时诊断脚本打印了错位值行的前 14 个字符（虽然之后已改成只打印非键行长度），这是反面教材——不要这样做。
  - PowerShell 5.1 默认按 ANSI 读无 BOM 的 `.ps1`，中文注释/字符串曾导致解析错误；凭据脚本用 ASCII 消息或存 UTF-8 with BOM。

## 3. 交付 ZIP 里带不带 `.env`、怎么给

- 第一版 kit `ecang-api-kit` 故意不含 `.env`（只有 `.env.example`），同事跑起来报缺凭据。
- 用户要求放入「他需要的东西」后：
  - 先生成了**带真实 `.env` 的 zip** `ecang-api-kit-for-colleague-with-env.zip`（38,960 字节）。
  - 随后按安全要求把它**再加密成 7z**：`7zr a ... -t7z -mx=9 -mhe=on -p<随机密码>`，
    密码 24 位随机、**只在本地文件 `colleague-7z-password.txt`**，不在聊天里显示；建议电话/当面/另一条私聊告诉对方。
  - 验证：正确密码 `t` 通过；错误密码列目录失败、看不到内部文件名（`-mhe=on` 生效）。
- 教训：
  - 含真实密钥的 zip 属于敏感文件，不能当普通附件发群/公开；
  - 旧版坏 `.env` 的 zip 虽然不能用，但里面仍可能残留密钥文本 → 也要当泄露物处理/作废；
  - 明文 zip 仍在磁盘上（`*-with-env.zip`）以及 kit 目录的 `.env` 仍在 → 发送完应清理或限制访问；
  - 发完删本地密码文件；最好让同事只在受控渠道收。

## 4. 文档/测试里一开始带着真实客户数据

- 写文档和单测时曾直接用了真实案例：买家姓名、订单号、RMA 单号、跟踪号、SKU 等。
- 外发前把文档/示例/测试统一替换为明显占位符：`Test Buyer`、`9000000000001`、`RETURN-TRACK-001`、`SKU-BIKE-01`、`RMA99000000001` 等；再检查确认没有残留真实值。
- 教训：**API 响应里的业务数据（姓名/邮箱/地址/订单/跟踪号）也是敏感信息**，不只是 key；测试数据必须全是造的；写案例统一先去标识化。
- 相关：`ecang` 的 API 返回包含买家姓名、邮箱、订单号；RMA 备注里也有客户/工单信息。

## 5. 打印「已打码」的密钥也不是好习惯

- 早期冒烟脚本打印了 `app_key: 6f****4e  service_id: ED****1X  secret_key: 8f****31`（只露头尾 2 位）。
- 更好：只说 `app_key configured: true (len=…)`，不要回显任何字符；截图/终端录制可能外流，打码并不等于安全。
- 同理：错误信息里不要带原始响应里可能的密钥字段。

## 6. 工作流层面（本对话）

- 交付含凭据的包前先跑 `npm test`（离线/假值）→ 用户填好 `.env` → 跑 `node examples/smoke-test.js`（只看 success，不看密钥）→ 再交付。
- 用户说 `npm run smoke` 被 PowerShell `ExecutionPolicy` 拦（`npm.ps1` 不可运行）时，不是安全问题，直接 `node examples/smoke-test.js`。
- `README` 写「自动读同目录 `.env`」但代码没实现，后来补上 `createClientFromEnv()` 默认读 `path.join(__dirname, '.env')`。文档承诺要在真机验证。
- 凭据的「有」和「对」是两回事：有 4 行不代表值在正确位置；必须 smoke test 验证。

## 7. CC Safety Net 本机实际证据（2026-12 审计）

- 近 30 天 19 次 deny：`secret.basename.env` 13、`analysis.strict-unparseable` 4、`powershell.remove-item-recursive-force-outside-cwd` 1、`secret.ext-pattern.key` 1。
- 测试/诊断命令里如果命令行文本出现敏感路径字面量（例如带 `.env` 的 Test-Path），也会被拦；不要为了"验证文件存在"去写这些字面量。
- 同一规则也会拦「自己用 grep 搜索规则名/敏感模式」的某些命令；遇到就换不读内容的验证方式（例如目录枚举只看文件名、端口监听、匿名请求返回 401）。
