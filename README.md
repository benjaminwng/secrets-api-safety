# Secrets & API Safety

**English** | [简体中文](README.zh-CN.md)

An Agent Skill that keeps API keys, tokens, and other credentials out of chats, code, logs, screenshots, archives, and Git. It works with **DeepSeek Harness (DSH)**, **Codex**, and other coding agents that support `SKILL.md` (Agent Skills).

## One-line install

**Windows (PowerShell 5.1+):**

```powershell
irm https://raw.githubusercontent.com/benjaminwng/secrets-api-safety/main/install.ps1 | iex
```

**macOS / Linux (Terminal):**

```sh
curl -fsSL https://raw.githubusercontent.com/benjaminwng/secrets-api-safety/main/install.sh | bash
```

The installer puts the skill in your personal Codex skills folder (`%USERPROFILE%\.agents\skills\secrets-api-safety` on Windows; `~/.agents/skills/secrets-api-safety` on macOS/Linux). It needs neither Git nor administrator rights, and running it again updates the skill. **Open a new Codex session after installing.**

If GitHub raw is unreachable, use the jsDelivr mirror:

```powershell
# Windows
irm https://cdn.jsdelivr.net/gh/benjaminwng/secrets-api-safety@main/install.ps1 | iex
```

```sh
# macOS / Linux
curl -fsSL https://cdn.jsdelivr.net/gh/benjaminwng/secrets-api-safety@main/install.sh | bash
```

The installers only download this public repository, extract it, copy the skill into your user skills directory, and verify that `SKILL.md` exists. You can read [`install.ps1`](install.ps1) and [`install.sh`](install.sh) before running them.

