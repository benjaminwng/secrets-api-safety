#!/usr/bin/env node
'use strict';

/**
 * .env 格式检查器（只看键名和值长度，绝不打印值）。
 * 用途：检查给同事生成的 .env 有没有「KEY= 空值」「值跑到了下一行」这类问题（本项目真踩过）。
 *
 * 用法：
 *   node scripts/check-env-format.js <env-file> [--required KEY1,KEY2,...]
 * 退出码：0 格式正常；1 有问题。
 */

const fs = require('fs');
const args = process.argv.slice(2);
if (!args.length || args.includes('--help') || args.includes('-h')) {
  console.log('用法: node scripts/check-env-format.js <env-file> [--required KEY1,KEY2]');
  process.exit(args.length ? 0 : 2);
}
const file = args[0];
let required = [];
const ri = args.indexOf('--required');
if (ri >= 0 && args[ri + 1]) required = args[ri + 1].split(',').map(s => s.trim()).filter(Boolean);

if (!fs.existsSync(file)) { console.error('文件不存在: ' + file); process.exit(1); }

const buf = fs.readFileSync(file);
const text = buf.toString('utf8');
const lines = text.split(/\r?\n/);
const keys = new Map();
let problems = 0, comments = 0, blanks = 0;

if (text.charCodeAt(0) === 0xFEFF) { problems++; console.log('PROBLEM line 1: file has BOM (should be UTF-8 without BOM)'); }
if (text.includes('\uFFFD')) { problems++; console.log('PROBLEM: file contains invalid UTF-8 replacement chars'); }

lines.forEach((line, idx) => {
  const n = idx + 1;
  const t = line.trim();
  if (!t) { blanks++; return; }
  if (t.startsWith('#')) { comments++; return; }
  const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
  if (!m) {
    problems++;
    console.log(`PROBLEM line ${n}: not a KEY=VALUE line (stray value? len=${line.length})`);
    return;
  }
  const key = m[1];
  let val = m[2].trim();
  if (val.length >= 2 && ((val[0] === '"' && val[val.length - 1] === '"') || (val[0] === "'" && val[val.length - 1] === "'"))) val = val.slice(1, -1);
  if (!val) {
    problems++;
    console.log(`PROBLEM line ${n}: ${key} has EMPTY value (check for split line)`);
    return;
  }
  if (/\s/.test(val)) console.log(`WARN    line ${n}: ${key} value contains whitespace (len=${val.length})`);
  if (keys.has(key)) { problems++; console.log(`PROBLEM line ${n}: duplicate key ${key}`); }
  keys.set(key, val);
  const q = /^\s*["']/.test(m[2]) ? ' quoted' : '';
  console.log(`OK      line ${n}: ${key} valueLen=${val.length}${q}`);
});

for (const r of required) {
  if (!keys.has(r)) { problems++; console.log('PROBLEM missing required key: ' + r); }
  else if (!keys.get(r)) { problems++; console.log('PROBLEM required key empty: ' + r); }
}

console.log(`\nkeys=${keys.size} comments=${comments} blanks=${blanks} problems=${problems}`);
if (problems) { console.log('结果：有问题，请修复后再用（不要打印/贴出值内容）。'); process.exitCode = 1; }
else console.log('结果：格式正常。');
