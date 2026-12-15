const $=s=>document.querySelector(s);let cur=null,data={};
const toast=m=>{const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(t._h);t._h=setTimeout(()=>t.style.display='none',2500)};
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function save(){try{localStorage.setItem('docbot:'+cur,JSON.stringify(data))}catch(e){}}
function load(k){try{return JSON.parse(localStorage.getItem('docbot:'+k))||{}}catch(e){return{}}}
const card=([k,d])=>`<div class="type${d.deck?' deck':''}" data-k="${k}"><span class="tag">${d.tag}</span><h3>${d.label}</h3><p>${d.desc}</p></div>`;
$('#types').innerHTML=Object.entries(DOCS).filter(([k,d])=>!d.deck).map(card).join('');
$('#decks').innerHTML=Object.entries(DOCS).filter(([k,d])=>d.deck).map(card).join('');
const pickClick=e=>{const c=e.target.closest('.type');if(c)open(c.dataset.k)};
$('#types').onclick=pickClick;$('#decks').onclick=pickClick;
function open(k){cur=k;data=load(k);const d=DOCS[k];$('#dt').textContent=d.label;
 ['#word','#md'].forEach(s=>$(s).style.display=d.deck?'none':'');$('#pptx').style.display=d.deck?'':'none';
 $('#impbox').style.display=d.deck?'':'none';$('#themebox').style.display=d.deck?'':'none';
 if(d.deck){const have=Object.entries(DOCS).filter(([kk,dd])=>!dd.deck&&Object.keys(load(kk)).some(x=>String(load(kk)[x]).trim()));
  $('#imp').innerHTML=have.length?have.map(([kk,dd])=>`<option value="${kk}">${dd.label}</option>`).join(''):'<option value="">(작성해 둔 문서가 없어요)</option>'}
 $('#aihint').dataset.deck=d.deck?'1':'';
 $('#form').innerHTML=(d.deck?'<div class="hint" style="background:#eef2ff;border-radius:8px;padding:8px 10px;margin-bottom:10px">💡 <b>표</b>: 한 줄에 <code>항목 | 값 | 값</code> 형식으로 2줄 이상 쓰면 표가 돼요(첫 줄=머리글). <b>그래프</b>: <code>차트: 2025=12, 2026=30, 2027=75 (억원)</code> 처럼 쓰면 막대그래프, <code>차트(선): …</code> 선, <code>차트(원): …</code> 원그래프예요.</div>':'')+(/^(gov|loan|bid)/.test(k)?'<div class="hint" style="background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:8px 10px;margin-bottom:10px">※ 세부 양식·분량·배점은 '+(k.startsWith('bid')?'제안요청서(RFP)':k.startsWith('loan')?'기관·자금 종류':'공고')+'마다 달라요. 해당 <b>공고문/요청서의 평가항목</b>을 참고자료로 넣고 키워드에 항목명을 적어 주세요. 제출 전 공식 서식과 꼭 대조하세요.</div>':'')+d.sections.map(s=>`<div class="sec"><h4>${s.title}</h4>${s.guide?`<div class="g">${s.guide}</div>`:''}${s.f.map(f=>`<label>${f.label}</label>${f.type==='in'?`<input data-k="${f.k}" placeholder="${f.ph||''}">`:`<textarea data-k="${f.k}" placeholder="${f.ph||''}"></textarea>`}`).join('')}</div>`).join('');
 document.querySelectorAll('#form [data-k]').forEach(el=>{el.value=data[el.dataset.k]||'';el.oninput=()=>{data[el.dataset.k]=el.value;save()}});
 const saved=localStorage.getItem('docbot:out:'+k);
 $('#out').innerHTML=saved||'<span class="hint">왼쪽에 내용을 입력하고 ‘문서 생성’을 누르세요. 생성 후 이 영역에서 바로 수정할 수 있어요.</span>';
 $('#out').dataset.gen=saved?'1':'';applyTheme();
 $('#pick').style.display='none';$('#work').style.display='';$('#home').style.display='';scrollTo(0,0)}
$('#home').onclick=()=>{$('#work').style.display='none';$('#pick').style.display='';$('#home').style.display='none'};
$('#reset').onclick=()=>{if(confirm('입력한 내용을 모두 지울까요?')){data={};save();open(cur)}};
const val=k=>(data[k]||'').trim();
function fmt(text){return text.split('\n').filter(l=>l.trim()).map(l=>{l=l.trim();return /^[-•·*]/.test(l)?'<p>• '+esc(l.replace(/^[-•·*]\s*/,''))+'</p>':'<p>'+esc(l)+'</p>'}).join('')}
function tplSection(s){
 const parts=s.f.map(f=>{const v=val(f.k);
  if(!v) return `<p style="color:#b45309">[작성 필요] ${esc(f.label)}</p>`;
  const multi=v.includes('\n');
  return f.type==='in'?`<p><b>${esc(f.label)}:</b> ${esc(v)}</p>`:`<p><b>${esc(f.label.replace(/\s*\(.*\)/,''))}</b></p>`+(multi||v.length>0?fmt(v.split('\n').map(l=>/^[-•·*]/.test(l.trim())||v.split('\n').length===1?l:'- '+l).join('\n')):'')}).join('');
 return `<h2>${esc(s.title)}</h2>${parts}`}
