// 이메일 팀 API: 고객 관리 · 뉴스레터 작성 · 대상 분류 · 테스트/실제 발송 · 환영 메일
const { isAuthed, db, dbm, log, send, body } = require('./_lib');
const M = require('./_mail');

const SEG_LABEL = { all: '전체 구독자', new: '신규(14일 이내)', never: '아직 한 통도 못 받은 분', tag: '태그' };
const segName = (s) => (s && s.type === 'tag' ? `태그: ${(s.tags || []).join(', ')}` : SEG_LABEL[(s && s.type) || 'all']);
const baseUrl = (req) => `https://${req.headers['x-forwarded-host'] || req.headers.host}`;

function parseContacts(text, tags) {
  const rows = [];
  String(text || '').split(/\r?\n/).forEach((line) => {
    const parts = line.split(/[,\t]/).map((x) => x.trim());
    const email = (parts[0] || '').toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return;
    const own = (parts[2] || '').split(/[|/]/).map((x) => x.trim()).filter(Boolean);
    rows.push({ email, name: parts[1] || '', tags: [...new Set([...(tags || []), ...own])] });
  });
  return rows;
}

async function sendWelcome(req, list, sender) {
  if (!list.length) return { sent: 0, skipped: 0 };
  const brand = sender.brand_name || '플로우보드';
  if (M.MODE() !== 'live') {
    await log('후속', 'info', `환영 메일 대상 ${list.length}명 — 테스트 모드라 실제로 보내지 않았어요`);
    return { sent: 0, skipped: list.length };
  }
  if (!sender.sender_name || !sender.sender_contact) {
    await log('후속', 'warn', `환영 메일 ${list.length}통 대기 — 발신자 정보를 먼저 입력해 주세요`);
    return { sent: 0, skipped: list.length };
  }
  if (M.nightBlocked()) {
    await log('후속', 'info', `환영 메일 ${list.length}통은 야간(21~08시)이라 아침에 보내요`);
    return { sent: 0, skipped: list.length };
  }
  const w = M.WELCOME(brand);
  const msgs = list.map((c) => M.message({ to: c.email, subject: w.subject, preheader: w.preheader, body: w.body, sender, unsub: M.unsubUrl(baseUrl(req), c.id) }));
  const ids = await M.resendBatch(msgs.slice(0, 100));
  await dbm('sends_add', { sends: list.slice(0, 100).map((c, i) => ({ contact_id: c.id, kind: 'welcome', to_email: c.email, resend_id: ids[i] || null })) });
  for (const c of list.slice(0, 100)) await dbm('contact_update', { id: c.id, welcomed: true });
  await log('후속', 'ok', `환영 메일 ${Math.min(100, list.length)}통 발송`);
  return { sent: Math.min(100, list.length), skipped: 0 };
}

