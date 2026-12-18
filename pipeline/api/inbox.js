// 문의함 API (로그인 필요): 목록·요약(GET), 수집·답변·상담 연결·보고(POST)
const { isAuthed, rpcCall, log, send, body } = require('./_lib');
const C = require('./_cs');
const M = require('./_mail');

const cs = (op, p) => rpcCall('fb_cs', op, p);
const CH = { instagram: '인스타그램', threads: '스레드', blog: '블로그', youtube: '유튜브', form: '문의 폼', email: '메일', etc: '기타' };

async function emailReply(item, text, faq) {
  if (!process.env.RESEND_API_KEY) throw new Error('RESEND_API_KEY가 없어요.');
  const live = M.MODE() === 'live';
  const to = live ? item.contact.trim() : process.env.MAIL_TEST_TO;
  if (!to) throw new Error('받는 주소가 없어요.');
  const brand = faq.brand_name || '플로우보드';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const banner = live ? '' : `<div style="background:#FFF7ED;color:#9A3412;padding:10px 14px;border-radius:10px;margin-bottom:16px;font-size:13px">테스트 모드: 실제로는 ${esc(item.contact)} 에게 보내져요</div>`;
  const html = `<!doctype html><html lang="ko"><body style="margin:0;background:#EEF2F7;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif"><div style="max-width:560px;margin:0 auto;padding:24px 12px"><div style="background:#fff;border-radius:14px;padding:24px">${banner}
<div style="font-size:15px;line-height:1.75;color:#1E293B;white-space:pre-wrap">${esc(text)}</div>
<div style="margin-top:20px;padding:12px 14px;background:#F8FAFC;border-radius:10px;font-size:13px;color:#64748B"><b>보내 주신 문의</b><br><span style="white-space:pre-wrap">${esc(item.body.slice(0, 1500))}</span></div>
</div><p style="font-size:12px;color:#94A3B8;text-align:center">${esc(brand)} · 문의에 대한 답변 메일이에요</p></div></body></html>`;
  const [id] = await M.resendBatch([{ from: M.FROM(), to: [to], subject: `[${brand}] 문의하신 내용 답변드려요`, html, text: `${text}\n\n---\n보내 주신 문의:\n${item.body}` }]);
  return { id, to, live };
}

