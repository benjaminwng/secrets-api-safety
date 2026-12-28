#!/usr/bin/env node
'use strict';

/**
 * 只读「密钥泄露」扫描器。
 *  - 只输出：文件路径:行号 + 规则名 + 命中长度；绝不打印命中的内容。
 *  - 遇到 .env / *.key / *.pem 等敏感文件本身只报告文件名，不读取内容。
 *  - 这是启发式扫描，不保证 100% 发现；用于提交/外发前的最后一道自检。
 *
 * 用法：
 *   node scripts/scan-secrets.js [paths...] [--json] [--include-examples] [--no-fail]
 * 不传 paths 时扫当前目录。
 * 退出码：有发现且没加 --no-fail → 1；否则 0。
 */

const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const opts = { json: false, includeExamples: false, noFail: false, maxFileBytes: 2 * 1024 * 1024, maxFiles: 20000 };
const roots = [];
for (const a of args) {
  if (a === '--json') opts.json = true;
  else if (a === '--include-examples') opts.includeExamples = true;
  else if (a === '--no-fail') opts.noFail = true;
  else if (a === '--help' || a === '-h') {
    console.log('用法: node scripts/scan-secrets.js [paths...] [--json] [--include-examples] [--no-fail]');
    process.exit(0);
  } else if (a.startsWith('--')) {
    console.error('未知参数: ' + a);
    process.exit(2);
  } else roots.push(a);
}
if (!roots.length) roots.push('.');

const SKIP_DIRS = new Set(['node_modules', '.git', '.hg', '.svn', '.venv', 'venv', '__pycache__', '.next', '.nuxt', '.cache']);
const SENSITIVE_FILE_RE = [
  /^\.env(?:\..+)?$/i,
  /\.(?:pem|key|p12|pfx|jks|keystore)$/i,
  /^id_(?:rsa|dsa|ecdsa|ed25519)$/i,
  /^\.?(?:credentials|secrets?)(?:\.[A-Za-z0-9]+)?$/i,
  /^\.npmrc$/i,
  /^\.pypirc$/i,
];
const EXAMPLE_RE = /(?:^|[._-])(?:example|sample|template|placeholder|dist)(?:$|[._-])/i;

