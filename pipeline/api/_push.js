// 웹 푸시 (의존성 없이): VAPID(ES256) 서명 + 빈 본문 푸시 → 서비스워커가 /api/hub?pulse=1 로 내용을 받아 알림 표시
const crypto = require('crypto');
const { rpcCall } = require('./_lib');

const b64u = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');

// 알려진 푸시 서비스로만 보냄 (임의 주소로 서버가 요청을 보내지 않도록)
const ALLOWED = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/, /\.push\.apple\.com$/, /\.notify\.windows\.com$/];
function allowedEndpoint(url) {
  try { const u = new URL(url); return u.protocol === 'https:' && ALLOWED.some((re) => re.test(u.hostname)); } catch (_) { return false; }
}

function ready() { return !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY); }
function privateKey() {
  const pub = unb64u(process.env.VAPID_PUBLIC_KEY); // 65바이트: 0x04 + x(32) + y(32)
  return crypto.createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: process.env.VAPID_PRIVATE_KEY, x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) } });
}
function vapidJwt(endpoint) {
  const aud = new URL(endpoint).origin;
  const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const body = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: process.env.VAPID_SUBJECT || (process.env.MAIL_TEST_TO ? `mailto:${process.env.MAIL_TEST_TO}` : 'mailto:admin@example.com') }));
  const sig = crypto.sign('sha256', Buffer.from(`${head}.${body}`), { key: privateKey(), dsaEncoding: 'ieee-p1363' });
  return `${head}.${body}.${b64u(sig)}`;
}

async function sendOne(sub) {
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: { TTL: '86400', Urgency: 'high', 'Content-Length': '0', Authorization: `vapid t=${vapidJwt(sub.endpoint)}, k=${process.env.VAPID_PUBLIC_KEY}` },
  });
  return r.status;
}

// msg: { title, body, url } — 마지막 알림 내용을 저장해 두고, 등록된 기기에 신호를 보냄
async function notify(msg, { timeoutMs = 4000 } = {}) {
  if (!ready()) return { sent: 0, skipped: 'no-keys' };
  const work = (async () => {
    await rpcCall('fb_more', 'push_last_set', { msg: { ...msg, at: new Date().toISOString() } });
    const subs = await rpcCall('fb_more', 'push_list');
    let sent = 0, removed = 0;
    await Promise.all(subs.map(async (s) => {
      if (!allowedEndpoint(s.endpoint)) { await rpcCall('fb_more', 'push_del', { id: s.id }); removed++; return; }
      try {
        const code = await sendOne(s);
        if (code === 404 || code === 410) { await rpcCall('fb_more', 'push_del', { id: s.id }); removed++; }
        else if (code >= 200 && code < 300) { sent++; await rpcCall('fb_more', 'push_ok', { id: s.id }); }
      } catch (_) { /* 한 기기 실패는 무시 */ }
    }));
    return { sent, removed, devices: subs.length };
  })();
  return Promise.race([work, new Promise((r) => setTimeout(() => r({ sent: 0, timeout: true }), timeoutMs))]).catch(() => ({ sent: 0, error: true }));
}

module.exports = { notify, allowedEndpoint, ready, vapidJwt, b64u };
