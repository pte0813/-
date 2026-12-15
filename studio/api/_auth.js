const crypto = require('crypto');

function token() {
  const pw = process.env.APP_PASSWORD || '';
  return crypto.createHmac('sha256', pw).update('flowboard-studio-v1').digest('hex');
}
function parseCookies(req) {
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
  const c = parseCookies(req).fb_auth;
  return !!c && safeEq(c, token());
}
module.exports = { token, safeEq, isAuthed };