> Using DSH or an older Codex build? See [Manual installation](#manual-installation). For DSH, copy the `secrets-api-safety` folder to `%USERPROFILE%\.dsh\skills\secrets-api-safety` and start a new session.

## Security policy

> API credentials belong only where they are needed at runtime—a local secrets file, environment variables, or a secrets manager. They should never enter chats, code, documentation, logs, screenshots, Git, or plaintext archives.

### The five red lines

1. **Never read, print, or copy a secret value.** Treat `.env` files, `*.key`, `*.pem`, `id_rsa`, `.credentials*`, token-bearing config files, browser cookies, and cloud credential JSON as restricted data—not ordinary files.
   - To check whether something is configured, report only whether it exists or its length. Never output the content.
   - To check whether it works, run the project's own smoke test and look only for `success:true`. Never print the secret to “verify” it.
2. **If a security policy blocks you, stop immediately.** When you get `BLOCKED … secret.basename.env` or a similar rule ID:
   - Stop. Don't switch paths or tools, don't base64-encode, split, or otherwise transform the value, and don't have another process read it for you.
   - Tell the user which rule blocked the action, what you were trying to do, and what they can run locally instead.
3. **Zero secret output.** Real values must never appear in replies, code, comments, examples, tests, docs, logs, error messages, screenshots, commits, PRs, or issues. Use obvious placeholders such as `<YOUR_API_KEY>`, `your-secret-key`, `test-secret`, or `example`. Even masked fragments like `ab****cd` are best avoided; say “configured (length N)” instead.
4. **No secrets in command-line arguments, URLs, or front-end code.** Don't put keys in `curl ...?key=...`, in `-p` command-line arguments that process lists or shell history can expose, or in browser JavaScript, `localStorage`, or QR codes. Read them from environment variables or a local config file at runtime.
5. **If a secret leaks, revoke or rotate it first.** Deleting a message, commit, or document only cleans up a copy. Until the key is revoked or rotated, the leak is still active.

### Know what you're protecting

| Type | Examples | How to handle it |
|---|---|---|
| Secret | App secrets, API keys, tokens, passwords, cookies, private keys, webhook URLs, connection strings with passwords | Never include in output; use only at runtime |
| Identifier | `app_key`, `service_id`, `client_id`, tenant ID, domain, base URL | Not a password, but don't post it publicly—and never treat it as authorization |
| Public | API documentation, endpoint paths, public certificates, sample code | Safe to discuss normally |

When in doubt, treat it as a secret. **What data you need and what you're allowed to call are separate questions: no amount of SKU or file names makes up for missing credentials.**

### How to work safely

#### Before a task — 30 seconds

- Which platforms will this task call, and which credential variables (names only) does it need?
- Where do those credentials live: a local `.env`, environment variables, a secrets manager, or an already signed-in CLI? **Reference them; don't retrieve their values.**
- What will you produce: code, docs, email, screenshots, archives, or a commit? Where could a value leak?
- If credentials are missing, name the variables and ask the user to configure them locally (`.env`, system environment variables, or a secrets manager). **Never ask the user for raw keys in chat**, and never search other projects or old history for an existing key to reuse.

#### Writing code and calling APIs

- Read credentials only at runtime from `process.env` or a local `.env`; never print them. Keep config examples to placeholders in `.env.example`.
- Log only the method, host and path without query strings, HTTP status, and duration. **Never print** `Authorization` headers, signature strings, sensitive values in `biz_content`, full URLs with tokens, or secrets in request bodies.
- In error handling, don't `console.log(err)` an entire object that may contain headers; output a redacted message instead.
- A secret in an error message, URL, front-end bundle, or screenshot counts as a leak.
- Use least-privilege credentials: read-only keys, separate test keys, IP restrictions, and individual keys per person. Revoke them immediately when someone changes roles or leaves.

#### Before sharing or delivering files

- Review the file list: are there `.env` files, `*.key` files, credential caches, or token-bearing config files? Nothing except `.env.example` belongs in the package.
- Replace real customer data (names, emails, addresses, order numbers, tracking numbers) with placeholders before sharing docs or tests.
- For SDKs and toolkits, keep `README` files to variable names and placeholders; use fake values like `test-key` in tests. **Never send a zip containing real keys as a normal attachment.**
- If you must deliver credentials, use the encrypted process below; otherwise have the user fill in `.env` on their own machine.
- Run `node scripts/scan-secrets.js <directory-to-deliver>` before delivery (read-only; it never prints secrets). Fix HIGH or CRITICAL findings before sending.
- Before screenshots, crop or redact API keys, tokens, phone numbers, emails, addresses, order numbers, and internal links. Don't capture an entire environment-variable page.

#### Git and repositories

- Add `.env`, `.env.*` (keep `!.env.example`), `*.key`, `*.pem`, `*.p12`, logs, and local credential files to `.gitignore`.
- Review `git diff --cached` before committing. Don't run `git commit` or `git push` automatically unless the user explicitly asked you to.
- Never put tokens in remote URLs, branch names, commit messages, or PR descriptions.
- **Once a secret is in Git history, it's leaked.** Revoke or rotate it first, then clean the history—and keep treating old copies as exposed.

#### When you must deliver credentials

1. Prefer not to share a common key: ask the platform admin to give the colleague a separate, least-privilege set of credentials.
2. If you must use an existing key, extract only the fields that are needed (for example `ECCANG_APP_KEY`, `ECCANG_SERVICE_ID`, `ECCANG_SECRET_KEY`, and `ECCANG_API_URL`). **Do not include** unrelated secrets such as admin or viewer password hashes.
3. Have the user run a local script that reads the original `.env` and writes the target `.env` without printing values. Afterwards, validate the format only (every line `KEY=.+`).
4. Encrypt the package: **7z + AES-256 + encrypted file names `-mhe=on`**. Use a strong random password. **Don't show the password in chat**; keep it in a separate local file and share it only by phone, in person, or through a separate private channel.
5. Verify before sending: the correct password opens the archive, and a wrong password cannot even list the file names. Send only through private chat or a restricted internal channel—never a group or the public internet.
6. Have the recipient run a smoke test to confirm the credentials work without showing the keys. After both sides are done, delete plaintext password files and unencrypted zips.
7. If you sent a plaintext zip—even a malformed one—treat it as a leak risk: delete all copies and rotate the credentials if necessary.

#### If you suspect or confirm a leak

1. **Stop** using or spreading the key. Don't call the API again just to “check whether it still works.”
2. Establish the scope: which platform, which key name, where it appeared (chat, logs, screenshots, Git, zip, cloud drive), who could see it, and for how long.
3. **Notify the owner and revoke or rotate the key in the platform console immediately.** Invalidate related tokens and sessions. Check audit logs, usage, and billing for unusual calls.
4. Remove visible copies (delete messages and files, clean history, update docs), but cleanup does not replace rotation.
5. Record the incident without the secret value: timeline, root cause, fix, and guardrails added. Follow your company's security-reporting process.

Full playbook: [`references/incident-response.md`](references/incident-response.md).

### Platform quick reference

| Platform | Common credentials | What matters most |
|---|---|---|
| ECCANG (易仓) | `ECCANG_APP_KEY`, `ECCANG_SERVICE_ID`, `ECCANG_SECRET_KEY` | The secret is used only for MD5 signing. Never print signature strings. The base URL is not a secret. Keep `.env` out of the front end and out of zips. |
| Zendesk | `ZENDESK_API_KEY`, `ZENDESK_EMAIL` | The API token is password-equivalent. Use it only on the server or in local config. |
| Feishu / Lark | app_id, app_secret, tenant/user access token | Never ship app_secret to the front end. Check document link permissions. Keep tokens out of logs. |
| DeepSeek / DSH / LLM | `*_API_KEY` environment variables, `~/.dsh/.credentials.yaml`, profile config | Never forward an entire profile or config file (it may contain auth headers or internal base URLs). Reference environment variables instead. |
| GitHub / GitLab | PAT (`ghp_…` / `github_pat_…`), SSH private keys | No tokens in remote URLs. Revoke immediately if leaked, and check the audit log. |
| Cloud / databases | AWS access keys, service-account JSON, connection strings with passwords | Prefer short-lived roles. A connection string with a password is a secret. Remove password segments from logs. |
| Chatbot webhooks | Slack / WeCom / DingTalk webhook URLs | The URL itself is a credential. Don't share it outside the group or paste it into tickets or logs. |

For storage locations, impact, and remediation, see the full [`references/platforms.md`](references/platforms.md).

### Add hard guardrails (recommended)

This skill is a behavior policy: it tells an agent what not to do. **CC Safety Net** is the enforcement layer—it blocks direct reads of `.env` and similar actions. Use both for stronger protection.

- On DSH: `npx -y cc-safety-net@latest install --deepseek-harness` (quit DSH Desktop first; requires Node 22+ and pnpm).
- If you say it is protecting you, verify with `npx cc-safety-net status` / `doctor` and look for `ready` or `Configured / Verified`.
- It is **not a sandbox**: it doesn't isolate processes or inspect network traffic. Shell tools provided by plugins (such as `ops_bash`) must be declared with `cc-safety-net rule tool add` before they are checked, and paths such as direct file writes from `run_code` do not pass through it.
- Without CC Safety Net, the red lines still apply; the skill relies on self-discipline.

### Pre-output checklist

- [ ] No real secret values in the reply, code, docs, tests, logs, or screenshots—only variable names or placeholders
- [ ] No keys in command-line arguments, URL query strings, or front-end code
- [ ] The delivery directory has no `.env`, private keys, or credential caches (unless it follows the encrypted credential process and the password was not sent in chat)
- [ ] `node scripts/scan-secrets.js <directory>` reports no HIGH findings for the delivery directory or repository (or every finding is explained)
- [ ] Customer names, emails, order numbers, tracking numbers, and similar data in examples are sanitized
- [ ] `.gitignore` covers `.env*` (keeping examples), `*.key`, and `*.pem`
- [ ] `git diff --cached` was reviewed; no `git commit` or `git push` without a request
- [ ] If credentials are missing, the user was told which variable names to configure locally—not asked to paste keys in chat
- [ ] If a security policy blocked an action, it was stopped and reported with the rule ID, not bypassed

## What's in the repository

```text
secrets-api-safety/
├─ SKILL.md                         Main instructions for the agent
├─ README.md                        English overview (this file)
├─ README.zh-CN.md                  Chinese overview
├─ .gitignore                       Keeps .env, private keys, logs, and archives out of Git
├─ install.ps1                      One-line Codex installer for Windows PowerShell
├─ install.sh                       One-line Codex installer for macOS / Linux
├─ references/
│  ├─ platforms.md                  Platform credentials, storage locations, impact, and remediation
│  ├─ incident-response.md          Incident-response SOP and reporting template
│  └─ field-notes-this-project.md   Sanitized lessons from real deliveries
├─ scripts/
│  ├─ scan-secrets.js               Read-only secret scanner (reports file:line:rule + length)
│  └─ check-env-format.js           .env format validator (shows only key names and value lengths)
└─ templates/
   ├─ env.example                   Placeholder-only .env template
   └─ AGENTS.safety.snippet.md      Short safety rules for AGENTS.md
```

- `SKILL.md` is the canonical instructions for the agent. It is written in Chinese; the security policy above is its English rendering.
- `scripts/scan-secrets.js` is read-only. It prints only the file, line, rule, and length—never the matched content. For `.env`, `*.pem`, and `*.key` files it reports only the filename without reading the content.
- `scripts/check-env-format.js` prints only key names and value lengths. It catches empty values and values that slipped onto the next line.

```powershell
# Scan a directory before sharing (read-only)
node .\secrets-api-safety\scripts\scan-secrets.js .\your-project

# Validate .env format (key names and value lengths only)
node .\secrets-api-safety\scripts\check-env-format.js .\your-project\.env --required ECCANG_APP_KEY,ECCANG_SERVICE_ID,ECCANG_SECRET_KEY
```

The scanners are heuristics. They don't replace judgment and can't inspect chats or screenshots.

## Manual installation

### Codex (user level, all projects)

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.agents\skills" | Out-Null
Copy-Item -Recurse -Force .\secrets-api-safety "$env:USERPROFILE\.agents\skills\secrets-api-safety"
```

### DSH

Copy the `secrets-api-safety` folder to `%USERPROFILE%\.dsh\skills\secrets-api-safety`, then start a new session. The skills directory is read when a session starts.

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.dsh\skills" | Out-Null
Copy-Item -Recurse -Force .\secrets-api-safety "$env:USERPROFILE\.dsh\skills\secrets-api-safety"
Get-ChildItem "$env:USERPROFILE\.dsh\skills\secrets-api-safety" -Recurse -File | Select-Object FullName
```

### Project or team repository

```powershell
New-Item -ItemType Directory -Force .agents\skills | Out-Null
Copy-Item -Recurse -Force .\secrets-api-safety .agents\skills\secrets-api-safety
```

> Some older Codex builds read `~/.codex/skills`. If `~/.agents/skills` isn't recognized, check the skills docs for your Codex version. The skill folder must be named `secrets-api-safety` and contain `SKILL.md` directly.

## Share with colleagues

Send them the one-line install command above (or the jsDelivr mirror), or share this repository. The package is sanitized and contains no real keys or customer data. For DSH or manual setup, point them to [Manual installation](#manual-installation). The Chinese version of this page is [README.zh-CN.md](README.zh-CN.md).

## Source and scope

This skill is based on real delivery work around `ecang-api-kit`, `ecang-web`, and `cc-safety-net-kit` in November–December 2026. See [`references/field-notes-this-project.md`](references/field-notes-this-project.md) for the sanitized notes. All API keys, order numbers, and customer details in the documentation are placeholders.

This skill is a soft policy, not an enforcement layer. Pair it with CC Safety Net for hard blocks, and keep human review in the loop.
