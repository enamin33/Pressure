'use strict';
const $=id=>document.getElementById(id), KEY='pressure-journal.v1', BUILD='5';
const pad=n=>String(n).padStart(2,'0');
function localDate(d){return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')}
function localTime(d){return pad(d.getHours())+':'+pad(d.getMinutes())}
function nowField(){const d=new Date();return localDate(d)+'T'+localTime(d)}
function valid(r){return r && typeof r.id==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(r.when) && !isNaN(new Date(r.when)) && Number.isInteger(r.sys)&&r.sys>0&&r.sys<400&&Number.isInteger(r.dia)&&r.dia>0&&r.dia<400&&r.sys>r.dia&&(r.pulse===null||(Number.isInteger(r.pulse)&&r.pulse>0&&r.pulse<=300))&&typeof r.note==='string'&&r.note.length<=500;}
let rows=[],storeError=false;
try{const data=JSON.parse(localStorage.getItem(KEY)||'[]');if(!Array.isArray(data)||!data.every(valid))throw Error('Invalid data');rows=data;}catch(e){storeError=true;}
function persist(next){if(storeError){toast('Не удалось прочитать хранилище. Текущие данные не перезаписаны.');return false}try{localStorage.setItem(KEY,JSON.stringify(next));rows=next;return true}catch(e){toast('Не удалось сохранить: проверьте свободное место и настройки браузера.');return false}}
const sorted=()=>[...rows].sort((a,b)=>b.when.localeCompare(a.when)||b.id.localeCompare(a.id));
const el=(tag,cl,txt)=>{const node=document.createElement(tag);if(cl)node.className=cl;if(txt!==undefined)node.textContent=txt;return node};
let active='records',period=30,editing=null,photo=null,crop={x:0,y:0,w:1,h:1},seq=0,busy=false,workerPromise=null;
let manualFields=new Set();for(const id of ['sys','dia','pulse'])$(id).addEventListener('input',()=>manualFields.add(id));
let timer;function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,4200)}
function panel(id){active=id;document.body.dataset.view=id;for(let v of ['records','stats','formPanel','settingsPanel'])$(v).hidden=(v!==id);$('chartBtn').classList.toggle('active',id==='stats');$('journalBtn').classList.toggle('active',id==='records');$('manualBtn').classList.toggle('active',id==='formPanel'&&!photo);window.scrollTo(0,0);if(id==='records')render();if(id==='stats')renderStats();}
function closeForm(){seq++;busy=false;photo=null;clearPhoto();panel('records');}
function dayLabel(s){const dt=new Date(s+'T12:00');const today=localDate(new Date());let yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);return s===today?'Сегодня, '+dt.toLocaleDateString('ru-RU',{day:'numeric',month:'long'}):s===localDate(yesterday)?'Вчера, '+dt.toLocaleDateString('ru-RU',{day:'numeric',month:'long'}):dt.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});}
function render(){
 if(!document.body.dataset.view)document.body.dataset.view=active;
 const latest=sorted()[0], hero=$('summary');hero.replaceChildren();
 if(!latest){hero.append(el('div','herolabel','ПОСЛЕДНЕЕ ИЗМЕРЕНИЕ'),el('div','heroempty','Начни с первого замера'),el('div','herofooter','Фото тонометра или ручной ввод'));}else{
 hero.append(el('div','herolabel','ПОСЛЕДНЕЕ ИЗМЕРЕНИЕ'));const vals=el('div','herovals');vals.append(el('span','',latest.sys),el('b','','/'),el('span','',latest.dia),el('small','','мм рт. ст.'));hero.append(vals);
 const ft=el('div','herofooter');ft.append(el('span','',dayLabel(latest.when.slice(0,10))+' · '+latest.when.slice(11)),el('span','',latest.pulse===null?'':'♥ '+latest.pulse+' уд/мин'));hero.append(ft)}
 $('count').textContent=rows.length?rows.length+' зам.':'';
 const list=$('list');list.replaceChildren();
 if(storeError){list.append(el('p','error','Хранилище недоступно. Не очищайте данные сайта.'));return}
 if(!rows.length){const empty=el('div','empty');empty.innerHTML='<svg viewBox="0 0 48 48"><rect x="4" y="4" width="40" height="40" rx="11"/><path d="M9 24h8l4-10 7 20 5-10h6"/></svg><h3>Здесь будет твоя история</h3><p class="small">Сфотографируй экран тонометра. Цифры заполнят поля, а ты проверишь и сохранишь запись.</p>';const b=el('button','primary','Сделать фото');b.addEventListener('click',()=>$('cameraInput').click());empty.append(b);list.append(empty);return}
 let d='',g;for(const r of sorted()){const key=r.when.slice(0,10);if(d!==key){d=key;list.append(el('div','day',dayLabel(d)));g=el('div','daygroup');list.append(g)}const b=el('button','record');b.type='button';b.setAttribute('aria-label',r.when.replace('T',' ')+': '+r.sys+'/'+r.dia+(r.pulse===null?'':', пульс '+r.pulse)+'. Редактировать');const left=el('div');left.append(el('div','time',r.when.slice(11)));if(r.pulse!==null)left.append(el('span','pulsepill','♥ '+r.pulse+' уд/мин'));if(r.note)left.append(el('div','notePreview',r.note));const right=el('div');const val=el('div','values');val.append(el('span','',r.sys),el('span','slash','/'),el('span','',r.dia));right.append(val,el('div','valueLabels','SYS　　 DIA'));b.append(left,right,el('span','chev','›'));b.addEventListener('click',()=>openForm(r));g.append(b)}
}
function clearPhoto(){const img=$('preview');if(img.src.startsWith('blob:'))URL.revokeObjectURL(img.src);img.removeAttribute('src');$('photoTools').hidden=true;$('ocrStatus').textContent='';}
function openForm(r=null){manualFields.clear();seq++;busy=false;editing=r?.id||null;photo=null;clearPhoto();$('formTitle').textContent=r?'Редактировать':'Новое измерение';$('sys').value=r?.sys??'';$('dia').value=r?.dia??'';$('pulse').value=r?.pulse??'';$('when').value=r?.when??nowField();$('note').value=r?.note??'';$('formNote').textContent='Введите показания прибора.';$('formError').textContent='';$('deleteEntry').hidden=!r;$('save').disabled=false;$('readCrop').disabled=false;panel('formPanel')}
$('entryForm').addEventListener('submit',e=>{e.preventDefault();if(busy)return;const r={id:editing||crypto.randomUUID(),sys:Number($('sys').value),dia:Number($('dia').value),pulse:$('pulse').value===''?null:Number($('pulse').value),when:$('when').value,note:$('note').value.trim()};if(!valid(r)){$('formError').textContent='Проверьте цифры: верхнее должно быть больше нижнего. Укажите дату и время.';return}if(!editing&&rows.some(x=>x.when===r.when&&x.sys===r.sys&&x.dia===r.dia&&x.pulse===r.pulse)&&!confirm('Такое измерение уже есть. Сохранить ещё одно?'))return; if(persist([...rows.filter(x=>x.id!==r.id),r])){closeForm();toast('Измерение сохранено')}});
$('deleteEntry').addEventListener('click',()=>{if(editing&&confirm('Удалить это измерение?')&&persist(rows.filter(r=>r.id!==editing))){closeForm();toast('Измерение удалено')}});
function renderStats(){
 const start=new Date();start.setHours(0,0,0,0);start.setDate(start.getDate()-period+1);const data=sorted().filter(r=>!period||r.when.slice(0,10)>=localDate(start));
 const a=$('averages');a.replaceChildren();
 const mean=(v)=>v.length?Math.round(v.reduce((x,y)=>x+y,0)/v.length):null;
 const make=(label,value)=>{let x=el('div','',label);x.append(el('strong','',value));a.append(x)}
 make('Среднее',data.length?mean(data.map(r=>r.sys))+'/'+mean(data.map(r=>r.dia)):'—');
 make('Минимум',data.length?Math.min(...data.map(r=>r.sys))+'/'+Math.min(...data.map(r=>r.dia)):'—');
 make('Максимум',data.length?Math.max(...data.map(r=>r.sys))+'/'+Math.max(...data.map(r=>r.dia)):'—');
 const days=new Map();[...data].reverse().forEach(r=>{let key=r.when.slice(0,10);if(!days.has(key))days.set(key,[]);days.get(key).push(r)});
 const points=[...days.entries()].map(([date,v])=>({date,sys:mean(v.map(r=>r.sys)),dia:mean(v.map(r=>r.dia)),pulse:mean(v.filter(r=>r.pulse!==null).map(r=>r.pulse))}));
 drawChart($('chart'),points,['sys','dia'],['#326e95','#258783'],230);drawChart($('pulsechart'),points,['pulse'],['#c45468'],180);
}
function drawChart(svg,pts,keys,colors,h){
 svg.replaceChildren();let vv=pts.flatMap(p=>keys.map(k=>p[k]).filter(v=>v!==null));
 const sn=(tag,atts,txt)=>{let e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(let [k,v] of Object.entries(atts))e.setAttribute(k,v);if(txt!==undefined)e.textContent=txt;svg.append(e);return e};
 if(!vv.length){sn('text',{x:180,y:h/2,'text-anchor':'middle',fill:'#718a94','font-size':14},'Пока нет измерений за этот период');return}
 const min=Math.max(0,Math.floor((Math.min(...vv)-8)/20)*20),max=Math.max(min+40,Math.ceil((Math.max(...vv)+8)/20)*20);
 const l=35,r=345,t=13,b=h-30,y=v=>b-(v-min)/(max-min)*(b-t),ts=pts.map(p=>Date.parse(p.date+'T12:00:00')),span=Math.max(1,ts.at(-1)-ts[0]),x=i=>pts.length===1?(l+r)/2:l+(ts[i]-ts[0])/span*(r-l);
 const step=(max-min)>120?40:20;for(let v=min;v<=max;v+=step){sn('line',{x1:l,x2:r,y1:y(v),y2:y(v),stroke:'#dce6e9','stroke-width':1});sn('text',{x:l-5,y:y(v)+4,'text-anchor':'end',fill:'#657f89','font-size':10},v)}
 keys.forEach((key,j)=>{let segments=[],seg=[];pts.forEach((p,i)=>{if(p[key]===null){if(seg.length)segments.push(seg);seg=[]}else seg.push([x(i),y(p[key]),p]);});if(seg.length)segments.push(seg);for(let s of segments){sn('polyline',{points:s.map(q=>q[0]+','+q[1]).join(' '),stroke:colors[j],fill:'none','stroke-width':2.4,'stroke-linecap':'round','stroke-linejoin':'round'});for(let [px,py,p] of s){let c=sn('circle',{cx:px,cy:py,r:3.3,fill:colors[j]});let title=document.createElementNS('http://www.w3.org/2000/svg','title');title.textContent=p.date+': '+p[key];c.append(title)}}});
 let labels=pts.length<=4?pts.map((_,i)=>i):[0,Math.round((pts.length-1)/2),pts.length-1];let last=-100;for(let i of labels){let px=x(i);if(px-last<37)continue;last=px;sn('text',{x:px,y:h-10,'text-anchor':i===0&&pts.length>1?'start':i===pts.length-1&&pts.length>1?'end':'middle',fill:'#657f89','font-size':11},pts[i].date.slice(8)+'.'+pts[i].date.slice(5,7))}
}
$('period').addEventListener('click',e=>{let b=e.target.closest('button[data-days]');if(!b)return;period=Number(b.dataset.days);[...$('period').children].forEach(x=>x.classList.toggle('selected',x===b));renderStats()});
function download(name,content,type){let url=URL.createObjectURL(new Blob([content],{type}));let a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}
$('exportJson').onclick=()=>download('pressure-'+localDate(new Date())+'.json',JSON.stringify({version:1,records:rows},null,2),'application/json');
const csv=s=>'"'+String(s).replace(/"/g,'""')+'"';
$('exportCsv').onclick=()=>download('pressure-'+localDate(new Date())+'.csv','\uFEFFДата;Время;Верхнее;Нижнее;Пульс;Заметка\r\n'+sorted().map(r=>[r.when.slice(0,10),r.when.slice(11),r.sys,r.dia,r.pulse??'',csv(/^[=+@\-\t\r]/.test(r.note)?"'"+r.note:r.note)].join(';')).join('\r\n'),'text/csv;charset=utf-8');
$('importJson').onclick=()=>$('jsonInput').click();$('jsonInput').onchange=async e=>{let f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>15000000)throw Error();let j=JSON.parse(await f.text());if(j.version!==1||!Array.isArray(j.records)||!j.records.every(valid))throw Error();let known=new Set(rows.map(r=>r.id)),add=j.records.filter(r=>{if(known.has(r.id))return false;known.add(r.id);return true});if(!confirm('Добавить '+add.length+' записей? Существующие останутся.'))return;if(persist([...rows,...add])){render();$('backupStatus').textContent='Добавлено '+add.length+' записей.'}}catch{$('backupStatus').textContent='Файл не является корректной резервной копией.'}};
$('journalBtn').onclick=()=>{seq++;busy=false;panel('records')};$('chartBtn').onclick=()=>{seq++;busy=false;panel('stats')};$('manualBtn').onclick=()=>openForm();$('cameraBtn').onclick=()=>$('cameraInput').click();$('galleryBtn').onclick=()=>$('galleryInput').click();$('settings').onclick=()=>{seq++;busy=false;panel('settingsPanel')};$('showRecords').onclick=()=>panel('records');$('closeSettings').onclick=()=>panel('records');$('cancel').onclick=closeForm;$('recapture').onclick=()=>$('cameraInput').click();
for(const id of ['cameraInput','galleryInput'])$(id).onchange=async e=>{let f=e.target.files[0];e.target.value='';if(!f)return;openForm();let token=seq;photo=f;$('photoTools').hidden=false;$('formNote').textContent='Проверьте цифры по фото перед сохранением.';$('ocrStatus').textContent='Открываю изображение…';try{let im=$('preview');im.src=URL.createObjectURL(f);await im.decode();if(seq!==token)return;crop={x:0,y:0,w:1,h:1};drawCrop();await runOCR();}catch{$('ocrStatus').textContent='Не удалось открыть фото. Попробуйте JPEG или PNG либо введите цифры вручную.';}};
function imageArea(){const im=$('preview'),r=im.getBoundingClientRect(),ratio=im.naturalWidth/im.naturalHeight,rr=r.width/r.height;let w=rr>ratio?r.height*ratio:r.width,h=rr>ratio?r.height:r.width/ratio;return {x:r.left+(r.width-w)/2,y:r.top+(r.height-h)/2,w,h,relx:(r.width-w)/2,rely:(r.height-h)/2}}
function drawCrop(){if(!$('preview').naturalWidth)return;const a=imageArea(),r=$('cropRect');r.style.left=(a.relx+crop.x*a.w)+'px';r.style.top=(a.rely+crop.y*a.h)+'px';r.style.width=(crop.w*a.w)+'px';r.style.height=(crop.h*a.h)+'px'}
let drag=null;function fraction(e){let a=imageArea();return{x:Math.min(1,Math.max(0,(e.clientX-a.x)/a.w)),y:Math.min(1,Math.max(0,(e.clientY-a.y)/a.h))}}
$('photoPreview').addEventListener('pointerdown',e=>{if(!$('preview').naturalWidth)return;drag=fraction(e);$('photoPreview').setPointerCapture(e.pointerId)});
$('photoPreview').addEventListener('pointermove',e=>{if(!drag)return;let p=fraction(e);if(Math.abs(p.x-drag.x)<.02||Math.abs(p.y-drag.y)<.02)return;crop={x:Math.min(p.x,drag.x),y:Math.min(p.y,drag.y),w:Math.abs(p.x-drag.x),h:Math.abs(p.y-drag.y)};drawCrop()});
$('photoPreview').addEventListener('pointerup',()=>drag=null);$('photoPreview').addEventListener('pointercancel',()=>drag=null);window.addEventListener('resize',drawCrop);
$('readCrop').onclick=()=>runOCR();
function canvasFromCrop(maxSize=1300){const im=$('preview'),c=document.createElement('canvas');let sw=Math.max(1,im.naturalWidth*crop.w),sh=Math.max(1,im.naturalHeight*crop.h),scale=Math.min(2,maxSize/Math.max(sw,sh));c.width=Math.max(1,Math.round(sw*scale));c.height=Math.max(1,Math.round(sh*scale));c.getContext('2d').drawImage(im,im.naturalWidth*crop.x,im.naturalHeight*crop.y,sw,sh,0,0,c.width,c.height);return c}
function grayCanvas(c){let d=document.createElement('canvas');d.width=c.width;d.height=c.height;let x=d.getContext('2d',{willReadFrequently:true});x.drawImage(c,0,0);let im=x.getImageData(0,0,d.width,d.height),a=im.data,hist=new Array(256).fill(0);for(let i=0;i<a.length;i+=4){let g=Math.round(.299*a[i]+.587*a[i+1]+.114*a[i+2]);a[i]=a[i+1]=a[i+2]=g;hist[g]++}let lo=0,hi=255,count=0,N=d.width*d.height;while(lo<254&&count<N*.045)count+=hist[lo++];count=0;while(hi>1&&count<N*.045)count+=hist[hi--];let den=Math.max(20,hi-lo);for(let i=0;i<a.length;i+=4){let g=Math.max(0,Math.min(255,(a[i]-lo)*255/den));a[i]=a[i+1]=a[i+2]=g}x.putImageData(im,0,0);return d}
function candidate(data){
 const candidates=(data.words||[]).filter(w=>/^\d{2,3}$/.test(w.text?.trim()||'')).map(w=>({v:Number(w.text),h:w.bbox.y1-w.bbox.y0,y:(w.bbox.y0+w.bbox.y1)/2,x:w.bbox.x0,confidence:w.confidence??0})).filter(w=>w.v>0&&w.v<400);
 const sorted=[...candidates].sort((a,b)=>b.h-a.h);let trio=null,best=-1;
 for(let i=0;i<Math.min(sorted.length,12);i++)for(let j=i+1;j<Math.min(sorted.length,12);j++)for(let k=j+1;k<Math.min(sorted.length,12);k++){
 let g=[sorted[i],sorted[j],sorted[k]].sort((a,b)=>a.y-b.y);if(g[1].y-g[0].y<Math.min(g[0].h,g[1].h)*.6||g[2].y-g[1].y<Math.min(g[1].h,g[2].h)*.6)continue;let [a,b,c]=g;if(a.v<=b.v||c.v>300)continue;let score=g.reduce((s,z)=>s+Math.max(0,z.confidence)+z.h*.8,0)-Math.abs(a.x-b.x)*.16-Math.abs(b.x-c.x)*.12;if(score>best){best=score;trio={sys:a.v,dia:b.v,pulse:c.v,raw:g.map(z=>z.v).join(' / '),source:'OCR'}}}
 if(trio)return trio;
 let lines=(data.text||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean),v=lines.map(x=>x.match(/\b\d{2,3}\b/g)).filter(x=>x?.length===1).map(x=>Number(x[0]));
 if(v.length===3&&v[0]>v[1]&&v[0]<400&&v[1]>0&&v[2]>0&&v[2]<=300)return {sys:v[0],dia:v[1],pulse:v[2],source:'OCR'};
 return null;
}
async function getWorker(){if(!workerPromise){workerPromise=Tesseract.createWorker('eng',1,{workerPath:'./worker.min.js',corePath:'./',langPath:'./',workerBlobURL:false,logger:m=>{if(active==='formPanel'&&busy)$('ocrStatus').textContent=(m.status==='recognizing text'?'Распознаю цифры…':'Подготавливаю распознавание…')+(m.progress?(' '+Math.round(m.progress*100)+'%'):'')}}).catch(e=>{workerPromise=null;throw e})}return workerPromise}
// 7-segment meter support: three large separate rows, with segment-mask matching.
const SEG={'1111110':0,'0110000':1,'1101101':2,'1111001':3,'0110011':4,'1011011':5,'1011111':6,'1110000':7,'1111111':8,'1111011':9};
function segments(c){
 const w=c.width,h=c.height,x=c.getContext('2d',{willReadFrequently:true}),d=x.getImageData(0,0,w,h).data;
 const hist=Array(256).fill(0),g=new Uint8Array(w*h);for(let i=0;i<g.length;i++){g[i]=Math.round((d[4*i]+d[4*i+1]+d[4*i+2])/3);hist[g[i]]++}let total=g.length,sum=hist.reduce((s,n,i)=>s+n*i,0),s=0,n=0,bt=0,th=125;for(let i=0;i<255;i++){n+=hist[i];s+=i*hist[i];if(n===0||n===total)continue;let f=n*(total-n)*(s/n-(sum-s)/(total-n))**2;if(f>bt){bt=f;th=i}}
 const p=(i,j)=>i>=0&&j>=0&&i<w&&j<h&&g[j*w+i]<th+1;
 function bands(vals,cut,gap){let out=[],a=-1,last=-1;for(let i=0;i<vals.length;i++){if(vals[i]>=cut){if(a<0)a=i;else if(i-last>gap){out.push([a,last+1]);a=i}last=i}}if(a>=0)out.push([a,last+1]);return out}
 let row=Array.from({length:h},(_,j)=>{let n=0;for(let i=0;i<w;i++)if(p(i,j))n++;return n});
 let rows=bands(row,Math.max(2,Math.round(w*.047),Math.max(...row)*.13),Math.max(3,Math.round(h*.013))).filter(([a,b])=>b-a>=h*.075&&b-a<h*.51);
 if(rows.length<3||rows.length>7)return null;
 let readings=[];
 for(let [y0,y1] of rows){
 let H=y1-y0,cols=Array.from({length:w},(_,i)=>{let count=0;for(let j=y0;j<y1;j++)if(p(i,j))count++;return count});
 let boxes=bands(cols,Math.max(2,H*.07),Math.max(2,Math.round(H*.045))).filter(([a,b])=>b-a>=H*.07&&b-a<=H*.9);
 let digits=[];
 for(let [x0,x1] of boxes){
 let top=y1,bot=y0;for(let i=x0;i<x1;i++)for(let j=y0;j<y1;j++)if(p(i,j)){top=Math.min(top,j);bot=Math.max(bot,j)}
 let B=bot-top+1,W=x1-x0;if(B<H*.67||B<12)continue;
 if(W/B<.22){digits.push({v:1,x:x0,h:B});continue}if(W/B>1.0)continue;
 function area(cx,cy,rx,ry){let yes=0,n=0;for(let i=Math.max(x0,Math.floor(x0+(cx-rx)*W));i<Math.min(x1,Math.ceil(x0+(cx+rx)*W));i++)for(let j=Math.max(top,Math.floor(top+(cy-ry)*B));j<Math.min(bot+1,Math.ceil(top+(cy+ry)*B));j++){n++;if(p(i,j))yes++}return yes/Math.max(1,n)}
 let probs=[area(.5,.08,.22,.07),area(.90,.27,.09,.13),area(.90,.73,.09,.13),area(.5,.92,.22,.07),area(.10,.73,.09,.13),area(.10,.27,.09,.13),area(.5,.50,.22,.07)];
 let scores=Object.entries(SEG).map(([mask,v])=>({v,err:probs.reduce((sum,z,i)=>sum+(mask[i]==='1'?1-z:z)**2,0)})).sort((a,b)=>a.err-b.err);
 if(scores[0].err<1.24&&scores[1].err-scores[0].err>.13)digits.push({v:scores[0].v,x:x0,h:B});
 }
 if(digits.length===2||digits.length===3)readings.push({value:Number(digits.map(d=>d.v).join('')),h:H});
 }
 if(readings.length===3&&readings[0].value>readings[1].value&&readings[0].value<400&&readings[1].value>0&&readings[2].value>0&&readings[2].value<=300)return{sys:readings[0].value,dia:readings[1].value,pulse:readings[2].value,source:'LCD'};
 return null
}
function subCanvas(source,x,y,w,h){const c=document.createElement('canvas');c.width=Math.round(source.width*w);c.height=Math.round(source.height*h);c.getContext('2d').drawImage(source,source.width*x,source.height*y,c.width,c.height,0,0,c.width,c.height);return c}
function screenCrop(source){
 const w=source.width,h=source.height,ctx=source.getContext('2d',{willReadFrequently:true}),d=ctx.getImageData(0,0,w,h).data,step=Math.max(2,Math.round(Math.min(w,h)/170));let bins=new Map(),n=0;
 for(let j=0;j<h;j+=step)for(let i=0;i<w;i+=step){n++;let k=(j*w+i)*4,r=d[k],g=d[k+1],b=d[k+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b);if(hi-lo<15||hi>245||lo<60||g<r-5||g< b-18)continue;let key=(r>>4)*256+(g>>4)*16+(b>>4);if(!bins.has(key))bins.set(key,{n:0,x:[],y:[]});let z=bins.get(key);z.n++;z.x.push(i);z.y.push(j)}
 let z=[...bins.values()].sort((a,b)=>b.n-a.n)[0];if(!z||z.n<n*.09)return null;z.x.sort((a,b)=>a-b);z.y.sort((a,b)=>a-b);let q=Math.floor(z.n*.012),l=z.x[q]/w,r=z.x[z.n-1-q]/w,t=z.y[q]/h,b=z.y[z.n-1-q]/h;if(r-l<.25||b-t<.3)return null;return {x:l,y:t,w:r-l,h:b-t}
}
function tryLCD(source){
 let result=segments(grayCanvas(source));if(result)return result;
 let screen=screenCrop(source),versions=[];
 if(screen){let {x,y,w,h}=screen;versions.push(subCanvas(source,x,y,w,h),subCanvas(source,x+w*.23,y,w*.69,h),subCanvas(source,x+w*.15,y,w*.72,h));}
 versions.push(subCanvas(source,.12,.10,.76,.80),subCanvas(source,.28,.13,.54,.66),subCanvas(source,.20,.13,.53,.70));
 for(let canvas of versions){result=segments(grayCanvas(canvas));if(result)return result}
 return null
}
// Bright cyan, connected glyphs on reflective dark displays, including
// horizontal two-number screens. Extract shape masks, not any fixed readings.
function illuminatedGroups(source,threshold=0){
 const w=source.width,h=source.height,n=w*h,rgba=source.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
 const tags=new Int32Array(n),stack=new Int32Array(n),components=[];
 for(let p=0;p<n;p++){const k=p*4,r=rgba[k],g=rgba[k+1],b=rgba[k+2];if(r>70&&b>135&&b-r>15+threshold&&g-r>6+threshold*.45)tags[p]=-1}
 let next=0;
 for(let p=0;p<n;p++){
  if(tags[p]!==-1)continue;let id=++next,head=0,tail=1,minX=w,minY=h,maxX=0,maxY=0;stack[0]=p;tags[p]=id;
  while(head<tail){const q=stack[head++],y=Math.floor(q/w),x=q-y*w;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const xx=x+dx,yy=y+dy;if(xx<0||xx>=w||yy<0||yy>=h)continue;const u=yy*w+xx;if(tags[u]===-1){tags[u]=id;stack[tail++]=u}}
  }
  const W=maxX-minX+1,H=maxY-minY+1,fill=tail/(W*H);
  if(H<Math.max(12,h*.012)||H>h*.94||W/H<.12||W/H>.92||fill<.13||fill>.91||tail<36||minX===0||maxX===w-1||minY===0||maxY===h-1)continue;
  components.push({id,x:minX,y:minY,w:W,h:H,cx:(minX+maxX)/2,cy:(minY+maxY)/2,area:tail});
 }
 let parts=components.sort((a,b)=>b.h-a.h).slice(0,75),best=null,bestScore=0;
 // Find similarly sized characters on a shared perspective-slanted baseline.
 for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
  const a=parts[i],b=parts[j],H=(a.h+b.h)/2,dx=b.cx-a.cx;if(Math.abs(dx)<H*1.4||Math.abs(dx)>H*14||Math.min(a.h,b.h)<Math.max(a.h,b.h)*.67)continue;
  let slope=(b.cy-a.cy)/dx;if(Math.abs(slope)>.57)continue;
  let line=parts.filter(z=>z.h>H*.67&&z.h<H*1.40&&Math.abs(z.cy-a.cy-slope*(z.cx-a.cx))<H*.24).sort((p,q)=>p.x-q.x);
  let groups=[];for(let z of line){let g=groups.at(-1),prev=g?.at(-1);if(!prev||z.x-prev.x-prev.w>H*.68){groups.push([z])}else if(z.x>=prev.x+prev.w*.70)g.push(z);}
  for(let k=0;k<groups.length-1;k++){
   let g1=groups[k],g2=groups[k+1];if(![2,3].includes(g1.length)||![2,3].includes(g2.length))continue;
   const space=g2[0].x-g1.at(-1).x-g1.at(-1).w;if(space>H*4.5||space<H*.68)continue;
   const gs=[g1,g2].flat(),mean=gs.reduce((s,o)=>s+o.h,0)/gs.length;
   if(gs.some(z=>Math.abs(z.h-mean)>mean*.30))continue;
   let score=mean*(gs.length===5?1.13:1)*(gs.length===6?1.08:1)-gs.reduce((s,z)=>s+Math.abs(z.cy-a.cy-slope*(z.cx-a.cx)),0)*.15;
   if(score>bestScore){bestScore=score;best=[g1,g2]}
  }
 }
 if(!best)return null;
 // Recompose isolated glyph silhouettes as dark-on-white, aligned upright.
 // Use OCR to identify digits; geometry alone never supplies a measurement.
 function groupCanvas(group){
  const c=document.createElement('canvas'),gh=100,gap=10,pad=20,widths=group.map(z=>Math.max(6,Math.round(gh*z.w/z.h)));
  c.width=pad*2+widths.reduce((s,v)=>s+v,0)+gap*(group.length-1);c.height=gh+pad*2;
  const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);let pos=pad;
  group.forEach((z,i)=>{const glyph=document.createElement('canvas');glyph.width=z.w;glyph.height=z.h;const gx=glyph.getContext('2d'),im=gx.createImageData(z.w,z.h);for(let y=0;y<z.h;y++)for(let x=0;x<z.w;x++){const k=(y*z.w+x)*4,v=tags[(z.y+y)*w+z.x+x]===z.id?0:255;im.data[k]=im.data[k+1]=im.data[k+2]=v;im.data[k+3]=255;}gx.putImageData(im,0,0);ctx.drawImage(glyph,pos,pad,widths[i],gh);pos+=widths[i]+gap});
  return c;
 }
 return best.map(g=>({canvas:groupCanvas(g),singles:g.map(z=>groupCanvas([z])),length:g.length}));
}
async function recognizeIlluminated(source,token){
 let groupSets=[illuminatedGroups(source,0),illuminatedGroups(source,10)].filter(Boolean);let results=[];
 for(const groups of groupSets){
  if(token!==seq)return null;
  const wr=await getWorker();if(token!==seq)return null;await wr.setParameters({tessedit_char_whitelist:'0123456789',tessedit_pageseg_mode:7});
  const vals=[];for(const g of groups){if(token!==seq)return null;let read=null;for(const mode of [7,8]){await wr.setParameters({tessedit_pageseg_mode:mode});let {data}=await wr.recognize(g.canvas);let t=data.text.trim();if(/^\d{2,3}$/.test(t)&&t.length===g.length&&data.confidence>=55){read=Number(t);break}}if(read===null){let digits='';for(const cv of g.singles){let digit=null;for(const mode of [10,13,8]){await wr.setParameters({tessedit_pageseg_mode:mode});let {data}=await wr.recognize(cv);let t=data.text.trim();if(/^\d$/.test(t)&&data.confidence>=45){digit=t;break}}if(digit===null){digits='';break}digits+=digit}if(digits.length===g.length)read=Number(digits)}if(read===null){vals.length=0;break;}vals.push(read);}
  if(vals.length===2&&vals[0]>vals[1]&&vals[0]<400&&vals[1]>0)results.push(vals);
 }
 if(!results.length)return null;
 if(results.some(v=>v[0]!==results[0][0]||v[1]!==results[0][1]))return null;
 return {sys:results[0][0],dia:results[0][1],pulse:null,source:'illuminated-horizontal'};
}

