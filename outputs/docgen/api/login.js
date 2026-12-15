const A = require('./_auth');
module.exports = async (req, res) => {
  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', 'docbot_s=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax');
    return res.status(200).json({ ok: true });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!A.locked()) return res.status(200).json({ ok: true, locked: false });
  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = {}; } }
  if (!b || typeof b.password !== 'string' || !A.passOk(b.password)) {
    await new Promise(r => setTimeout(r, 800));
    return res.status(401).json({ error: '비밀번호가 맞지 않아요.' });
  }
  res.setHeader('Set-Cookie', `docbot_s=${A.issue()}; Path=/; Max-Age=${30 * 86400}; HttpOnly; Secure; SameSite=Lax`);
  res.status(200).json({ ok: true });
};