module.exports = async (req, res) => {
  if (!isAuthed(req)) return send(res, 401, { error: '로그인이 필요해요.' });
  try {
    if (req.method === 'GET') {
      const [st, pipe] = await Promise.all([dbm('mail_state'), db('state')]);
      const since = Date.now() - 14 * 86400e3;
      const approved = pipe.drafts.filter((d) => d.status === 'approved' && new Date(d.created_at) > since).length;
      const subs = st.contacts.filter((c) => c.status === 'subscribed' && c.consent);
      const segs = {
        all: subs.length,
        new: subs.filter((c) => new Date(c.created_at) > since).length,
        never: subs.filter((c) => !c.last_sent_at).length,
      };
      const tags = {}; subs.forEach((c) => c.tags.forEach((t) => { tags[t] = (tags[t] || 0) + 1; }));
      st.campaigns.forEach((c) => { c.issues = M.contentIssues(c, pipe.rules); });
      return send(res, 200, { ...st, mode: M.MODE(), from: M.FROM(), testTo: process.env.MAIL_TEST_TO || '', ready: !!process.env.RESEND_API_KEY, approved, segs, tags, night: M.nightBlocked() });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });
    const b = await body(req);
    const st = await dbm('mail_state');
    const sender = st.sender || {};

    switch (b.action) {
      case 'sender_save': {
        await dbm('sender_save', { sender_name: b.sender_name, sender_address: b.sender_address, sender_contact: b.sender_contact });
        return send(res, 200, { ok: true });
      }
      case 'contacts_import': {
        if (b.consent !== true) return send(res, 400, { error: '수신 동의를 받은 연락처만 등록할 수 있어요. 동의 확인란을 체크해 주세요.' });
        const rows = parseContacts(b.text, (b.tags || []).map(String));
        if (!rows.length) return send(res, 400, { error: '올바른 이메일이 없어요. 한 줄에 하나씩, "이메일, 이름, 태그" 형식으로 넣어 주세요.' });
        if (rows.length > 1000) return send(res, 400, { error: '한 번에 1,000명까지 넣을 수 있어요.' });
        const r = await dbm('contacts_import', { contacts: rows.map((x) => ({ ...x, consent: true, source: 'import' })) });
        await log('분류', 'ok', `고객 ${r.count}명 등록·태그 정리`);
        const fresh = await dbm('contacts_new_unwelcomed');
        const w = await sendWelcome(req, fresh, sender);
        return send(res, 200, { count: r.count, welcome: w });
      }
      case 'contact_update': {
        const r = await dbm('contact_update', { id: b.id, tags: b.tags, status: b.status });
        return send(res, 200, { contact: r });
      }
      case 'contact_delete': {
        await dbm('contact_delete', { id: b.id });
        return send(res, 200, { ok: true });
      }
      case 'welcome_run': {
        const fresh = await dbm('contacts_new_unwelcomed');
        return send(res, 200, await sendWelcome(req, fresh, sender));
      }
      case 'compose': {
        const pipe = await db('state');
        const since = Date.now() - 14 * 86400e3;
        const drafts = pipe.drafts.filter((d) => d.status === 'approved' && new Date(d.created_at) > since);
        const c = await M.compose(drafts, pipe.rules || {});
        const row = await dbm('campaign_save', { subject: c.subject, preheader: c.preheader, body: c.body, source: c.source, segment: b.segment || { type: 'all' } });
        await log('뉴스레터', 'ok', `뉴스레터 초안 작성: ${c.subject}${c.source === 'template' ? ' (템플릿)' : ''}`);
        return send(res, 200, { campaign: row });
      }
      case 'campaign_save': {
        if (!String(b.subject || '').trim() || !String(b.body || '').trim()) return send(res, 400, { error: '제목과 본문을 채워 주세요.' });
        const row = await dbm('campaign_save', { id: b.id || '', subject: b.subject, preheader: b.preheader || '', body: b.body, segment: b.segment || { type: 'all' } });
        if (!row) return send(res, 400, { error: '이미 발송한 뉴스레터는 고칠 수 없어요.' });
        return send(res, 200, { campaign: row });
      }
      case 'campaign_delete': {
        await dbm('campaign_delete', { id: b.id });
        return send(res, 200, { ok: true });
      }
      case 'preview': {
        const c = await dbm('campaign_get', { id: b.id });
        const { html } = M.render({ subject: M.adSubject(c.subject), preheader: c.preheader, body: c.body, sender, unsub: '#' });
        return send(res, 200, { html, subject: M.adSubject(c.subject) });
      }
      case 'segment_count': {
        const list = await dbm('segment', b.segment || { type: 'all' });
        return send(res, 200, { count: list.length });
      }
      case 'test_send': {
        if (!process.env.RESEND_API_KEY) return send(res, 503, { error: 'RESEND_API_KEY가 설정되지 않았어요.' });
        const to = process.env.MAIL_TEST_TO;
        if (!to) return send(res, 400, { error: 'MAIL_TEST_TO(테스트 수신 주소)가 없어요.' });
        const c = await dbm('campaign_get', { id: b.id });
        const list = await dbm('segment', c.segment);
        const msg = M.message({ to, subject: `[테스트] ${M.adSubject(c.subject)}`, preheader: c.preheader, body: c.body, sender, unsub: `${baseUrl(req)}/api/unsub?test=1`, banner: `테스트 발송이에요 · 실제 발송 대상: ${segName(c.segment)} ${list.length}명` });
        const [id] = await M.resendBatch([msg]);
        await dbm('sends_add', { sends: [{ campaign_id: c.id, kind: 'test', to_email: to, resend_id: id || null }] });
        await dbm('campaign_update', { id: c.id, tested: true });
        await log('메일발송', 'ok', `테스트 메일 발송 (${to.replace(/(.{2}).*(@.*)/, '$1***$2')})`);
        return send(res, 200, { ok: true, to });
      }
      case 'send': {
        const c = await dbm('campaign_get', { id: b.id });
        if (!c || c.status !== 'draft') return send(res, 400, { error: '보낼 수 있는 상태가 아니에요.' });
        if (M.MODE() !== 'live') return send(res, 400, { error: '테스트 모드예요. 발신 도메인을 인증하고 MAIL_MODE를 live로 바꾸면 실제 발송할 수 있어요.' });
        if (!c.test_sent_at) return send(res, 400, { error: '실제 발송 전에 테스트 메일을 먼저 확인해 주세요.' });
        const issues = M.contentIssues(c, (await db('state')).rules);
        if (issues.length) return send(res, 400, { error: '발송 보류: ' + issues.join(' / ') });
        if (String(b.confirm || '') !== '발송') return send(res, 400, { error: '확인란에 "발송"을 입력해 주세요.' });
        if (M.nightBlocked()) return send(res, 400, { error: '21시~08시에는 광고성 메일을 보내지 않아요. 아침 8시 이후에 보내 주세요.' });
        if (!sender.sender_name || !sender.sender_contact) return send(res, 400, { error: '발신자 정보(이름·연락처)를 먼저 입력해 주세요. 광고성 메일에 꼭 표시해야 해요.' });
        const list = await dbm('segment', c.segment);
        if (!list.length) return send(res, 400, { error: '보낼 대상이 없어요.' });
        await dbm('campaign_update', { id: c.id, status: 'sending', recipients: list.length });
        await log('메일발송', 'info', `뉴스레터 발송 시작: ${segName(c.segment)} ${list.length}명`);
        const subject = M.adSubject(c.subject);
        let sent = 0, failed = 0, lastErr = null;
        for (let i = 0; i < list.length; i += 100) {
          const chunk = list.slice(i, i + 100);
          try {
            const ids = await M.resendBatch(chunk.map((x) => M.message({ to: x.email, subject, preheader: c.preheader, body: c.body, sender, unsub: M.unsubUrl(baseUrl(req), x.id) })));
            await dbm('sends_add', { sends: chunk.map((x, k) => ({ campaign_id: c.id, contact_id: x.id, kind: 'campaign', to_email: x.email, resend_id: ids[k] || null })) });
            sent += chunk.length;
          } catch (e) {
            lastErr = e.message; failed += chunk.length;
            await dbm('sends_add', { sends: chunk.map((x) => ({ campaign_id: c.id, contact_id: x.id, kind: 'campaign', to_email: x.email, status: 'failed', error: e.message.slice(0, 300) })) });
          }
        }
        await dbm('campaign_update', { id: c.id, status: sent ? 'sent' : 'failed', error: lastErr });
        await log('메일발송', failed ? 'warn' : 'ok', `뉴스레터 ${sent}통 발송${failed ? `, ${failed}통 실패` : ''}`);
        return send(res, 200, { sent, failed });
      }
    }
    return send(res, 400, { error: '알 수 없는 동작이에요.' });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
};