module.exports = async (req, res) => {
  if (!isAuthed(req)) return send(res, 401, { error: '로그인이 필요해요.' });
  try {
    if (req.method === 'GET') {
      const q = new URL(req.url, 'http://x').searchParams;
      if (q.get('summary') === '1') return send(res, 200, await cs('summary'));
      const [st, sum] = await Promise.all([cs('inbox_state'), cs('summary')]);
      return send(res, 200, { ...st, summary: sum, mode: M.MODE(), testTo: process.env.MAIL_TEST_TO || '', labels: Object.fromEntries(Object.entries(C.CAT).map(([k, v]) => [k, v.label])) });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });
    const b = await body(req);
    const faq = (await cs('inbox_state')).faq || {};

    if (b.action === 'collect') { // 댓글 수집가
      const channel = CH[b.channel] ? b.channel : 'etc';
      const rows = C.splitPasted(b.text);
      if (!rows.length) return send(res, 400, { error: '붙여 넣은 댓글이 없어요.' });
      const items = [];
      for (const r of rows) {
        const cl = C.classify(r.body);
        const base = { channel, author: r.author, body: r.body, post_ref: String(b.post_ref || '').slice(0, 300), ...cl };
        const d = await C.draftReply(base, faq);
        items.push({ ...base, reply_draft: d.text, reply_source: d.source, status: cl.category === 'spam' ? 'spam' : C.needsHuman(cl.category) ? 'escalated' : 'drafted' });
      }
      await cs('items_add', { items });
      const by = {}; items.forEach((i) => { by[i.category] = (by[i.category] || 0) + 1; });
      await log('댓글수집', 'ok', `${CH[channel]} 댓글 ${items.length}개 수집`);
      await log('문의분류', 'ok', Object.entries(by).map(([k, n]) => `${C.CAT[k].label} ${n}`).join(' · '));
      await log('답변', 'ok', `답변 초안 ${items.filter((i) => i.reply_draft).length}개 작성`);
      const esc = items.filter((i) => i.status === 'escalated').length;
      if (esc) await log('상담', 'warn', `사람 확인이 필요한 문의 ${esc}건을 상담으로 넘겼어요`);
      return send(res, 200, { count: items.length, escalated: esc, spam: items.filter((i) => i.status === 'spam').length });
    }
    if (b.action === 'faq_save') {
      await cs('faq_save', b.faq || {});
      return send(res, 200, { ok: true });
    }
    if (b.action === 'report') { // 보고 담당
      const s = await cs('summary');
      await log('보고', s.overdue ? 'warn' : 'ok', `최근 24시간 문의 ${s.today}건 · 미답변 ${s.open}건(24시간 넘김 ${s.overdue}) · 상담 대기 ${s.escalated}건 · 평균 응답 ${s.avg_min}분`);
      return send(res, 200, s);
    }

    const item = await cs('item_get', { id: b.id });
    if (!item) return send(res, 404, { error: '문의를 찾지 못했어요.' });
    switch (b.action) {
      case 'save_draft':
        return send(res, 200, { item: await cs('item_update', { id: item.id, reply_draft: String(b.text || '') }) });
      case 'redraft': {
        const d = await C.draftReply(item, faq);
        return send(res, 200, { item: await cs('item_update', { id: item.id, reply_draft: d.text, reply_source: d.source }) });
      }
      case 'reclass': {
        const cat = C.CAT[b.category] ? b.category : item.category;
        const d = await C.draftReply({ ...item, category: cat }, faq);
        return send(res, 200, { item: await cs('item_update', { id: item.id, category: cat, priority: C.CAT[cat].priority, reply_draft: d.text, reply_source: d.source, status: cat === 'spam' ? 'spam' : item.status === 'spam' ? 'drafted' : item.status }) });
      }
      case 'replied': { // 앱에서 직접 답글을 달고 완료 표시
        const text = String(b.text ?? item.reply_draft);
        if (/\[확인 필요/.test(text)) return send(res, 400, { error: '[확인 필요] 부분을 채운 뒤 완료해 주세요.' });
        const r = await cs('item_update', { id: item.id, status: 'replied', reply_final: text, reply_via: 'manual' });
        await log('답변', 'ok', `${CH[item.channel]} 답변 완료`);
        return send(res, 200, { item: r });
      }
      case 'send_email': { // 상담 연결: 문의 폼·메일은 메일로 답장
        const text = String(b.text ?? item.reply_draft).trim();
        if (!text) return send(res, 400, { error: '답변 내용이 비어 있어요.' });
        if (/\[확인 필요/.test(text)) return send(res, 400, { error: '[확인 필요] 부분을 채운 뒤 보내 주세요.' });
        if (!C.isEmail(item.contact)) return send(res, 400, { error: '이 문의에는 이메일 주소가 없어요.' });
        const r0 = await emailReply(item, text, faq);
        const r = await cs('item_update', { id: item.id, status: 'replied', reply_final: text, reply_via: r0.live ? 'email' : 'email-test' });
        await log('상담', 'ok', r0.live ? '문의에 메일로 답장했어요' : '문의 답장 메일을 테스트 주소로 보냈어요');
        return send(res, 200, { item: r, to: r0.to, live: r0.live });
      }
      case 'escalate': {
        const r = await cs('item_update', { id: item.id, status: 'escalated' });
        await log('상담', 'warn', `${C.CAT[item.category].label} 문의를 상담으로 넘겼어요`);
        return send(res, 200, { item: r });
      }
      case 'to_reply': return send(res, 200, { item: await cs('item_update', { id: item.id, status: 'drafted' }) });
      case 'spam': return send(res, 200, { item: await cs('item_update', { id: item.id, status: 'spam', category: 'spam' }) });
      case 'close': return send(res, 200, { item: await cs('item_update', { id: item.id, status: 'closed' }) });
      case 'delete': await cs('item_delete', { id: item.id }); return send(res, 200, { ok: true });
    }
    return send(res, 400, { error: '알 수 없는 동작이에요.' });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
};
