const { isAuthed, db, log, send, body } = require('./_lib');

module.exports = async (req, res) => {
  if (!isAuthed(req)) return send(res, 401, { error: '로그인이 필요해요.' });
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  try {
    const b = await body(req);
    const rules = await db('rules_save', { brand_name: b.brand_name, brand_tone: b.brand_tone, forbidden: b.forbidden, audience: b.audience });
    await log('운영', 'info', '브랜드 규칙을 수정했어요');
    return send(res, 200, { rules });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
};