const RULES = [
  { id: 'private-key-block', severity: 'high', re: /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/ },
  { id: 'aws-access-key-id', severity: 'high', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { id: 'github-token', severity: 'high', re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b/ },
  { id: 'github-fine-grained-pat', severity: 'high', re: /\bgithub_pat_[A-Za-z0-9_]{40,}\b/ },
  { id: 'openai-style-key', severity: 'high', re: /\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,}\b/ },
  { id: 'slack-token', severity: 'high', re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { id: 'google-api-key', severity: 'high', re: /\bAIza[0-9A-Za-z\-_]{30,}\b/ },
  { id: 'stripe-live-key', severity: 'high', re: /\b(?:sk|rk)_live_[0-9A-Za-z]{16,}\b/ },
  { id: 'jwt', severity: 'medium', re: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/ },
  { id: 'bearer-token', severity: 'high', re: /\bBearer\s+[A-Za-z0-9._~+\/=-]{20,}/i },
  { id: 'slack-webhook', severity: 'high', re: /https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9_\/-]{20,}/ },
  // 通用 KEY/SECRET/TOKEN/PASSWORD 赋值：需要值看起来不像占位符
  { id: 'generic-secret-assignment', severity: 'medium', re: /\b([A-Za-z_][A-Za-z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD|PASSWD|PWD|COOKIE|CREDENTIAL)[A-Za-z0-9_]*)\s*[:=]\s*["']?([^\s"'`,;}]{8,})/i, valueGroup: 2 },
];

function looksPlaceholder(v) {
  const s = String(v).trim().replace(/^['"]|['"]$/g, '');
  if (s.length < 8) return true;
  if (/[<>]/.test(s)) return true;
  if (/^\$[\({%]/.test(s)) return true;
  if (/^(?:true|false|null|undefined)$/i.test(s)) return true;
  // 代码里的属性访问/变量引用，例如 o.appKey / this.secretKey
  if (/^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)+$/.test(s)) return true;
  if (/(?:example|sample|placeholder|replace|change|dummy|fake|test|xxxx|\*{3,}|\.\.\.|todo|redacted|your[-_]|secret-key|api-key|your$)/i.test(s)) return true;
  if (/\$\{|\$\(|process\.env|import\.meta\.env/i.test(s)) return true;
  // 文档里的签名拼接示例（形如 a=b&c=d&e=f）——不是真实凭据
  if (s.split('&').length >= 3 && s.includes('=')) return true;
  return false;
}

const findings = [];
let filesScanned = 0;
const warnings = [];

function add(rel, line, rule, severity, len) {
  findings.push({ path: rel, line, rule, severity, length: len || 0 });
}

function scanText(rel, text) {
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line || line.length > 100000) continue;
    if (line.includes('scan-secrets-ignore')) continue; // 显式声明为示例：行内加此注释即跳过
    for (const rule of RULES) {
      const m = line.match(rule.re);
      if (!m) continue;
      if (rule.valueGroup) {
        if (looksPlaceholder(m[rule.valueGroup])) continue;
      } else if (looksPlaceholder(m[0])) continue;
      add(rel, i + 1, rule.id, rule.severity, m[0].length);
      break; // 一行只报第一条命中的规则
    }
  }
}

function scanFile(p, base) {
  if (filesScanned >= opts.maxFiles) {
    if (!warnings.includes('max-files')) { warnings.push('max-files'); warnings.push('达到文件数上限 ' + opts.maxFiles + '，剩余文件未扫描'); }
    return;
  }
  let st;
  try { st = fs.lstatSync(p); } catch (e) { warnings.push('无法访问: ' + p + ' (' + e.code + ')'); return; }
  if (st.isSymbolicLink()) return;
  if (st.size > opts.maxFileBytes) { warnings.push('跳过过大文件: ' + p + ' (' + st.size + ' bytes)'); return; }
  filesScanned++;
  const rel = path.relative(process.cwd(), p) || p;

  const isExample = EXAMPLE_RE.test(base);
  if (!isExample && SENSITIVE_FILE_RE.some(re => re.test(base))) {
    add(rel, 0, 'secret-file', 'high', 0); // 只报文件名，绝不读内容
    return;
  }
  let buf;
  try { buf = fs.readFileSync(p); } catch (e) { warnings.push('读取失败: ' + p + ' (' + e.code + ')'); return; }
  // 二进制跳过（只看前 8192 字节有没有 NUL）
  const head = buf.subarray(0, Math.min(buf.length, 8192));
  if (head.includes(0)) return;
  let text;
  try { text = buf.toString('utf8'); } catch (e) { return; }
  if (text.includes('\uFFFD')) { /* 可能是二进制/非 UTF8，仍按可读文本扫 */ }
  scanText(rel, text);
}

function walk(p) {
  let st;
  try { st = fs.lstatSync(p); } catch (e) { warnings.push('无法访问: ' + p); return; }
  if (st.isSymbolicLink()) return;
  if (st.isDirectory()) {
    let entries = [];
    try { entries = fs.readdirSync(p, { withFileTypes: true }); } catch (e) { warnings.push('无法读取目录: ' + p); return; }
    for (const ent of entries) {
      if (SKIP_DIRS.has(ent.name)) continue;
      walk(path.join(p, ent.name));
    }
  } else if (st.isFile()) {
    scanFile(p, path.basename(p));
  }
}

for (const r of roots) {
  if (!fs.existsSync(r)) { console.error('路径不存在: ' + r); process.exitCode = 2; continue; }
  walk(r);
}

findings.sort((a, b) => a.path.localeCompare(b.path) || a.line - b.line || a.rule.localeCompare(b.rule));

if (opts.json) {
  console.log(JSON.stringify({ scanned: filesScanned, findings, warnings }, null, 2));
} else {
  for (const f of findings) {
    console.log(`${f.severity.toUpperCase().padEnd(6)} ${f.path}${f.line ? ':' + f.line : ''}  ${f.rule}${f.length ? ' (len ' + f.length + ')' : ''}`);
  }
  for (const w of warnings) console.log('NOTE   ' + w);
  console.log(`\n已扫描 ${filesScanned} 个文件；发现 ${findings.length} 处疑似密钥。`);
  if (!findings.length) console.log('未发现明显密钥（启发式扫描，不能保证 100% 覆盖）。');
  else console.log('输出故意不包含命中的内容；请打开对应文件/行确认并移除真实密钥（勿粘贴到群里）。');
  console.log('提醒：本工具只看常见模式；AI 回复里的明文、截图、聊天记录等不在扫描范围内。');
}
if (findings.length && !opts.noFail) process.exitCode = 1;
