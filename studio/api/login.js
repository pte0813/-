const { token, safeEq, isAuthed } = require('./_auth');

module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    return res.status(200).json({ authed: isAuthed(req), configured: !!process.env.APP_PASSWORD, aiReady: !!process.env.ANTHROPIC_API_KEY });
  }
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', 'fb_auth=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict');
    return res.status(200).json({ ok: true });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!process.env.APP_PASSWORD) return res.status(503).json({ error: '서버에 APP_PASSWORD가 설정되지 않았어요.' });
  const pw = (req.body && req.body.password) || '';
  if (!safeEq(pw, process.env.APP_PASSWORD)) {
    return res.status(401).json({ error: '비밀번호가 맞지 않아요.' });
  }
  res.setHeader('Set-Cookie', `fb_auth=${token()}; Path=/; Max-Age=${60 * 60 * 24 * 14}; HttpOnly; Secure; SameSite=Strict`);
  return res.status(200).json({ ok: true });
};
