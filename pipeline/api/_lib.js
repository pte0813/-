// 공용: 인증 쿠키, DB 호출(Supabase RPC), AI 호출, JSON 응답 도우미
const crypto = require('crypto');

const COOKIE = 'fbp_auth';

function token() {
  return crypto.createHmac('sha256', process.env.APP_PASSWORD || '').update('flowboard-pipeline-v1').digest('hex');
}
function cookies(req) {
  const out = {};
  String(req.headers.cookie || '').split(';').forEach((p) => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}
function safeEq(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function isAuthed(req) {
  if (!process.env.APP_PASSWORD) return false;
  const c = cookies(req)[COOKIE];
  return !!c && safeEq(c, token());
}

async function db(op, payload = {}) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_KEY, t = process.env.FB_DB_TOKEN;
  if (!url || !key || !t) throw new Error('DB 환경변수(SUPABASE_URL, SUPABASE_KEY, FB_DB_TOKEN)가 없어요.');
  const r = await fetch(`${url}/rest/v1/rpc/fb_call`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: key, authorization: `Bearer ${key}` },
    body: JSON.stringify({ p_token: t, p_op: op, p_payload: payload }),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`DB 오류(${r.status}): ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

// 발행 일정용 RPC (fb_call2)
// 공통 RPC 호출 (함수 이름 지정)
async function rpcCall(fn, op, payload = {}) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_KEY, t = process.env.FB_DB_TOKEN;
  if (!url || !key || !t) throw new Error('DB 환경변수가 없어요.');
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: key, authorization: `Bearer ${key}` }, body: JSON.stringify({ p_token: t, p_op: op, p_payload: payload }) });
  const text = await r.text();
  if (!r.ok) throw new Error(`DB 오류(${r.status}): ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

// 이메일 팀용 RPC (fb_mail)
async function dbm(op, payload = {}) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_KEY, t = process.env.FB_DB_TOKEN;
  if (!url || !key || !t) throw new Error('DB 환경변수가 없어요.');
  const r = await fetch(`${url}/rest/v1/rpc/fb_mail`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: key, authorization: `Bearer ${key}` },
    body: JSON.stringify({ p_token: t, p_op: op, p_payload: payload }),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`DB 오류(${r.status}): ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

async function db2(op, payload = {}) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_KEY, t = process.env.FB_DB_TOKEN;
  if (!url || !key || !t) throw new Error('DB 환경변수가 없어요.');
  const r = await fetch(`${url}/rest/v1/rpc/fb_call2`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', apikey: key, authorization: `Bearer ${key}` },
    body: JSON.stringify({ p_token: t, p_op: op, p_payload: payload }),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(`DB 오류(${r.status}): ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

async function log(agent, kind, message, ref_id) {
  try { await db('event_add', { agent, kind, message, ref_id }); } catch (_) { /* 기록 실패는 흐름을 막지 않음 */ }
}

function aiAvailable() {
  return !!(process.env.AI_GATEWAY_API_KEY || process.env.ANTHROPIC_API_KEY);
}

// AI 호출: Vercel AI Gateway(OpenAI 호환) 우선, 없으면 Anthropic API 직접
async function ai(system, user, maxTokens = 2500) {
  if (process.env.AI_GATEWAY_API_KEY) {
    const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.AI_GATEWAY_API_KEY}` },
      body: JSON.stringify({
        model: process.env.AI_MODEL || 'anthropic/claude-haiku-4.5',
        max_tokens: maxTokens,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`AI 호출 실패(${r.status}): ${(j.error && (j.error.message || j.error)) || ''}`.slice(0, 300));
    return (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
  }
  if (process.env.ANTHROPIC_API_KEY) {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-haiku-4-5', max_tokens: maxTokens, system, messages: [{ role: 'user', content: user }] }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`AI 호출 실패(${r.status}): ${(j.error && j.error.message) || ''}`.slice(0, 300));
    return (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
  }
  throw new Error('AI 키가 없어요.');
}

function extractJson(text) {
  const s = text.indexOf('{'), e = text.lastIndexOf('}');
  if (s < 0 || e < s) throw new Error('AI 응답에서 JSON을 찾지 못했어요.');
  return JSON.parse(text.slice(s, e + 1));
}

async function body(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (_) { return {}; } }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch (_) { return {}; }
}

function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(data));
}

function siteUrl(req) {
  const fixed = process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  return (fixed || `https://${req.headers.host}`).replace(/\/$/, '');
}

module.exports = { siteUrl, COOKIE, token, safeEq, isAuthed, db, db2, dbm, rpcCall, log, ai, aiAvailable, extractJson, body, send };
