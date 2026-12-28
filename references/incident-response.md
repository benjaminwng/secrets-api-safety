# 密钥 / API 泄露处置手册（Incident Response）

> 适用：发现密钥、token、cookie、连接串或含它们的文件/截图出现在不该出现的地方（聊天、群、邮件、git、网盘、工单、日志、截图、交付 zip）。
> 原则：**先止血（吊销/轮换），再清理，最后复盘**。不要在聊天里贴泄露的密钥原文。

## 0. 黄金 10 分钟

1. **停止传播**：撤回/删除消息（若平台支持）、删除公开文件/停止分享链接、让 Agent 停止使用该 key。不要截图转发"留证"时把密钥截进去。
2. **记下清单**（只记非敏感信息）：平台、key/token 的名称（不是值）、泄露载体、时间、可见范围。
3. **通知**：key 的 owner + 直属主管/IT 安全（按公司流程）；说清影响与已做动作，不贴值。
4. **吊销/轮换**：在对应平台后台 revoke / reset / regenerate。**假设已泄露的 key 永远不再可信**。
5. **检查滥用**：平台审计日志、API 用量/账单、异常登录、近期变更；与正常基线对比。
6. **清理副本**：删除文件/消息、清理 git 历史、更新文档/模板；通知拿到副本的人删掉并重发新 key。
7. **复盘**：根因、为什么没被拦住、补哪条规则（.gitignore/扫描器/权限/流程）。

> 顺序不要反：先把 `git rm` 或删消息做了却不轮换 —— key 已经被人看过/缓存过，等于没处理。

## 1. 各载体怎么处理

| 泄露载体 | 立即做 | 注意 |
|---|---|---|
| 飞书/微信/群聊的文本或文件 | 撤回/删除消息；通知群管理员；轮换 key | 截图/转发/机器人历史可能仍有副本 |
| 邮件 | 尝试撤回；通知收件人删；轮换 | 邮件网关/归档可能已保存 |
| git 仓库（含历史） | 先轮换；再考虑 rewrite 历史（`git filter-repo` 等）并 force push 内部远端；提交到公开站则视为全网可见 | 历史清理不能替代轮换；通知所有 clone 的人重新 clone |
| 公开网页/截图/文档链接 | 撤销分享链接/改权限/删除；平台搜索缓存可能仍在 → 轮换 | 飞书链接权限、GitHub gist 等 |
| 日志/监控/报错平台 | 删除或脱敏后；轮换 | 先确认保留期/可访问范围 |
| 交付的 zip/7z/压缩包 | 删除所有副本；轮换；检查是否加密且密码没一同泄露 | 含密钥的明文 zip 即使格式坏了也算泄露 |
| 本机文件被不信任的人拿到 | 轮换所有该文件里的 key | 检查其他同文件凭据 |

## 2. 各平台止损入口（按实际账号权限）

- 易仓 ECCANG：让管理员在易仓开放平台重置 `secret_key`/`app_key`、检查接口调用日志、收敛服务权限（只读）。
- Zendesk：Admin Center → API tokens 撤销；改管理员密码；检查 audit log。
- 飞书/Lark：开放平台重置 `app_secret`；撤销应用 token/刷新 token、重新授权；检查应用可用范围。
- DeepSeek / OpenAI / Anthropic 等：控制台 → API keys → revoke/rotate；查看 usage 是否异常。
- GitHub：Settings → Developer settings → Personal access tokens → Revoke；查 audit log 与 repo 权限。
- AWS/GCP/Azure：禁用 access key / 删除 service account key；查 CloudTrail/审计日志；轮换并最小权限。
- 数据库：改密码、踢掉旧会话、查慢日志/连接来源。
- Webhook：删除旧 webhook 并新建（旧 URL 作废）。

## 3. 轮换后要做的验证

- 旧 key 已失效：平台后台能看到 Revoked/Disabled；再用旧 key 调用应失败（不要真的用旧 key 调生产，可看状态即可）。
- 新 key 只写进本机 `.env` / 密钥管理器，不经过聊天/git；更新后跑一次 smoke test（成功只看 `success:true`）。
- 相关服务/同事都换成新 key；确认旧 key 的副本已删除或至少不可被未授权访问。
- 如登录态泄露：强制重登/退出所有会话，重置密码+MFA。

## 4. 上报记录模板（不写密钥原文）

```
【标题】<平台> API 凭据疑似泄露 — <日期>
【发现时间】YYYY-MM-DD HH:MM
【平台/凭据名】例如 ECCANG_SECRET_KEY（只写名称，不写值）
【泄露载体】群聊消息 / git 提交 abc123 / 交付 zip / 截图 / 日志
【暴露范围】谁可能看到、多少条记录、duration
【已采取措施】撤回消息 <时间>；已通知 owner；已在平台 revoke；新 key 已生效
【滥用检查】审计日志/用量正常或异常（摘要）
【根因】例如：把含 `.env` 的 zip 当普通附件发群
【改进】已加 .gitignore / 用 CC Safety Net / 改为加密交付 / 培训
```

## 5. 防止再犯（检查这些）

- [ ] 所有 `.env`/key 文件加入 `.gitignore`、不进 zip 交付
- [ ] 交付前跑 `node scripts/scan-secrets.js <dir>`
- [ ] 安装 CC Safety Net 并用 `status` / `doctor` 确认真正生效
- [ ] 每个同事用独立 key、最小权限；离职/换岗回收
- [ ] 密钥只通过受控渠道发：加密压缩包 + 密码另走一条渠道
- [ ] 定期轮换（公司策略允许下）并保留最后使用记录
- [ ] 输出模板/提示词写进团队 AGENTS.md（见 templates/AGENTS.safety.snippet.md）
