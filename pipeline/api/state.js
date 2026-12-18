// 상태 조회(GET) + 브랜드 규칙 저장(POST, /api/rules 로도 접근)
const { isAuthed, db, db2, aiAvailable, log, send, body } = require('./_lib');

module.exports = async (req, res) => {
  if (!isAuthed(req)) return send(res, 401, { error: '로그인이 필요해요.' });
  try {
    if (req.method === 'POST') {
      const b = await body(req);
      const rules = await db('rules_save', { brand_name: b.brand_name, brand_tone: b.brand_tone, forbidden: b.forbidden, audience: b.audience });
      await log('규칙', 'info', '브랜드 규칙을 수정했어요');
      return send(res, 200, { rules });
    }
    const [s, schedule] = await Promise.all([db('state'), db2('schedule_list')]);
    const auto = !!(process.env.THREADS_ACCESS_TOKEN && process.env.THREADS_USER_ID);
    return send(res, 200, { ...s, schedule, ai: aiAvailable(), connectors: { threads: auto }, now: new Date().toISOString() });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
};