function docTitle(){const d=DOCS[cur];const n=val('co')||val('name')||val('pj')||'';return (n?n+' ':'')+d.label.replace(/\s*\(.*\)/,'')}
async function ai(s){
 const inputs=s.f.map(f=>`${f.label}: ${val(f.k)||'(미입력)'}`).join('\n');
 const ctx=Object.values(DOCS[cur].sections).flatMap(x=>x.f.filter(f=>val(f.k)).slice(0,2).map(f=>`${f.label}: ${val(f.k).slice(0,120)}`)).slice(0,10).join('\n');
 const j=await api({docLabel:DOCS[cur].label,title:s.title,guide:s.guide,inputs,context:ctx,refs:pickRefs(s)});return `<h2>${esc(s.title)}</h2>`+fmt(j.text)}
$('#gen').onclick=()=>generate(document.querySelector('[name=mode]:checked').value);
async function generate(mode){
 const d=DOCS[cur],btn=$('#gen');
 if(d.deck)return genDeck(mode,d,btn);
 let html=`<h1>${esc(docTitle())}</h1>`;
 if(mode==='tpl'){html+=d.sections.map(tplSection).join('');$('#out').innerHTML=html;persistOut();toast('템플릿으로 생성했어요');return}
 btn.disabled=true;$('#out').innerHTML=html;
 try{for(let i=0;i<d.sections.length;i++){btn.textContent=`AI 작성 중… ${i+1}/${d.sections.length}`;
   const s=d.sections[i];const has=s.f.some(f=>val(f.k));
   html+=has?await ai(s):tplSection(s);$('#out').innerHTML=html}
  toast('AI 작성 완료! 내용을 확인·수정하세요')}
 catch(e){toast(e.message);html+=`<p style="color:#b91c1c">AI 작성 중단: ${esc(e.message)} — 템플릿 모드로 다시 시도해 보세요.</p>`;$('#out').innerHTML=html}
 btn.disabled=false;btn.textContent='문서 생성';persistOut()}
const dl=(name,mime,body)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+body],{type:mime}));a.download=name;a.click()};
$('#print').onclick=()=>{const d=DOCS[cur];if(!d.deck)return print();
 const st=document.createElement('style');st.textContent='@page{size:13.333in 7.5in;margin:0}';document.head.appendChild(st);document.body.classList.add('deckprint');
 const done=()=>{document.body.classList.remove('deckprint');st.remove();removeEventListener('afterprint',done)};addEventListener('afterprint',done);print()};
$('#word').onclick=()=>dl(docTitle()+'.doc','application/msword','<html><head><meta charset="utf-8"></head><body style="font-family:Malgun Gothic">'+$('#out').innerHTML+'</body></html>');
$('#md').onclick=()=>dl(docTitle()+'.txt','text/plain',$('#out').innerText);
$('#copy').onclick=()=>navigator.clipboard.writeText($('#out').innerText).then(()=>toast('복사했어요'),()=>toast('복사 실패'));

// ===== 참고자료 =====
let refs=[];const RK='docbot:refs',MAXC=150000;
const loadRefs=()=>{try{refs=JSON.parse(localStorage.getItem(RK))||[]}catch(e){refs=[]}};
const saveRefs=()=>{try{localStorage.setItem(RK,JSON.stringify(refs))}catch(e){toast('저장 공간이 부족해 일부 자료는 새로고침 시 사라질 수 있어요')}};
function renderRefs(){$('#rl').innerHTML=refs.map((r,i)=>`<div class="ri"><span>📄 ${esc(r.name)} · ${r.text.length.toLocaleString()}자</span><button data-i="${i}">삭제</button></div>`).join('')}
$('#rl').onclick=e=>{const b=e.target.closest('button');if(!b)return;refs.splice(+b.dataset.i,1);saveRefs();renderRefs()};
function addRef(name,text){text=text.replace(/\r/g,'').replace(/[ \t]+/g,' ').trim();if(!text)return toast('내용이 비어 있어요: '+name);
 if(text.length>MAXC){text=text.slice(0,MAXC);toast(name+': 너무 길어 앞 '+MAXC.toLocaleString()+'자만 사용해요')}
 refs.push({name,text});saveRefs();renderRefs()}
