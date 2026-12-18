const { isAuthed, db, aiAvailable, send } = require('./_lib');

module.exports = async (req, res) => {
  if (!isAuthed(req)) return send(res, 401, { error: '로그인이 필요해요.' });
  try {
    const s = await db('state');
    return send(res, 200, { ...s, ai: aiAvailable() });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
};
