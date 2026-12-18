// 수신거부: 메일 링크(GET → 확인 화면) / 원클릭(POST, List-Unsubscribe-Post)
const { dbm, log, safeEq } = require('./_lib');
const { unsubToken } = require('./_mail');

const page = (title, msg) => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{margin:0;font-family:Pretendard,'Noto Sans KR',system-ui,sans-serif;background:#EEF2F7;color:#0F172A;display:grid;place-items:center;min-height:100vh;padding:16px}
.c{background:#fff;border-radius:16px;padding:28px;max-width:420px;width:100%;box-shadow:0 10px 24px rgba(15,23,42,.08)}h1{font-size:20px;margin:0 0 10px}p{color:#475569;line-height:1.6}
button{background:#0F172A;color:#fff;border:0;border-radius:10px;padding:11px 16px;font-weight:800;font-size:15px;cursor:pointer;width:100%}</style></head><body><div class="c">${msg}</div></body></html>`;

module.exports = async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const c = u.searchParams.get('c') || '', s = u.searchParams.get('s') || '';
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  if (u.searchParams.get('test') === '1') return res.end(page('테스트', '<h1>테스트 메일의 수신거부 링크예요</h1><p>실제 메일에서는 이 링크로 바로 수신거부가 처리돼요. 지금은 아무것도 바뀌지 않았어요.</p>'));
  if (!/^[0-9a-f-]{36}$/.test(c) || !safeEq(s, unsubToken(c))) { res.statusCode = 400; return res.end(page('잘못된 링크', '<h1>링크가 올바르지 않아요</h1><p>메일에 있는 수신거부 링크를 다시 눌러 주세요.</p>')); }
  if (req.method === 'POST') {
    try { await dbm('unsubscribe', { id: c }); await log('후속', 'warn', '한 분이 수신거부했어요'); } catch (e) { res.statusCode = 500; return res.end(page('오류', '<h1>처리하지 못했어요</h1><p>잠시 후 다시 시도해 주세요.</p>')); }
    return res.end(page('수신거부 완료', '<h1>수신거부가 완료됐어요</h1><p>앞으로 광고성 메일을 보내지 않아요. 그동안 읽어 주셔서 고마워요.</p>'));
  }
  return res.end(page('수신거부', `<h1>메일 수신을 그만할까요?</h1><p>아래 버튼을 누르면 더 이상 광고성 메일을 받지 않아요.</p><form method="post"><button type="submit">수신거부하기</button></form>`));
};