$('#ra').onclick=()=>{const t=$('#rp').value;addRef($('#rn').value.trim()||'붙여넣은 자료 '+(refs.length+1),t);$('#rp').value='';$('#rn').value=''};
async function pdfText(f){
 if(!window.pdfjsLib){await new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';s.onload=ok;s.onerror=()=>no(new Error('PDF 모듈 로드 실패'));document.head.appendChild(s)});
  pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'}
 const pdf=await pdfjsLib.getDocument({data:await f.arrayBuffer()}).promise;let out='';
 for(let i=1;i<=pdf.numPages&&out.length<MAXC;i++){const p=await pdf.getPage(i);out+=(await p.getTextContent()).items.map(x=>x.str).join(' ')+'\n\n'}
 return out}
$('#rf').onchange=async e=>{
 for(const f of e.target.files){try{
  let t;if(/\.pdf$/i.test(f.name)||f.type==='application/pdf')t=await pdfText(f);
  else{t=await f.text();if(/\.html?$/i.test(f.name))t=t.replace(/<(script|style)[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]+>/g,' ')}
  addRef(f.name,t)}catch(err){toast(f.name+' 읽기 실패: '+err.message)}}
 e.target.value=''};
const kws=()=>($('#kw').value||'').split(/[,\n]/).map(s=>s.trim()).filter(Boolean);
$('#kw').oninput=()=>{try{localStorage.setItem('docbot:kw',$('#kw').value)}catch(e){}};
function chunks(){const out=[];refs.forEach(r=>{let buf='';r.text.split(/\n+/).forEach(p=>{if((buf+p).length>700&&buf){out.push({n:r.name,t:buf});buf=''}buf+=(buf?'\n':'')+p});if(buf)out.push({n:r.name,t:buf})});return out}
// 섹션 키워드 + 사용자 입력 + 전역 키워드로 관련 구간 선별
function pickRefs(s,max=5){if(!refs.length)return[];
 const src=[s.title,s.guide,...s.f.map(f=>f.label+' '+val(f.k)),...kws(),...kws()].join(' ');
 const terms=[...new Set(src.replace(/[^\p{L}\p{N}]+/gu,' ').split(' ').filter(w=>w.length>=2))];
 return chunks().map(c=>({c,sc:terms.reduce((a,t)=>a+(c.t.includes(t)?1:0),0)+(kws().some(k=>c.t.includes(k))?2:0)}))
  .filter(x=>x.sc>0).sort((a,b)=>b.sc-a.sc).slice(0,max).map(x=>`[출처: ${x.c.n}]\n${x.c.t.slice(0,900)}`)}
$('#auto').onclick=async()=>{
 if(!refs.length)return toast('먼저 참고자료를 추가해 주세요');
 const btn=$('#auto'),d=DOCS[cur];btn.disabled=true;let filled=0;
 try{for(let i=0;i<d.sections.length;i++){const s=d.sections[i];const empty=s.f.filter(f=>!val(f.k));if(!empty.length)continue;
  btn.textContent=`자료에서 찾는 중… ${i+1}/${d.sections.length}`;const rs=pickRefs(s,6);if(!rs.length)continue;
  const j=await api({mode:'extract',docLabel:d.label,title:s.title,guide:s.guide,fields:empty.map(f=>({key:f.k,label:f.label})),refs:rs});
  for(const f of empty){const v=j.values&&j.values[f.k];if(v&&String(v).trim()){data[f.k]=String(v).trim();const el=document.querySelector(`#form [data-k="${f.k}"]`);if(el)el.value=data[f.k];filled++}}}
  save();toast(filled?`${filled}개 칸을 채웠어요. 내용을 꼭 검토하세요`:'참고자료에서 찾은 내용이 없어요')}
 catch(e){toast(e.message)}
 btn.disabled=false;btn.textContent='참고자료로 빈 입력칸 자동 채우기 (AI)'};
loadRefs();renderRefs();try{$('#kw').value=localStorage.getItem('docbot:kw')||''}catch(e){}

// ===== 공통: API·로그인 =====
let AI=false;
async function api(body){
 const r=await fetch('/api/generate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 const j=await r.json().catch(()=>({}));
 if(r.status===401){showLogin();throw new Error('로그인이 필요해요.')}
 if(!r.ok)throw new Error(j.error||'AI 오류');return j}
const showLogin=()=>{$('#login').style.display='flex';setTimeout(()=>$('#lpw').focus(),50)};
async function boot(){
 const j=await fetch('/api/me',{cache:'no-store'}).then(r=>r.json()).catch(()=>({}));
 AI=!!j.ai;$('#logout').style.display=j.locked?'':'none';
 $('#aihint').textContent=AI?'AI 작성 사용 가능 ✅ — 입력한 내용만 근거로 문장을 다듬어 써요.':'AI 키가 아직 설정되지 않아 AI 작성은 비활성이에요. 템플릿 모드는 바로 사용할 수 있어요.';
 $('#irun').disabled=!AI;if(!AI)$('#istat').textContent='AI 키가 설정되면 사용할 수 있어요 (템플릿 모드와 달리 AI가 필요한 기능이에요).';
 if(j.locked&&!j.authed)showLogin()}
$('#lgo').onclick=async()=>{const r=await fetch('/api/login',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({password:$('#lpw').value})});
 if(r.ok){$('#login').style.display='none';$('#lpw').value='';$('#lerr').textContent='';boot()}else $('#lerr').textContent=(await r.json().catch(()=>({}))).error||'로그인 실패'};
$('#lpw').onkeydown=e=>{if(e.key==='Enter')$('#lgo').click()};
$('#logout').onclick=async()=>{await fetch('/api/login',{method:'DELETE'});location.reload()};

// ===== 결과물 보관 =====
const persistOut=()=>{try{if($('#out').dataset.gen==='1'||$('#out').querySelector('.sw,h2'))localStorage.setItem('docbot:out:'+cur,$('#out').innerHTML)}catch(e){}};
let _po;$('#out').addEventListener('input',()=>{clearTimeout(_po);_po=setTimeout(persistOut,600)});

// ===== 테마·로고 =====
const PRESETS=[['블루','#3b5bdb'],['네이비','#1e3a8a'],['그린','#2f9e44'],['레드','#e03131'],['퍼플','#7048e8'],['블랙','#212529']];
let theme={c:'#3b5bdb',logo:null,lw:0,lh:0};try{Object.assign(theme,JSON.parse(localStorage.getItem('docbot:theme')||'{}'))}catch(e){}
const darken=c=>{const n=parseInt(c.slice(1),16);return '#'+[n>>16,(n>>8)&255,n&255].map(v=>Math.round(v*.4).toString(16).padStart(2,'0')).join('')};
$('#thSel').innerHTML=PRESETS.map(([n,c])=>`<option value="${c}">${n}</option>`).join('')+'<option value="custom">직접 선택</option>';
function applyTheme(){const o=$('#out');o.style.setProperty('--acc',theme.c);o.style.setProperty('--accd',darken(theme.c));
 $('#thColor').value=theme.c;$('#thSel').value=PRESETS.some(p=>p[1]===theme.c)?theme.c:'custom';
 o.querySelectorAll('img.logo').forEach(im=>{if(theme.logo){im.src=theme.logo;im.style.display=''}else{im.removeAttribute('src');im.style.display='none'}});
 try{localStorage.setItem('docbot:theme',JSON.stringify(theme))}catch(e){toast('로고 저장 공간이 부족해요')}}
$('#thSel').onchange=e=>{if(e.target.value!=='custom'){theme.c=e.target.value;applyTheme()}};
$('#thColor').oninput=e=>{theme.c=e.target.value;applyTheme()};
$('#logoX').onclick=()=>{theme.logo=null;applyTheme()};
$('#logo').onchange=e=>{const f=e.target.files[0];if(!f)return;const im=new Image(),u=URL.createObjectURL(f);
 im.onload=()=>{const k=Math.min(1,400/im.width,200/im.height),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
  c.getContext('2d').drawImage(im,0,0,c.width,c.height);theme.logo=c.toDataURL('image/png');theme.lw=c.width;theme.lh=c.height;URL.revokeObjectURL(u);applyTheme();toast('로고를 적용했어요')};
 im.onerror=()=>toast('이미지를 읽지 못했어요');im.src=u;e.target.value=''};

// ===== 발표·IR 슬라이드 =====
const slideSecs=d=>d.sections.filter(s=>!s.internal);
const isCover=s=>s.id==='cover';
const hl=t=>esc(t).replace(/\[(확인 필요|추정|가정|작성 필요)[^\]]*\]/g,m=>`<span class="warn">${m}</span>`);
const splitSent=l=>l.length>90?l.split(/(?<=[.!?。])\s+/).map(x=>x.trim()).filter(Boolean):[l];
function parseChart(kind,txt){let unit='';const u=txt.match(/\(([^)]*)\)\s*$/);if(u){unit=u[1].replace(/^단위\s*[:：]?\s*/,'');txt=txt.slice(0,u.index)}
 const pts=txt.split(/[,，]/).map(p=>p.trim().split(/[=:：]/)).filter(x=>x.length===2&&!isNaN(parseFloat(x[1].replace(/,/g,'')))).map(x=>[x[0].trim(),parseFloat(x[1].replace(/,/g,''))]);
 if(pts.length<2)return null;const t={막대:'bar',bar:'bar',선:'line',line:'line',원:'pie',pie:'pie'}[(kind||'bar').toLowerCase()]||'bar';
 return{type:t,unit,labels:pts.map(p=>p[0]),values:pts.map(p=>p[1])}}