async function runOCR(){
 if(!photo||!$('preview').naturalWidth||busy)return;const token=++seq;busy=true;$('save').disabled=true;$('readCrop').disabled=true;$('ocrStatus').textContent='Распознаю…';
 try{
 let source=canvasFromCrop(),c=grayCanvas(source),result=await recognizeIlluminated(canvasFromCrop(2000),token);if(token!==seq)return;if(!result)result=tryLCD(source);
 if(!result){let wr=await getWorker();if(token!==seq)return;await wr.setParameters({tessedit_char_whitelist:'0123456789',tessedit_pageseg_mode:6});let data=await wr.recognize(c);result=candidate(data.data);
 if(!result){await wr.setParameters({tessedit_pageseg_mode:11});data=await wr.recognize(c);result=candidate(data.data)}}
 if(token!==seq)return;
 if(result){for(const id of ['sys','dia','pulse'])if(!manualFields.has(id))$(id).value=result[id]??'';$('ocrStatus').textContent=manualFields.size?'Распознано. Ваши ручные поправки сохранены. Сверьте цифры.':result.pulse===null?'Давление распознано. Пульс не виден: оставлен пустым. Сверьте цифры и сохраните.':'Цифры распознаны. Сверьте с экраном и нажмите «Сохранить».'}
 else $('ocrStatus').textContent='Не удалось уверенно разобрать показания. Выделите рамкой только дисплей или введите цифры вручную.';
 }catch(e){if(token===seq)$('ocrStatus').textContent='Распознавание не загрузилось. Попробуйте ещё раз или введите цифры вручную.'}
 finally{if(token===seq){busy=false;$('save').disabled=false;$('readCrop').disabled=false}}
}
render();
if(!$('build'))document.querySelector('.kicker').append(el('span','',' · Версия '+BUILD+' · Omron'));else $('build').textContent='· Версия '+BUILD+' · Omron';
if('serviceWorker' in navigator){
 const sw=navigator.serviceWorker;let registration=null,reloading=false,lastCheck=0,hadController=!!sw.controller;
 function refreshPage(){if(reloading||active==='formPanel')return;reloading=true;location.replace(new URL('./?v='+BUILD+'&refresh='+Date.now(),location.href))}
 sw.addEventListener('controllerchange',()=>{if(!hadController){hadController=true;return}if(active!=='formPanel'&&active!=='stats')refreshPage();else $('offline').textContent='Обновление готово. Откройте настройки после сохранения записи.'});
 async function checkUpdate(manual=false){
  if(!registration)return;lastCheck=Date.now();
  if(manual){$('update').disabled=true;$('offline').textContent='Проверяю обновление…'}
  try{
   await registration.update();
   const next=registration.installing||registration.waiting;
   if(next){
    next.postMessage('SKIP_WAITING');
    if(manual)await new Promise(resolve=>{let timer=setTimeout(resolve,15000);const done=()=>{if(['activated','redundant'].includes(next.state)){clearTimeout(timer);resolve()}};next.addEventListener('statechange',done);done()});
   }
   if(manual)refreshPage();
  }catch{$('offline').textContent='Сеть недоступна. Предыдущая версия и записи сохранены.'}
  finally{if(manual)$('update').disabled=false;}
 }
 $('update').onclick=()=>checkUpdate(true);
 sw.register('./sw.js',{updateViaCache:'none'}).then(async r=>{
  registration=r;await sw.ready;
  $('offline').textContent='Офлайн-режим подготовлен. Фото распознаются на устройстве.';
  r.addEventListener('updatefound',()=>{$('offline').textContent='Доступна новая версия.'});
  checkUpdate();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-lastCheck>60000)checkUpdate()});
 }).catch(()=>{$('offline').textContent='Офлайн-кэш пока недоступен; записи сохраняются локально.'});
}
