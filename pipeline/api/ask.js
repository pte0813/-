// 공개 문의 폼 접수 (로그인 없이). 봇·도배 방지: 숨은 입력칸, IP당 10분 5건, 길이 제한
const crypto = require('crypto');
const { rpcCall, log, send, body, db } = require('./_lib');
const C = require('./_cs');
const PUSH = require('./_push');

const cs = (op, p) => rpcCall('fb_cs', op, p);

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') {
      const st = await db('state');
      return send(res, 200, { brand: (st.rules && st.rules.brand_name) || '플로우보드' });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });
    const b = await body(req);
    if (b.website) return send(res, 200, { ok: true }); // 숨은 칸을 채운 봇은 조용히 무시
    const name = String(b.name || '').trim().slice(0, 50);
    const contact = String(b.contact || '').trim().slice(0, 100);
    const message = String(b.message || '').trim();
    if (message.length < 5) return send(res, 400, { error: '문의 내용을 5자 이상 적어 주세요.' });
    if (message.length > 2000) return send(res, 400, { error: '문의 내용은 2,000자까지 적을 수 있어요.' });
    if (!contact) return send(res, 400, { error: '답변 받을 이메일이나 연락처를 적어 주세요.' });
    if (b.consent !== true) return send(res, 400, { error: '개인정보 수집·이용에 동의해 주세요.' });
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
    const ip_hash = crypto.createHmac('sha256', process.env.FB_DB_TOKEN || 'x').update('ip:' + ip).digest('hex').slice(0, 32);
    const recent = await cs('recent_from_ip', { ip_hash });
    if (recent.n >= 5) return send(res, 429, { error: '문의가 너무 많이 들어왔어요. 잠시 후 다시 시도해 주세요.' });

    const faq = (await cs('inbox_state')).faq || {};
    const cl = C.classify(message);
    const base = { channel: 'form', author: name, body: message, contact, ...cl };
    const d = await C.draftReply(base, faq);
    await cs('items_add', { items: [{ ...base, reply_draft: d.text, reply_source: d.source, ip_hash, privacy_consent: true, status: cl.category === 'spam' ? 'spam' : C.needsHuman(cl.category) ? 'escalated' : 'drafted' }] });
    await log('댓글수집', 'ok', `문의 폼으로 새 문의가 들어왔어요 (${C.CAT[cl.category].label})`);
    if (C.needsHuman(cl.category)) await log('상담', 'warn', `${C.CAT[cl.category].label} 문의 — 사람 확인이 필요해요`);
    if (cl.category !== 'spam') await PUSH.notify({ title: C.needsHuman(cl.category) ? '상담이 필요한 문의가 왔어요' : '새 문의가 들어왔어요', body: `${C.CAT[cl.category].label} · ${message.slice(0, 60)}`, url: '/inbox' });
    return send(res, 200, { ok: true });
  } catch (e) {
    return send(res, 500, { error: '접수하지 못했어요. 잠시 후 다시 시도해 주세요.' });
  }
};
