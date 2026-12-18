// 주제 등록 → 기획 에이전트 → 채널 작가 에이전트 → 규칙 검수 → 승인 대기열
const { isAuthed, db, log, send, body } = require('./_lib');
const { CHANNELS, plan, write, check } = require('./_agents');
const PUSH = require('./_push');

module.exports = async (req, res) => {
  if (!isAuthed(req)) return send(res, 401, { error: '로그인이 필요해요.' });
  try {
    if (req.method === 'DELETE') {
      const id = new URL(req.url, 'http://x').searchParams.get('id');
      await db('topic_delete', { id });
      return send(res, 200, { ok: true });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });
    const b = await body(req);
    let topic;
    if (b.retry_id) {
      topic = await db('topic_get', { id: b.retry_id });
      if (!topic) return send(res, 404, { error: '주제를 찾지 못했어요.' });
    } else {
      const title = String(b.title || '').trim();
      if (!title) return send(res, 400, { error: '주제를 입력해 주세요.' });
      const channels = (Array.isArray(b.channels) ? b.channels : []).filter((c) => CHANNELS[c]);
      if (!channels.length) return send(res, 400, { error: '채널을 하나 이상 골라 주세요.' });
      topic = await db('topic_add', { title, notes: b.notes || '', audience: b.audience || '', channels });
      await log('시장조사', 'info', `새 주제 접수: ${title}`, topic.id);
    }
    await db('topic_update', { id: topic.id, status: 'drafting' });

    const state = await db('state');
    const rules = state.rules || {};
    try {
      const p = await plan(topic, rules);
      await db('topic_update', { id: topic.id, plan: p });
      await log('기획', 'ok', `각도 확정: ${p.angle}${p.source === 'template' ? ' (템플릿)' : ''}`, topic.id);

      const drafts = await write(topic, p, rules, topic.channels);
      await log('작가', 'ok', `${drafts.length}개 채널 초안 작성`, topic.id);

      const rows = drafts.map((d) => ({ topic_id: topic.id, ...d, checks: check(d, rules) }));
      const bad = rows.filter((r) => r.checks.some((c) => c.level === 'bad')).length;
      await log('검수', bad ? 'warn' : 'ok', bad ? `금지 표현 ${bad}건 발견 — 승인 전 확인 필요` : '규칙 검수 통과', topic.id);

      await db('drafts_add', { drafts: rows });
      const t = await db('topic_update', { id: topic.id, status: 'queued', error: null });
      await log('승인 대기열', 'info', `${rows.length}건이 승인을 기다려요`, topic.id);
      await PUSH.notify({ title: '승인할 초안이 생겼어요', body: `「${topic.title.slice(0, 40)}」 초안 ${rows.length}개${bad ? ` · 확인 필요 ${bad}` : ''}`, url: '/' });
      return send(res, 200, { topic: t, count: rows.length });
    } catch (e) {
      await db('topic_update', { id: topic.id, status: 'failed', error: e.message.slice(0, 500) });
      await log('작가', 'error', `초안 생성 실패: ${e.message}`.slice(0, 300), topic.id);
      return send(res, 502, { error: e.message });
    }
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
};
