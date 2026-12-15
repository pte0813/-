// 공유 비밀번호 세션 (환경변수 DOCBOT_PASSWORD, DOCBOT_SECRET). 둘 다 있어야 잠금이 켜져요.
const crypto = require('crypto');
const PASS = () => process.env.DOCBOT_PASSWORD || '';
const SECRET = () => process.env.DOCBOT_SECRET || '';
const locked = () => !!(PASS() && SECRET());
const mac = (v) => crypto.createHmac('sha256', SECRET()).update(v).digest('hex');
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const passOk = (p) => crypto.timingSafeEqual(sha(p), sha(PASS()));
const issue = () => { const exp = String(Date.now() + 30 * 864e5); return exp + '.' + mac(exp); };
const cookie = (req) => ((req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith('docbot_s=')) || '').slice(9);
const check = (req) => {
  if (!locked()) return true;
  const [exp, sig] = cookie(req).split('.');
  if (!exp || !sig || +exp < Date.now()) return false;
  const good = mac(exp);
  return sig.length === good.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good));
};
module.exports = { locked, passOk, issue, check };