function parseVis(s){const bullets=[];let table=null,chart=null;
 s.f.forEach(f=>{const v=val(f.k);if(!v)return;const rows=[];
  v.split('\n').forEach(l=>{l=l.trim();if(!l)return;
   const m=l.match(/^(?:차트|chart)(?:\s*\((막대|선|원|bar|line|pie)\))?\s*[:：]\s*(.+)$/i);
   if(m){const c=parseChart(m[1],m[2]);if(c){chart=c;return}}
   const cells=l.split('|').map(x=>x.trim());
   if(cells.length>=2&&cells.filter(Boolean).length>=2){rows.push(cells);return}
   splitSent(l.replace(/^[-•·*]\s*/,'')).forEach(x=>bullets.push(x))});
  if(rows.length>=2&&!table){const w=Math.max(...rows.map(r=>r.length));table=rows.slice(0,9).map(r=>Array.from({length:w},(_,i)=>r[i]||''))}
  else rows.forEach(r=>bullets.push(r.filter(Boolean).join(' · ')))});
 return{bullets,table,chart}}
const PAL=['#3b5bdb','#f08c00','#2f9e44','#e03131','#7048e8','#1098ad'];
function chartSvg(c){const W=640,H=330,L=50,B=50,T=26,R=16,mx=Math.max(...c.values,0)||1,n=c.values.length,pw=W-L-R,ph=H-T-B;
 const fmt=v=>Number.isInteger(v)?v.toLocaleString():v.toFixed(1);let g='';
 if(c.type==='pie'){const tot=c.values.reduce((a,b)=>a+Math.max(b,0),0)||1;let ang=-Math.PI/2;
  c.values.forEach((v,i)=>{const a2=ang+Math.max(v,0)/tot*2*Math.PI,x1=170+130*Math.cos(ang),y1=165+130*Math.sin(ang),x2=170+130*Math.cos(a2),y2=165+130*Math.sin(a2);
   g+=`<path d="M170 165L${x1} ${y1}A130 130 0 ${a2-ang>Math.PI?1:0} 1 ${x2} ${y2}Z" style="fill:${PAL[i%6]}"/>`;ang=a2;
   g+=`<rect x="360" y="${50+i*30}" width="14" height="14" style="fill:${PAL[i%6]}"/><text x="382" y="${62+i*30}" font-size="16">${esc(c.labels[i])} ${fmt(v)}</text>`});}
 else{g+=`<line x1="${L}" y1="${T+ph}" x2="${W-R}" y2="${T+ph}" stroke="#9ca3af"/>`;
  const bw=pw/n;
  if(c.type==='line'){const pts=c.values.map((v,i)=>[L+bw*(i+.5),T+ph-(Math.max(v,0)/mx)*ph]);
   g+=`<polyline points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke-width="4" style="stroke:var(--acc)"/>`+pts.map((p,i)=>`<circle cx="${p[0]}" cy="${p[1]}" r="6" style="fill:var(--acc)"/><text x="${p[0]}" y="${p[1]-12}" font-size="16" text-anchor="middle">${fmt(c.values[i])}</text>`).join('')}
  else c.values.forEach((v,i)=>{const h=(Math.max(v,0)/mx)*ph,x=L+bw*i+bw*.18;g+=`<rect x="${x}" y="${T+ph-h}" width="${bw*.64}" height="${h}" rx="3" style="fill:var(--acc)"/><text x="${x+bw*.32}" y="${T+ph-h-8}" font-size="16" text-anchor="middle">${fmt(v)}</text>`});
  c.labels.forEach((l,i)=>g+=`<text x="${L+bw*(i+.5)}" y="${T+ph+24}" font-size="16" text-anchor="middle">${esc(l)}</text>`);
  if(c.unit)g+=`<text x="${L}" y="16" font-size="14" fill="#6b7280">단위: ${esc(c.unit)}</text>`}
 return `<svg class="chart" viewBox="0 0 ${W} ${H}">${g}</svg>`}
