const { COOKIE, token, safeEq, send, body } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method === 'DELETE') {
    res.setHeader('set-cookie', `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
    return send(res, 200, { ok: true });
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  if (!process.env.APP_PASSWORD) return send(res, 503, { error: '서버에 APP_PASSWORD가 설정되지 않았어요.' });
  const { password } = await body(req);
  if (!password || !safeEq(password, process.env.APP_PASSWORD)) {
    await new Promise((r) => setTimeout(r, 800));
    return send(res, 401, { error: '비밀번호가 맞지 않아요.' });
  }
  res.setHeader('set-cookie', `${COOKIE}=${token()}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`);
  return send(res, 200, { ok: true });
};
