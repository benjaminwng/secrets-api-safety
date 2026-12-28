## 密钥与 API 凭据安全（贴进 AGENTS.md / 项目规则）

- 密钥、token、密码、cookie、私钥、含密码的连接串、webhook URL：**只在运行时从环境变量/本地 .env 读取，永不打印、不复制到对话/代码/文档/日志/截图/git**。
- 不读取 `.env`、`*.key`、`*.pem`、`.credentials*` 等凭据文件。需要确认是否已配置时只判断存在/非空，不输出内容。
- 被安全策略（如 CC Safety Net 的 `secret.basename.env`）拦截后：**立即停止，报告规则 ID，不换路径/换工具/编码绕过**。请用户本机执行配置；Agent 只提供模板或生成脚本（脚本不显示值）。
- 示例、测试、文档只用明显假值：`<YOUR_API_KEY>`、`example`、`test-secret`；真实客户数据（姓名、邮箱、地址、订单号、跟踪号）在文档/测试里一律换占位符。
- 交付含凭据的包：优先让每个人单独申请 key；必须打包现有 key 时，只带必需的凭据项 + 7z AES-256 加密文件名（`-mhe=on`），密码另走电话/当面/另一条私聊渠道，不发群、不显示在聊天记录。发完清理明文 zip 和密码文件。
- 提交前检查：`.gitignore` 覆盖 `.env*`（保留 `.env.example`）、`*.key`、`*.pem`；看 `git diff --cached`；不自动 commit/push；交付前跑 `node scripts/scan-secrets.js <目录>`。
- 怀疑泄露：先吊销/轮换 key，再清理消息/文件/历史，通知 owner，查平台审计/用量，按 `references/incident-response.md` 记录（不含密钥原文）。