const tableHtml=t=>`<table class="tb"><thead><tr>${t[0].map(c=>`<th>${hl(c)}</th>`).join('')}</tr></thead><tbody>${t.slice(1).map(r=>`<tr>${r.map(c=>`<td>${hl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const LOGO='<img class="logo" alt="" style="display:none">';
function coverHtml(t){return `<div class="sw"><section class="slide cover">${LOGO}<h3>${hl(t[0]||'(회사/사업명)')}</h3>${t[1]?`<p class="sub">${hl(t[1])}</p>`:''}<p class="meta">${esc(t.slice(2).join(' · '))}</p></section></div>`}
function contentHtml(s,v,notes){
 const vis=v.table||v.chart,bl=v.bullets;
 const ul=bl.length||!vis?`<ul>${bl.length?bl.map(b=>`<li>${hl(b)}</li>`).join(''):'<li class="warn">[작성 필요] 입력 정보를 채워 주세요</li>'}</ul>`:'';
 const vw=vis?`<div class="vwrap">${v.table?tableHtml(v.table):''}${v.chart?chartSvg(v.chart):''}</div>`:'';
 return `<div class="sw"${v.chart?` data-chart="${encodeURIComponent(JSON.stringify(v.chart))}"`:''}><section class="slide">${LOGO}<h3>${esc(s.title)}</h3><div class="body${vis&&bl.length?' vis':''}">${ul}${vw}</div></section><div class="notes" contenteditable="true">🎙 ${s.id==='qa'?'답변 가이드':'발표 멘트'}: ${esc(notes||'')}</div></div>`}
function tplSlide(s){if(isCover(s))return coverHtml(s.f.map(f=>val(f.k)).filter(Boolean));
 const v=parseVis(s);const rest=v.bullets.slice(6).join(' ');v.bullets=v.bullets.slice(0,6);return contentHtml(s,v,rest)}
async function aiSlide(s,ctxAll){
 if(isCover(s))return tplSlide(s);
 const v=parseVis(s),inputs=s.f.map(f=>`${f.label}: ${val(f.k)||'(미입력)'}`).join('\n');
 const j=await api({mode:'slide',qa:s.id==='qa',docLabel:DOCS[cur].label,title:s.title,guide:s.guide,inputs,context:ctxAll,refs:pickRefs(s)});
 return contentHtml(s,{bullets:j.bullets,table:v.table,chart:v.chart},j.notes)}
async function genDeck(mode,d,btn){
 const secs=slideSecs(d);let htmls=new Array(secs.length).fill('');
 const draw=()=>{$('#out').innerHTML='<div class="slides">'+htmls.join('')+'</div>';applyTheme()};
 if(mode==='tpl'){secs.forEach((s,i)=>htmls[i]=tplSlide(s));draw();$('#out').dataset.gen='1';persistOut();toast('슬라이드 초안을 만들었어요. 문구는 화면에서 바로 고칠 수 있어요');return}
 const ctxAll=d.sections.map(s=>s.f.filter(f=>val(f.k)).map(f=>`${f.label}: ${val(f.k).slice(0,300)}`).join('\n')).filter(Boolean).join('\n').slice(0,3500);
 btn.disabled=true;let done=0,err=null,next=0;
 const worker=async()=>{while(next<secs.length&&!err){const i=next++;try{htmls[i]=await aiSlide(secs[i],ctxAll)}catch(e){err=e;break}
   done++;btn.textContent=`AI 작성 중… ${done}/${secs.length}`;draw()}};
 await Promise.all([worker(),worker(),worker()]);
 if(err){secs.forEach((s,i)=>{if(!htmls[i])htmls[i]=tplSlide(s)});draw();toast('AI 오류로 일부는 템플릿으로 채웠어요: '+err.message)}
 else toast('AI 작성 완료! 문구와 발표 멘트를 확인·수정하세요');
 $('#out').dataset.gen='1';persistOut();btn.disabled=false;btn.textContent='문서 생성'}
function loadPptx(){return window.PptxGenJS?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='vendor/pptxgen.bundle.js';s.onload=ok;s.onerror=()=>no(new Error('PPTX 모듈 로드 실패'));document.head.appendChild(s)})}
$('#pptx').onclick=async()=>{
 const sws=[...document.querySelectorAll('#out .sw')];if(!sws.length)return toast('먼저 ‘문서 생성’을 눌러 슬라이드를 만들어 주세요');
 try{await loadPptx();const p=new PptxGenJS();p.layout='LAYOUT_WIDE';p.title=DOCS[cur].label;const FF='Malgun Gothic',AC=theme.c.slice(1),DK=darken(theme.c).slice(1);
  const logoImg=(sd,x,y,h,maxw)=>{if(!theme.logo||!theme.lh)return;let w=h*theme.lw/theme.lh;if(w>maxw){w=maxw;h=w*theme.lh/theme.lw}sd.addImage({data:theme.logo,x:x-w,y,w,h})};
  sws.forEach((sw,n)=>{const sd=p.addSlide(),el=sw.querySelector('.slide'),title=el.querySelector('h3').innerText.trim();
   if(el.classList.contains('cover')){sd.background={color:DK};
    sd.addShape(p.ShapeType.rect,{x:0,y:0,w:0.3,h:7.5,fill:{color:'FFD43B'},line:{color:'FFD43B'}});
    sd.addText(title,{x:0.9,y:2.3,w:11.5,h:1.5,fontFace:FF,fontSize:44,bold:true,color:'FFFFFF',valign:'bottom',fit:'shrink'});
    const sub=el.querySelector('.sub');if(sub)sd.addText(sub.innerText.trim(),{x:0.9,y:3.9,w:11.5,h:0.9,fontFace:FF,fontSize:22,color:'E5E7EB',fit:'shrink'});
    const meta=el.querySelector('.meta');if(meta&&meta.innerText.trim())sd.addText(meta.innerText.trim(),{x:0.9,y:5.2,w:11.5,h:0.6,fontFace:FF,fontSize:14,color:'CBD5E1'});
    logoImg(sd,12.7,0.5,1.0,2.6)}
   else{sd.background={color:'FFFFFF'};
    sd.addShape(p.ShapeType.rect,{x:0,y:0,w:0.25,h:7.5,fill:{color:AC},line:{color:AC}});
    sd.addText(title,{x:0.7,y:0.4,w:12,h:0.9,fontFace:FF,fontSize:30,bold:true,color:'1C2233',valign:'middle',fit:'shrink'});
    const lis=[...el.querySelectorAll('ul li')],tbl=el.querySelector('table.tb'),chart=sw.dataset.chart?JSON.parse(decodeURIComponent(sw.dataset.chart)):null,vis=!!(tbl||chart);
    const split=vis&&lis.length,bw=split?4.9:11.9,vx=split?5.9:0.7,vw=split?6.9:11.9;
    const items=lis.map(li=>({text:li.innerText.trim(),options:{bullet:true,breakLine:true,color:li.classList.contains('warn')?'B45309':'1C2233'}}));
    if(items.length)sd.addText(items,{x:0.7,y:1.6,w:bw,h:5.0,fontFace:FF,fontSize:split?20:22,valign:'top',paraSpaceAfter:10,fit:'shrink'});
    let vy=1.6;const th=chart?2.6:5.0,ch=tbl?2.4:5.0;
    if(tbl){const rows=[...tbl.rows].map((tr,ri)=>[...tr.cells].map(td=>({text:td.innerText.trim(),options:ri===0?{bold:true,color:'FFFFFF',fill:{color:AC}}:{}})));
     sd.addTable(rows,{x:vx,y:vy,w:vw,fontFace:FF,fontSize:13,border:{type:'solid',pt:1,color:'D1D5DB'},valign:'top'});vy+=th+0.1}
    if(chart){const T={bar:p.charts.BAR,line:p.charts.LINE,pie:p.charts.PIE}[chart.type];
     sd.addChart(T,[{name:chart.unit||'값',labels:chart.labels,values:chart.values}],{x:vx,y:vy,w:vw,h:ch,fontFace:FF,chartColors:chart.type==='pie'?PAL.map(c=>c.slice(1)):[AC],showValue:true,showLegend:chart.type==='pie',legendPos:'r',catAxisLabelFontFace:FF,valAxisHidden:chart.type!=='pie',valGridLine:{style:'none'}})}
    sd.addText(String(n+1),{x:12.3,y:7.0,w:0.7,h:0.3,fontFace:FF,fontSize:11,color:'94A3B8',align:'right'});
    logoImg(sd,12.2,6.95,0.4,1.4)}
   const nt=sw.querySelector('.notes');if(nt)sd.addNotes(nt.innerText.replace(/^🎙\s*/,'').trim())});
  const first=DOCS[cur].sections.find(s=>!s.internal);const nm=(val(first.f[0].k)||DOCS[cur].label).replace(/[\\/:*?"<>|]/g,'');
  await p.writeFile({fileName:`${nm} ${DOCS[cur].label.split(' – ')[0].split(' (')[0]}.pptx`});toast('PPTX를 내려받았어요')}
 catch(e){toast(e.message)}};
// 작성해 둔 문서 → 참고자료
$('#impb').onclick=()=>{const k=$('#imp').value;if(!k)return toast('가져올 문서가 없어요');const dt=load(k),dd=DOCS[k];
 const txt=dd.sections.map(s=>{const lines=s.f.filter(f=>String(dt[f.k]||'').trim()).map(f=>`${f.label}: ${String(dt[f.k]).trim()}`);return lines.length?`## ${s.title}\n${lines.join('\n')}`:''}).filter(Boolean).join('\n\n');
 if(!txt)return toast('입력된 내용이 없어요');addRef(dd.label+' (작성 내용)',txt);toast('참고자료로 추가했어요. ‘빈 입력칸 자동 채우기’를 눌러 보세요')};

// ===== 아이디어 → 사업계획서 + 발표자료 자동 생성 =====
const IDEA_DOCS=['biz','gov_pre','gov_early','gov','loan','loan_kibo','bid'],IDEA_DECKS=['ir_pitch','ir_seed','ir_a','ir_b','ir_c','pres_gov','pres_loan','pres_bid'];
$('#idoc').innerHTML=IDEA_DOCS.map(k=>`<option value="${k}">${DOCS[k].label}</option>`).join('');
$('#ideck').innerHTML=IDEA_DECKS.map(k=>`<option value="${k}">${DOCS[k].label}</option>`).join('');
let progKeys={};
const plog=m=>{const p=$('#plog');p.textContent+=m+'\n';p.scrollTop=p.scrollHeight};
async function fillByDraft(key,brief,label){
 const d=DOCS[key],out={};let next=0,done=0;const secs=d.sections;
 const worker=async()=>{while(next<secs.length){const s=secs[next++];
  const j=await api({mode:'draft',docLabel:d.label,title:s.title,guide:s.guide,fields:s.f.map(f=>({key:f.k,label:f.label})),brief,refs:pickRefs(s,3)});
  s.f.forEach(f=>{const v=String((j.values||{})[f.k]||'').trim();if(v)out[f.k]=v});done++;plog(`  ${label} ${done}/${secs.length} — ${s.title}`)}};
 await Promise.all([worker(),worker(),worker()]);
 localStorage.setItem('docbot:'+key,JSON.stringify(out));return Object.keys(out).length}
$('#irun').onclick=async()=>{
 const idea=$('#idea').value.trim();if(idea.length<10)return toast('아이디어를 2~5줄로 적어 주세요');
 const dk=$('#idoc').value,pk=$('#ideck').value,name=$('#iname').value.trim();
 const exist=[dk,pk].filter(k=>Object.values(load(k)).some(x=>String(x).trim()));
 if(exist.length&&!confirm('이미 작성해 둔 내용이 있어요:\n'+exist.map(k=>'• '+DOCS[k].label).join('\n')+'\n\n자동 생성하면 이 입력칸이 새 내용으로 덮어써져요. 계속할까요?'))return;
 progKeys={dk,pk};$('#plog').textContent='';$('#pdone').style.display='none';$('#popdoc').style.display=$('#popdeck').style.display='';$('#ptitle').textContent='자동 생성 중… (창을 닫지 마세요)';$('#prog').style.display='flex';$('#irun').disabled=true;
 try{
  plog('1/5 아이디어 → 사업 브리프 만드는 중');const {brief}=await api({mode:'brief',idea,name});
  refs=refs.filter(r=>!r.name.startsWith('아이디어 브리프'));refs.push({name:'아이디어 브리프(AI)',text:brief});saveRefs();renderRefs();
  plog('2/5 '+DOCS[dk].label+' 입력칸 채우는 중');const n1=await fillByDraft(dk,brief,'사업계획서');
  plog('3/5 '+DOCS[pk].label+' 입력칸 채우는 중');const n2=await fillByDraft(pk,brief,'발표자료');
  plog('4/5 사업계획서 문서 생성');open(dk);await generate('tpl');
  plog('5/5 발표 슬라이드·발표 멘트 생성');open(pk);await generate('ai');
  $('#home').click();
  $('#ptitle').textContent='완료! 🎉';plog(`\n입력칸 ${n1+n2}개를 채웠어요. 오렌지색 [확인 필요]·[추정] 표시는 직접 사실을 확인해 고쳐 주세요.\n발표자료 화면에서 PPTX 다운로드·PDF 저장을 할 수 있어요.`);$('#pdone').style.display='flex'}
 catch(e){$('#ptitle').textContent='중단됐어요';plog('\n오류: '+e.message);$('#pdone').style.display='flex';$('#popdoc').style.display=$('#popdeck').style.display='none'}
 $('#irun').disabled=!AI};
$('#popdoc').onclick=()=>{$('#prog').style.display='none';open(progKeys.dk)};
$('#popdeck').onclick=()=>{$('#prog').style.display='none';open(progKeys.pk)};
$('#pclose').onclick=()=>{$('#prog').style.display='none'};
boot();
