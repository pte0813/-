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
 $('#impbox').style.display=d.deck?'':'none';
 if(d.deck){const have=Object.entries(DOCS).filter(([kk,dd])=>!dd.deck&&Object.keys(load(kk)).some(x=>String(load(kk)[x]).trim()));
  $('#imp').innerHTML=have.length?have.map(([kk,dd])=>`<option value="${kk}">${dd.label}</option>`).join(''):'<option value="">(작성해 둔 문서가 없어요)</option>'}
 $('#aihint').dataset.deck=d.deck?'1':'';
 $('#form').innerHTML=(/^(gov|loan|bid)/.test(k)?'<div class="hint" style="background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:8px 10px;margin-bottom:10px">※ 세부 양식·분량·배점은 '+(k.startsWith('bid')?'제안요청서(RFP)':k.startsWith('loan')?'기관·자금 종류':'공고')+'마다 달라요. 해당 <b>공고문/요청서의 평가항목</b>을 참고자료로 넣고 키워드에 항목명을 적어 주세요. 제출 전 공식 서식과 꼭 대조하세요.</div>':'')+d.sections.map(s=>`<div class="sec"><h4>${s.title}</h4>${s.guide?`<div class="g">${s.guide}</div>`:''}${s.f.map(f=>`<label>${f.label}</label>${f.type==='in'?`<input data-k="${f.k}" placeholder="${f.ph||''}">`:`<textarea data-k="${f.k}" placeholder="${f.ph||''}"></textarea>`}`).join('')}</div>`).join('');
 document.querySelectorAll('#form [data-k]').forEach(el=>{el.value=data[el.dataset.k]||'';el.oninput=()=>{data[el.dataset.k]=el.value;save()}});
 $('#out').innerHTML='<span class="hint">왼쪽에 내용을 입력하고 ‘문서 생성’을 누르세요. 생성 후 이 영역에서 바로 수정할 수 있어요.</span>';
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
 const r=await fetch('/api/generate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({docLabel:DOCS[cur].label,title:s.title,guide:s.guide,inputs,context:ctx,refs:pickRefs(s)})});
 const j=await r.json();if(!r.ok)throw new Error(j.error||'AI 오류');return `<h2>${esc(s.title)}</h2>`+fmt(j.text)}
$('#gen').onclick=async()=>{
 const mode=document.querySelector('[name=mode]:checked').value,d=DOCS[cur],btn=$('#gen');
 if(d.deck)return genDeck(mode,d,btn);
 let html=`<h1>${esc(docTitle())}</h1>`;
 if(mode==='tpl'){html+=d.sections.map(tplSection).join('');$('#out').innerHTML=html;toast('템플릿으로 생성했어요');return}
 btn.disabled=true;$('#out').innerHTML=html;
 try{for(let i=0;i<d.sections.length;i++){btn.textContent=`AI 작성 중… ${i+1}/${d.sections.length}`;
   const s=d.sections[i];const has=s.f.some(f=>val(f.k));
   html+=has?await ai(s):tplSection(s);$('#out').innerHTML=html}
  toast('AI 작성 완료! 내용을 확인·수정하세요')}
 catch(e){toast(e.message);html+=`<p style="color:#b91c1c">AI 작성 중단: ${esc(e.message)} — 템플릿 모드로 다시 시도해 보세요.</p>`;$('#out').innerHTML=html}
 btn.disabled=false;btn.textContent='문서 생성'};
fetch('/api/generate').then(r=>r.json()).then(j=>{$('#aihint').textContent=j.ai?'AI 작성 사용 가능 ✅ — 입력한 내용만 근거로 문장을 다듬어 써요.':'AI 키가 아직 설정되지 않아 AI 작성은 비활성이에요. 템플릿 모드는 바로 사용할 수 있어요.'}).catch(()=>{$('#aihint').textContent='템플릿 모드로 사용 중이에요.'});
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
  const r=await fetch('/api/generate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:'extract',docLabel:d.label,title:s.title,guide:s.guide,fields:empty.map(f=>({key:f.k,label:f.label})),refs:rs})});
  const j=await r.json();if(!r.ok)throw new Error(j.error||'AI 오류');
  for(const f of empty){const v=j.values&&j.values[f.k];if(v&&String(v).trim()){data[f.k]=String(v).trim();const el=document.querySelector(`#form [data-k="${f.k}"]`);if(el)el.value=data[f.k];filled++}}}
  save();toast(filled?`${filled}개 칸을 채웠어요. 내용을 꼭 검토하세요`:'참고자료에서 찾은 내용이 없어요')}
 catch(e){toast(e.message)}
 btn.disabled=false;btn.textContent='참고자료로 빈 입력칸 자동 채우기 (AI)'};
