// 승인 · 반려 · 직접 수정 · AI 재작성(피드백 반영)
const { isAuthed, db, log, send, body } = require('./_lib');
const { CHANNELS, write, check } = require('./_agents');
const { scheduleDraft } = require('./publish');

module.exports = async (req, res) => {
  if (!isAuthed(req)) return send(res, 401, { error: '로그인이 필요해요.' });
  if (req.method !== 'POST') return send(res, 405, { error: 'method' });
  try {
    const b = await body(req);
    const d = await db('draft_get', { id: b.id });
    if (!d) return send(res, 404, { error: '초안을 찾지 못했어요.' });
    const label = (CHANNELS[d.channel] || {}).label || d.channel;
    const state = await db('state');
    const rules = state.rules || {};

    if (b.action === 'approve') {
      const r = await db('draft_review', { id: d.id, status: 'approved' });
      await log('승인', 'ok', `${label} 초안 승인 — 발행 팀으로 넘어가요`, d.topic_id);
      let item = null;
      try { item = await scheduleDraft(d.id, rules); } catch (e) { await log('일정', 'error', `예약 실패: ${e.message}`.slice(0, 300), d.topic_id); }
      return send(res, 200, { draft: r, schedule: item });
    }
    if (b.action === 'reject') {
      const r = await db('draft_review', { id: d.id, status: 'rejected', feedback: String(b.feedback || '') });
      await log('승인', 'warn', `${label} 초안 반려${b.feedback ? `: ${b.feedback}` : ''}`.slice(0, 300), d.topic_id);
      return send(res, 200, { draft: r });
    }
    if (b.action === 'edit') {
      const next = { ...d, title: String(b.title ?? d.title), body: String(b.body ?? d.body), hashtags: Array.isArray(b.hashtags) ? b.hashtags : d.hashtags };
      const r = await db('draft_review', { id: d.id, title: next.title, body: next.body, hashtags: next.hashtags, checks: check(next, rules) });
      await log('승인', 'info', `${label} 초안을 직접 수정했어요`, d.topic_id);
      return send(res, 200, { draft: r });
    }
    if (b.action === 'revise') {
      const feedback = String(b.feedback || '').trim();
      if (!feedback) return send(res, 400, { error: '어떻게 고칠지 적어 주세요.' });
      const topic = await db('topic_get', { id: d.topic_id });
      await db('draft_review', { id: d.id, status: 'revising', feedback });
      try {
        const [nd] = await write(topic, topic.plan || {}, rules, [d.channel], { previous: `${d.title}\n${d.body}`, feedback });
        await db('drafts_add', { drafts: [{ topic_id: d.topic_id, ...nd, checks: check(nd, rules), version: d.version + 1, parent_id: d.id }] });
        await db('draft_review', { id: d.id, status: 'superseded' });
        await log('작가', 'ok', `${label} 초안 v${d.version + 1} 재작성 (피드백 반영)`, d.topic_id);
        return send(res, 200, { ok: true });
      } catch (e) {
        await db('draft_review', { id: d.id, status: 'pending' });
        await log('작가', 'error', `재작성 실패: ${e.message}`.slice(0, 300), d.topic_id);
        return send(res, 502, { error: e.message });
      }
    }
    return send(res, 400, { error: '알 수 없는 동작이에요.' });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
};
