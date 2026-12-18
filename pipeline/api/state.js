const { isAuthed, db, db2, aiAvailable, send } = require('./_lib');

module.exports = async (req, res) => {
  if (!isAuthed(req)) return send(res, 401, { error: '로그인이 필요해요.' });
  try {
    const [s, schedule] = await Promise.all([db('state'), db2('schedule_list')]);
    const auto = !!(process.env.THREADS_ACCESS_TOKEN && process.env.THREADS_USER_ID);
    return send(res, 200, { ...s, schedule, ai: aiAvailable(), connectors: { threads: auto }, now: new Date().toISOString() });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
};