loadRefs();renderRefs();try{$('#kw').value=localStorage.getItem('docbot:kw')||''}catch(e){}

// ===== 발표·IR 슬라이드 =====
const slideSecs=d=>d.sections.filter(s=>!s.internal);
const bulletsFrom=s=>{const out=[];s.f.forEach(f=>{const v=val(f.k);if(!v)return;
  v.split('\n').forEach(l=>{l=l.trim().replace(/^[-•·*]\s*/,'');if(!l)return;
   (l.length>90?l.split(/(?<=[.!?。])\s+/):[l]).forEach(x=>{x=x.trim();if(x)out.push(x)})})});return out};
function slideHtml(s,bullets,notes,cover){
 if(cover){const t=bullets;return `<div class="sw"><section class="slide cover"><h3>${esc(t[0]||'(회사/사업명)')}</h3>${t[1]?`<p class="sub">${esc(t[1])}</p>`:''}<p class="meta">${esc(t.slice(2).join(' · '))}</p></section></div>`}
 const lis=bullets.length?bullets.map(b=>/^\[(작성 필요|확인 필요)/.test(b)?`<li class="warn">${esc(b)}</li>`:`<li>${esc(b)}</li>`).join(''):'<li class="warn">[작성 필요] 입력 정보를 채워 주세요</li>';
 return `<div class="sw"><section class="slide"><h3>${esc(s.title)}</h3><ul>${lis}</ul></section><div class="notes" contenteditable="true">🎙 ${esc(s.id==='qa'?'답변 가이드':'발표 멘트')}: ${esc(notes||'')}</div></div>`}
const isCover=s=>s.id==='cover';
function tplSlide(s){const bl=isCover(s)?s.f.map(f=>val(f.k)).filter(Boolean):bulletsFrom(s).slice(0,6);
 const rest=isCover(s)?'':bulletsFrom(s).slice(6).join(' ');return slideHtml(s,bl,rest,isCover(s))}
async function aiSlide(s,ctxAll){
 if(isCover(s))return tplSlide(s);
 const inputs=s.f.map(f=>`${f.label}: ${val(f.k)||'(미입력)'}`).join('\n');
 const r=await fetch('/api/generate',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:'slide',qa:s.id==='qa',docLabel:DOCS[cur].label,title:s.title,guide:s.guide,inputs,context:ctxAll,refs:pickRefs(s)})});
 const j=await r.json();if(!r.ok)throw new Error(j.error||'AI 오류');return slideHtml(s,j.bullets,j.notes,false)}
async function genDeck(mode,d,btn){
 const secs=slideSecs(d);let htmls=new Array(secs.length).fill('');
 const draw=()=>{$('#out').innerHTML='<div class="slides">'+htmls.join('')+'</div>'};
 if(mode==='tpl'){secs.forEach((s,i)=>htmls[i]=tplSlide(s));draw();toast('슬라이드 초안을 만들었어요. 문구는 화면에서 바로 고칠 수 있어요');return}
 const ctxAll=d.sections.map(s=>s.f.filter(f=>val(f.k)).map(f=>`${f.label}: ${val(f.k).slice(0,300)}`).join('\n')).filter(Boolean).join('\n').slice(0,3500);
 btn.disabled=true;let done=0,err=null,next=0;
 const worker=async()=>{while(next<secs.length&&!err){const i=next++;try{htmls[i]=await aiSlide(secs[i],ctxAll)}catch(e){err=e;break}
   done++;btn.textContent=`AI 작성 중… ${done}/${secs.length}`;draw()}};
 await Promise.all([worker(),worker(),worker()]);
 if(err){secs.forEach((s,i)=>{if(!htmls[i])htmls[i]=tplSlide(s)});draw();toast('AI 오류로 일부는 템플릿으로 채웠어요: '+err.message)}
 else toast('AI 작성 완료! 문구와 발표 멘트를 확인·수정하세요');
 btn.disabled=false;btn.textContent='문서 생성'}
