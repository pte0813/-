// 캘린더 연결: 발행 일정 구독 링크(ICS). 구글 캘린더·아이폰 캘린더에서 "URL로 구독"
const { db2, safeEq } = require('./_lib');
const { icsKey } = require('./_brief');

const LABEL = { instagram: '인스타그램', threads: '스레드', blog: '네이버 블로그', newsletter: '뉴스레터' };
const ST = { scheduled: '예약됨', held: '검수 보류', published: '발행 완료', failed: '발행 실패' };
const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const stamp = (t) => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
function fold(line) { // 75바이트 넘는 줄은 접기
  const out = []; let cur = ''; let bytes = 0;
  for (const ch of line) { const b = Buffer.byteLength(ch); if (bytes + b > 73) { out.push(cur); cur = ' ' + ch; bytes = 1 + b; } else { cur += ch; bytes += b; } }
  out.push(cur); return out.join('\r\n');
}

module.exports = async (req, res) => {
  const k = new URL(req.url, 'http://x').searchParams.get('k') || '';
  if (!safeEq(k, icsKey())) { res.statusCode = 403; return res.end('forbidden'); }
  try {
    const list = (await db2('schedule_list')).filter((s) => s.status !== 'canceled');
    const base = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FlowBoard//Publish Schedule//KO', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:플로우보드 발행 일정', 'X-WR-TIMEZONE:Asia/Seoul', 'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H'];
    list.forEach((s) => {
      const start = new Date(s.scheduled_at), end = new Date(start.getTime() + 30 * 60e3);
      const title = (s.title || s.final_text.split('\n')[0]).slice(0, 60);
      lines.push('BEGIN:VEVENT', `UID:${s.id}@flowboard`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
        fold(`SUMMARY:${esc(`${s.status === 'published' ? '✓ ' : ''}[${LABEL[s.channel]}] ${title}`)}`),
        fold(`DESCRIPTION:${esc(`상태: ${ST[s.status] || s.status}\n발행 키트: ${base}/\n\n${s.final_text.slice(0, 400)}`)}`),
        `URL:${base}/`, s.status === 'held' ? 'STATUS:TENTATIVE' : 'STATUS:CONFIRMED');
      if (s.status === 'scheduled') lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:발행할 시간이에요', 'TRIGGER:-PT10M', 'END:VALARM');
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    res.setHeader('content-type', 'text/calendar; charset=utf-8');
    res.setHeader('cache-control', 'no-store');
    res.setHeader('content-disposition', 'inline; filename="flowboard.ics"');
    return res.end(lines.join('\r\n') + '\r\n');
  } catch (e) { res.statusCode = 500; return res.end('error'); }
};