function loadPptx(){return window.PptxGenJS?Promise.resolve():new Promise((ok,no)=>{const s=document.createElement('script');s.src='vendor/pptxgen.bundle.js';s.onload=ok;s.onerror=()=>no(new Error('PPTX 모듈 로드 실패'));document.head.appendChild(s)})}
$('#pptx').onclick=async()=>{
 const sws=[...document.querySelectorAll('#out .sw')];if(!sws.length)return toast('먼저 ‘문서 생성’을 눌러 슬라이드를 만들어 주세요');
 try{await loadPptx();const p=new PptxGenJS();p.layout='LAYOUT_WIDE';p.title=DOCS[cur].label;const FF='Malgun Gothic';
  sws.forEach((sw,n)=>{const sd=p.addSlide(),el=sw.querySelector('.slide'),title=el.querySelector('h3').innerText.trim();
   if(el.classList.contains('cover')){sd.background={color:'1E2A5A'};
    sd.addShape(p.ShapeType.rect,{x:0,y:0,w:0.3,h:7.5,fill:{color:'FFD43B'},line:{color:'FFD43B'}});
    sd.addText(title,{x:0.9,y:2.3,w:11.5,h:1.5,fontFace:FF,fontSize:44,bold:true,color:'FFFFFF',valign:'bottom',fit:'shrink'});
    const sub=el.querySelector('.sub');if(sub)sd.addText(sub.innerText.trim(),{x:0.9,y:3.9,w:11.5,h:0.9,fontFace:FF,fontSize:22,color:'E5E7EB',fit:'shrink'});
    const meta=el.querySelector('.meta');if(meta&&meta.innerText.trim())sd.addText(meta.innerText.trim(),{x:0.9,y:5.2,w:11.5,h:0.6,fontFace:FF,fontSize:14,color:'CBD5E1'});}
   else{sd.background={color:'FFFFFF'};
    sd.addShape(p.ShapeType.rect,{x:0,y:0,w:0.25,h:7.5,fill:{color:'3B5BDB'},line:{color:'3B5BDB'}});
    sd.addText(title,{x:0.7,y:0.4,w:12,h:0.9,fontFace:FF,fontSize:30,bold:true,color:'1C2233',valign:'middle',fit:'shrink'});
    const items=[...el.querySelectorAll('li')].map(li=>({text:li.innerText.trim(),options:{bullet:true,breakLine:true,color:li.classList.contains('warn')?'B45309':'1C2233'}}));
    if(items.length)sd.addText(items,{x:0.7,y:1.6,w:11.9,h:5.1,fontFace:FF,fontSize:22,valign:'top',paraSpaceAfter:10,fit:'shrink'});
    sd.addText(String(n+1),{x:12.3,y:7.0,w:0.7,h:0.3,fontFace:FF,fontSize:11,color:'94A3B8',align:'right'});}
   const nt=sw.querySelector('.notes');if(nt)sd.addNotes(nt.innerText.replace(/^🎙\s*/,'').trim())});
  const first=DOCS[cur].sections.find(s=>!s.internal);const nm=(val(first.f[0].k)||DOCS[cur].label).replace(/[\\/:*?"<>|]/g,'');
  await p.writeFile({fileName:`${nm} ${DOCS[cur].label.split(' – ')[0].split(' (')[0]}.pptx`});toast('PPTX를 내려받았어요')}
 catch(e){toast(e.message)}};
// 작성해 둔 문서 → 참고자료
$('#impb').onclick=()=>{const k=$('#imp').value;if(!k)return toast('가져올 문서가 없어요');const dt=load(k),dd=DOCS[k];
 const txt=dd.sections.map(s=>{const lines=s.f.filter(f=>String(dt[f.k]||'').trim()).map(f=>`${f.label}: ${String(dt[f.k]).trim()}`);return lines.length?`## ${s.title}\n${lines.join('\n')}`:''}).filter(Boolean).join('\n\n');
 if(!txt)return toast('입력된 내용이 없어요');addRef(dd.label+' (작성 내용)',txt);toast('참고자료로 추가했어요. ‘빈 입력칸 자동 채우기’를 눌러 보세요')};
