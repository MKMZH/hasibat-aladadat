const N=window.AndroidApp,$=s=>document.querySelector(s);
const I={home:'<path d="M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',bills:'<path d="M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21zM9 8h6M9 12h6"/>',chart:'<path d="M5 20v-6M12 20V4M19 20v-9"/>',gear:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',plus:'<path d="M12 5v14M5 12h14"/>',cam:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.2"/>',send:'<path d="M21 3 3 10l7 3 3 7zM21 3 10 13"/>',img:'<path d="M4 4h16v16H4zM4 16l5-5 5 5 2-2 4 4"/><circle cx="15" cy="9" r="1.3"/>',pdf:'<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6"/>',copy:'<path d="M9 9h11v11H9zM5 15H4V4h11v1"/>',edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',bin:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',x:'<path d="M6 6l12 12M18 6 6 18"/>'};
const ic=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const btn=(act,icon,label,cls='',q='')=>`<button class="btn ${cls}" data-act="${act}" ${q}>${icon?ic(icon):''}${label}</button>`;
let tab='home',draft,editId=null,photoFor=0,sel='*',metric='consumption',sheetId=null,fresh=null,paper=null;

function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2600)}
function go(t){tab=t;closeSheet();render();scrollTo(0,0)}
function render(){
  $('#nav').innerHTML=[['home','الرئيسية','home'],['bills','الفواتير','bills'],0,['compare','المقارنة','chart'],['settings','الإعدادات','gear']].map(b=>b?`<button data-act="tab" data-v="${b[0]}" class="${tab===b[0]?'on':''}">${ic(b[2])}<span>${b[1]}</span></button>`:`<button class="add" data-act="new" aria-label="فاتورة جديدة"><span>${ic('plus')}</span></button>`).join('');
  $('#view').innerHTML=V[tab]();
  $('#view').querySelectorAll('.flow').forEach(drawFlow);
}
// السلك: يتفرع على الشقق، سماكة كل فرع بقدر استهلاكها، وينوّر إذا دفعت
const pct=a=>a.previousConsumption>0?Math.round((a.consumption/a.previousConsumption-1)*100):null;
const flow=r=>`<div class="flow" data-id="${esc(r.id)}">${r.apartments.map((a,i)=>`<div class="row"><button class="who" data-act="apt" data-id="${esc(r.id)}" data-i="${i}"><strong>${esc(a.name)}</strong><span class="muted">${kwh(a.consumption)} ك.و.س${a.anomaly&&pct(a)?` <span class="hot">أعلى ${pct(a)}%</span>`:''}</span></button><span class="amt">${money(a.amount)}</span>${r.track?`<button class="pay ${a.paid?'on':''}" data-act="pay" data-id="${esc(r.id)}" data-i="${i}" aria-pressed="${!!a.paid}">${a.paid?'مدفوع':'باقي'}</button>`:''}</div>`).join('')}</div>`;
function drawFlow(el){
  const r=find(el.dataset.id);if(!r)return;
  const H=el.offsetHeight+14;let used=0;
  const p=[...el.querySelectorAll('.row')].map((n,i)=>{const a=r.apartments[i],s=26*a.consumption/(r.totalConsumption||1),w=Math.max(1.5,s),x=24+used+s/2,y=n.offsetTop+n.offsetHeight/2+14;used+=s;
    const d=`M${x} 0V${y-14}Q${x} ${y} ${x-14} ${y}H0`;
    return `<path class="off" d="${d}" stroke-width="${w}"/>`+(r.track&&a.paid?`<path class="on ${fresh===r.id+i?'fresh':''}" pathLength="1" d="${d}" stroke-width="${w}"/>`:'')}).join('');
  el.insertAdjacentHTML('afterbegin',`<svg viewBox="0 0 62 ${H}" height="${H}" aria-hidden="true">${p}</svg>`);
}
const total=r=>{const m=money(r.billAmount);return `<div class="big ${m.length>8?'long':''}">${m}</div><p class="due">${!r.track?`<span class="muted">ريال · ${kwh(r.totalConsumption)} ك.و.س</span>`:isDue(r)?`ريال، باقي منها <b>${money(owed(r))}</b>`:'ريال، <b>والكل دفع</b>'}</p>`};
const billItem=r=>`<button class="item" data-act="bill" data-id="${esc(r.id)}"><span><strong>${esc(r.billLabel)}</strong><span class="muted">${kwh(r.totalConsumption)} ك.و.س${r.track?(isDue(r)?` · <span class="volt">باقي ${money(owed(r))}</span>`:' · مدفوعة'):''}</span></span><b>${money(r.billAmount)}</b></button>`;

const V={
home(){
  const rs=records(),r=rs[0];
  if(!r) return `<h1>ما عندك فواتير</h1><p class="muted" style="margin-top:8px">أضف أول فاتورة واكتب قراءات العدادات، والتطبيق يقسمها على الشقق.</p><div class="stack block">${btn('new','plus','فاتورة جديدة','main')}${btn('import','','استيراد نسخة احتياطية')}</div>`;
  const old=rs.slice(1).filter(isDue),b=backupCfg(),p=rs[1],d=p?.totalConsumption>0?Math.round((r.totalConsumption/p.totalConsumption-1)*100):null,q=`data-id="${esc(r.id)}"`;
  return `<div class="between"><h2>${esc(r.billLabel)}</h2><span class="muted">${esc(showDate(r.billDate))}</span></div>${total(r)}${flow(r)}
  <div class="grid2 gap">${btn('receipt','img','إيصال','main',q)}${btn('wa','send','واتساب','',q)}</div>
  <div class="note between"><span>إجمالي الاستهلاك</span><span><b>${kwh(r.totalConsumption)}</b> ك.و.س${d===null?'':` <span class="${d>=25?'hot':'muted'}">${d>0?`أعلى ${d}%`:d<0?`أقل ${-d}%`:'نفس السابق'}</span>`}</span></div>
  ${old.length?`<section class="block"><h2>متأخرات سابقة: <span class="volt">${money(old.reduce((s,x)=>s+owed(x),0))}</span> ريال</h2>${old.map(billItem).join('')}</section>`:''}
  ${b.enabled==='نعم'&&b.nextPromptAt&&new Date()>=new Date(b.nextPromptAt)?`<div class="note"><p>حان موعد النسخة الاحتياطية.</p><div style="margin-top:10px">${btn('shareBackup','','مشاركة النسخة')}</div></div>`:''}`;
},
bills(){
  const rs=records(),ys=[...new Set(rs.map(yearOf))].sort().reverse();
  return `<h1>الفواتير</h1>${ys.map(y=>{const l=rs.filter(r=>yearOf(r)===y);return `<section><div class="between"><div><h2>${y}</h2><span class="muted">${money(l.reduce((s,r)=>s+(+r.billAmount||0),0))} ريال</span></div><button class="pay" data-act="yearPdf" data-v="${y}">تقرير السنة PDF</button></div>${l.map(billItem).join('')}</section>`}).join('')||'<p class="muted block">ما فيه فواتير محفوظة.</p>'}`;
},
entry(){
  return `<div class="between"><h1>${editId?'تعديل الفاتورة':'فاتورة جديدة'}</h1><button class="icon" data-act="cancelEntry" aria-label="إغلاق">${ic('x')}</button></div>
  <div class="stack gap"><label class="f">وصف الفاتورة<input id="billLabel" value="${esc(draft.billLabel)}" enterkeyhint="next"></label><label class="f">مبلغ الفاتورة بالريال<input id="billAmount" class="num" inputmode="decimal" enterkeyhint="next" value="${esc(draft.billAmount)}"></label></div>
  <section class="block"><h2>قراءات العدادات</h2>${draft.apartments.map((a,i)=>`<div class="meter"><div class="between"><strong>${esc(a.name)}</strong><button class="icon" data-act="photo" data-i="${i}" aria-label="صورة عداد ${esc(a.name)}">${a.photo?`<img class="thumb" src="photos/${esc(a.photo)}.jpg" alt="">`:ic('cam')}</button></div><div class="reads"><label class="f">السابقة<input class="num" data-k="previous" data-i="${i}" inputmode="decimal" enterkeyhint="next" value="${esc(a.previous)}"></label><label class="f curr">الحالية<input class="num" data-k="current" data-i="${i}" inputmode="decimal" enterkeyhint="next" value="${esc(a.current)}"></label></div><p class="muted live"></p></div>`).join('')}</section>
  <div class="stack gap">${btn('save','',editId?'حفظ التعديل':'احسب واحفظ','main')}${editId?'':btn('clearDraft','','مسح القراءات')}</div>`;
},
compare(){
  const rs=records(),names=[...new Set(rs.flatMap(r=>r.apartments.map(a=>a.name)))];if(!names.includes(sel))sel='*';
  if(!rs.length) return '<h1>المقارنة</h1><p class="muted block">تظهر المقارنة بعد حفظ أول فاتورة.</p>';
  const amt=metric==='amount',pts=rs.map(r=>{if(sel==='*')return {r,v:+(amt?r.billAmount:r.totalConsumption)||0};const a=r.apartments.find(x=>x.name===sel);return a&&{r,v:+a[metric]||0,hot:a.anomaly}}).filter(Boolean);
  const show=pts.slice(0,12).reverse(),max=Math.max(...show.map(p=>p.v),1),f=amt?money:kwh,unit=amt?'ريال':'ك.و.س',avg=pts.reduce((s,p)=>s+p.v,0)/pts.length,top=pts.reduce((a,b)=>b.v>a.v?b:a),hot=rs[0].apartments.filter(a=>a.anomaly);
  return `<h1>المقارنة</h1><div class="chips">${['*',...names].map(n=>`<button class="chip ${sel===n?'on':''}" data-act="sel" data-v="${esc(n)}">${n==='*'?'كل الشقق':esc(n)}</button>`).join('')}</div>
  <div class="grid2" style="margin-top:12px">${[['consumption','الاستهلاك'],['amount','المبلغ']].map(([k,l])=>btn('metric','',l,metric===k?'picked':'',`data-v="${k}" aria-pressed="${metric===k}"`)).join('')}</div>
  <div class="bars">${show.map((p,i)=>`<div class="bar ${i===show.length-1?'last':''} ${p.hot?'up':''}"><span class="muted">${esc(shortLabel(p.r))}</span><div class="t"><i style="width:${p.v/max*62}%"></i><span>${f(p.v)}</span></div></div>`).join('')}</div>
  <div class="note"><div class="between"><span>المتوسط</span><span><b>${f(avg)}</b> ${unit}</span></div><div class="between" style="margin-top:6px"><span>الأعلى: ${esc(shortLabel(top.r))}</span><span><b>${f(top.v)}</b> ${unit}</span></div></div>
  <section class="block"><h2>ارتفاع في آخر فاتورة</h2>${hot.map(a=>`<div class="item"><span>${esc(a.name)}</span><span class="hot">أعلى ${pct(a)}% من السابقة</span></div>`).join('')||`<p class="muted" style="margin-top:6px">${rs.length>1?'ما فيه شقة زاد استهلاكها 25% أو أكثر.':'تحتاج فاتورتين على الأقل للمقارنة.'}</p>`}</section>`;
},
settings(){
  const c=config(),x=extra(),b=backupCfg(),opt=(l,v)=>l.map(([k,t])=>`<option value="${k}" ${String(k)===String(v)?'selected':''}>${t}</option>`).join('');
  return `<h1>الإعدادات</h1>
  <section><h2>الشقق</h2><p class="muted">إذا كتبت رقم الجوال، زر واتساب يفتح محادثة الساكن مباشرة.</p>${c.apartmentNames.map((n,i)=>`<div class="note"><div class="between" style="align-items:end"><label class="f" style="flex:1">الاسم<input data-name="${i}" value="${esc(n)}"></label>${c.apartmentCount>1?`<button class="icon" data-act="delApt" data-i="${i}" aria-label="حذف ${esc(n)}">${ic('bin')}</button>`:''}</div><label class="f" style="margin-top:8px">رقم الجوال (اختياري)<input class="num" data-phone="${i}" type="tel" value="${esc(c.phones[i])}" placeholder="05xxxxxxxx"></label></div>`).join('')}<div style="margin-top:12px">${btn('addApt','plus','إضافة شقة')}</div></section>
  <section><h2>التنبيه والقفل</h2><button class="sw" role="switch" aria-checked="${x.remindOn}" data-act="remind"><span>ذكّرني بقراءة العدادات</span><i></i></button>
  ${x.remindOn?`<div class="grid2"><label class="f">يوم من كل شهر<select id="rDay">${opt(Array.from({length:28},(_,i)=>[i+1,i+1]),x.remindDay)}</select></label><label class="f">الساعة<select id="rHour">${opt(Array.from({length:24},(_,h)=>[h,`${h%12||12} ${h<12?'صباحًا':'مساءً'}`]),x.remindHour)}</select></label></div>`:''}
  <button class="sw" role="switch" aria-checked="${x.lock}" data-act="lock"><span>قفل التطبيق بالبصمة</span><i></i></button></section>
  <section><h2>رسائل واتساب</h2><div class="stack" style="margin-top:8px">${btn('msg','','رسالة الشقة الواحدة','','data-v="one"')}${btn('msg','','رسالة الفاتورة كاملة','','data-v="full"')}</div></section>
  <section><h2>النسخ الاحتياطي</h2><p class="muted">النسخة فيها الفواتير والدفع والإعدادات، بدون صور العدادات.</p><div class="stack" style="margin-top:10px">${btn('shareBackup','send','مشاركة نسخة','main')}<div class="grid2">${btn('saveBackup','','حفظ في الجوال')}${btn('import','','استيراد نسخة')}</div>
  <label class="f">ذكّرني بالنسخ عند فتح التطبيق<select id="bFreq">${opt([['لا','بدون تذكير'],['يومي','كل يوم'],['أسبوعي','كل أسبوع'],['شهري','كل شهر'],['سنوي','كل سنة']],b.enabled==='نعم'?b.frequency:'لا')}</select></label></div></section>`;
}};

function sheet(html,id=null){const s=$('#sheet'),p=$('.panel');p.classList.toggle('rise',s.hidden);s.hidden=false;p.innerHTML=html;p.scrollTop=0;sheetId=id;paper=null;document.body.style.overflow='hidden';p.querySelectorAll('.flow').forEach(drawFlow)}
function closeSheet(){$('#sheet').hidden=true;document.body.style.overflow='';sheetId=paper=null}
const cap=(t,s='')=>`<div class="between"><div><h2>${esc(t)}</h2>${s?`<span class="muted">${esc(s)}</span>`:''}</div><button class="icon" data-act="closeSheet" aria-label="إغلاق">${ic('x')}</button></div>`;
function billSheet(id){
  const r=find(id),q=`data-id="${esc(id)}"`;
  sheet(`${cap(r.billLabel,showDate(r.billDate))}${total(r)}${flow(r)}${r.track?'':btn('track','','سجّل الدفع لهذي الفاتورة','',q)}<div class="grid2 gap">${btn('receipt','img','إيصال','main',q)}${btn('wa','send','واتساب','',q)}${btn('pdf','pdf','PDF','',q)}${btn('copy','copy','نسخ','',q)}${btn('edit','edit','تعديل','',q)}${btn('del','bin','حذف','danger',q)}</div>`,id);
}
function aptSheet(id,i){
  const r=find(id),a=r.apartments[i],p=pct(a),q=`data-id="${esc(id)}" data-i="${i}"`,li=(k,v)=>`<div class="item"><span class="muted">${k}</span><span>${v}</span></div>`;
  sheet(`${cap(a.name,r.billLabel)}<div class="big">${money(a.amount)}</div><p class="due muted">ريال</p>${li('القراءة السابقة',kwh(a.previous))}${li('القراءة الحالية',kwh(a.current))}${li('الاستهلاك',kwh(a.consumption)+' ك.و.س')}${li('من إجمالي الفاتورة',share(a))}${p===null?'':li('مقارنة بالفاتورة السابقة',p>0?`<span class="${a.anomaly?'hot':''}">أعلى ${p}%</span>`:p<0?`أقل ${-p}%`:'نفس الاستهلاك')}${a.photo?`<img class="preview" src="photos/${esc(a.photo)}.jpg" alt="صورة العداد">`:''}<div class="grid2 gap">${btn('waOne','send','واتساب','main',q)}${btn('receipt','img','إيصال','',q)}</div>`);
}
function paperSheet(title,sub,src,name,mime,data){sheet(`${cap(title,sub)}<img class="preview" src="${src}" alt="${esc(title)}"><div class="grid2">${btn('paperShare','send','مشاركة','main')}${btn('paperSave','','حفظ في الجوال')}</div>`);paper=[name.replace(/[^\p{L}\p{N} ._-]/gu,'').trim(),mime,data]}
const pdfSheet=(pages,title)=>paperSheet(title,pages.length===1?'صفحة واحدة':`عدد الصفحات ${pages.length}`,pages[0].toDataURL('image/jpeg',.8),title+'.pdf','application/pdf',toPdf(pages));
function live(){
  const sum0=toNum(draft.billAmount),v=draft.apartments.map(a=>toNum(a.current)-toNum(a.previous)),ok=v.every(x=>x>=0),sum=v.reduce((s,x)=>s+x,0);
  document.querySelectorAll('.meter').forEach((m,i)=>{const bad=v[i]<0,p=m.querySelector('.live');m.querySelector('.curr').classList.toggle('bad',bad);p.classList.toggle('hot',bad);p.textContent=bad?'الحالية أقل من السابقة':Number.isNaN(v[i])?'':`${kwh(v[i])} ك.و.س`+(ok&&sum0>0&&sum>0?`، عليها ${money(v[i]/sum*sum0)} ريال`:'')});
}
const saveDraft=()=>{if(!editId)write('draft',{...draft,billDate:today()})};
const freshDraft=()=>{draft=nextDraft();write('draft',draft)};
function openEntry(keep){const y=scrollY;tab='entry';closeSheet();render();live();scrollTo(0,keep?y:0)}
const leaveEntry=()=>{editId=null;draft=loadDraft()};
const dropPhotos=l=>l.forEach(a=>a.photo&&N.deletePhoto(a.photo));
const b64=s=>{const u=new TextEncoder().encode(s);let o='';for(let i=0;i<u.length;i+=8192)o+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(o)};
function backup(how){const d=new Date();N[how](`electricity_backup_${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}.json`,'application/json',b64(JSON.stringify(payload(),null,2)));const b=backupCfg();if(b.enabled==='نعم')write('backup',{...b,lastPromptAt:d.toISOString(),nextPromptAt:nextBackup(b.frequency)});if(tab==='home')render()}
// الشقق تغيرت: نحافظ على القراءات اللي انكتبت
function syncDraft(){const d=read('draft',null),n=nextDraft();n.apartments=n.apartments.map(a=>d?.apartments?.find(x=>x.name===a.name)||a);n.billAmount=d?.billAmount||'';write('draft',n);draft=loadDraft();render()}

const A={
tab:d=>{leaveEntry();go(d.v)},
new:()=>{leaveEntry();openEntry()},
closeSheet,
cancelEntry:()=>{leaveEntry();go('home')},
save(){
  const id=editId,old=id&&find(id);let r;
  try{r=calculate(draft,id)}catch(e){return toast(e.message)}
  if(old)dropPhotos(old.apartments.filter(a=>!r.apartments.some(b=>b.photo===a.photo)));
  editId=null;
  // تعديل آخر فاتورة يغير القراءات السابقة للفاتورة الجاية، إلا إذا بدأ يكتبها
  if(!id||(records()[0].id===id&&!read('draft',null)?.apartments?.some(a=>a.current)))freshDraft();else draft=loadDraft();
  go(records()[0].id===r.id?'home':'bills');toast(id?'تم حفظ التعديل':'تم حفظ الفاتورة');
},
clearDraft(){if(!confirm('تمسح المبلغ والقراءات الحالية؟'))return;dropPhotos(draft.apartments);freshDraft();openEntry()},
pay(d){
  const rs=records(),r=rs.find(x=>x.id===d.id),a=r.apartments[d.i],s=sheetId,y=$('.panel').scrollTop;
  a.paid=!a.paid;if(a.paid)a.paidAt=new Date().toISOString();else delete a.paidAt;write('records',rs);
  if(!s&&a.paid)fresh=d.id+d.i;render();
  if(s){if(a.paid)fresh=d.id+d.i;billSheet(s);$('.panel').scrollTop=y}fresh=null;
},
track(d){const rs=records();rs.find(x=>x.id===d.id).track=true;write('records',rs);render();billSheet(d.id)},
bill:d=>billSheet(d.id),apt:d=>aptSheet(d.id,+d.i),
wa:d=>N.shareText(fullText(find(d.id)),'مشاركة الفاتورة'),
waOne(d){const r=find(d.id),a=r.apartments[d.i],c=config(),p=phone(c.phones[c.apartmentNames.indexOf(a.name)]),t=oneText(r,a);p?N.openUrl(`https://wa.me/${p}?text=${encodeURIComponent(t)}`):N.shareText(t,a.name)},
copy:d=>{N.copy(fullText(find(d.id)));toast('تم النسخ')},
async receipt(d){const r=find(d.id),a=d.i===undefined?null:r.apartments[d.i],u=(await drawReceipt(r,a)).toDataURL('image/png');paperSheet('الإيصال',a?a.name:r.billLabel,u,`${r.billLabel}${a?' '+a.name:''}.png`,'image/png',u.split(',')[1])},
async pdf(d){const r=find(d.id);pdfSheet(await billPages(r),r.billLabel)},
async yearPdf(d){pdfSheet(await yearPages(d.v),`تقرير الكهرباء ${d.v}`)},
paperShare:()=>N.shareData(...paper),paperSave:()=>N.saveData(...paper),
edit(d){const r=find(d.id);editId=r.id;draft={billLabel:r.billLabel,billAmount:String(r.billAmount),apartments:r.apartments.map(a=>({name:a.name,previous:String(a.previous),current:String(a.current),photo:a.photo}))};openEntry()},
del(d){const r=find(d.id);if(!confirm(`تحذف «${r.billLabel}»؟ ما تقدر ترجعها بعد الحذف.`))return;dropPhotos(r.apartments);write('records',records().filter(x=>x.id!==d.id));closeSheet();render();toast('تم حذف الفاتورة')},
photo(d){photoFor=+d.i;const a=draft.apartments[photoFor];a.photo?sheet(`${cap('صورة العداد',a.name)}<img class="preview" src="photos/${esc(a.photo)}.jpg" alt=""><div class="grid2">${btn('takePhoto','cam','صورة جديدة','main')}${btn('dropPhoto','bin','حذف','danger')}</div>`):A.takePhoto()},
takePhoto(){closeSheet();$('#photoInput').click()},
dropPhoto(){const a=draft.apartments[photoFor];if(!editId)N.deletePhoto(a.photo);delete a.photo;saveDraft();openEntry(1)},
sel:d=>{sel=d.v;render()},metric:d=>{metric=d.v;render()},
addApt(){const c=config();let n=c.apartmentCount+1;while(c.apartmentNames.includes(`الشقة ${n}`))n++;c.apartmentNames.push(`الشقة ${n}`);c.phones.push('');c.apartmentCount++;write('config',c);syncDraft()},
delApt(d){const c=config();if(!confirm(`تحذف «${c.apartmentNames[d.i]}» من الفواتير الجاية؟ الفواتير السابقة ما تتغير.`))return;c.apartmentNames.splice(d.i,1);c.phones.splice(d.i,1);c.apartmentCount--;write('config',c);syncDraft()},
remind(){const x=extra(),on=!x.remindOn;setExtra({remindOn:on});N.reminder(on,x.remindDay,x.remindHour);render()},
lock(){const on=!extra().lock;if(!N.lock(on))return toast('فعّل البصمة أو قفل الشاشة من إعدادات جوالك أول');setExtra({lock:on});render();toast(on?'القفل شغال':'تم إيقاف القفل')},
msg(d){sheet(`${cap(d.v==='one'?'رسالة الشقة الواحدة':'رسالة الفاتورة كاملة')}<p class="muted" style="margin:8px 0">الكلمات بين الأقواس تتبدل ببيانات الفاتورة وقت الإرسال، فاتركها مثل ما هي.</p><label class="f">نص الرسالة<textarea id="msgText" dir="auto">${esc(d.v==='one'?extra().oneMsg:ui().whatsappTemplate)}</textarea></label><div class="grid2" style="margin-top:12px">${btn('saveMsg','','حفظ','main',`data-v="${d.v}"`)}${btn('resetMsg','','النص الأصلي','',`data-v="${d.v}"`)}</div>`)},
saveMsg(d){const t=$('#msgText').value.trim();if(!t)return toast('اكتب نص الرسالة');d.v==='one'?setExtra({oneMsg:t}):write('ui',{...ui(),whatsappTemplate:t});closeSheet();toast('تم الحفظ')},
resetMsg:d=>{$('#msgText').value=d.v==='one'?ONE_MSG:FULL_MSG},
shareBackup:()=>backup('shareData'),saveBackup:()=>backup('saveData'),
import:()=>$('#importInput').click()
};

document.addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b)return;if(b.tagName==='BUTTON')navigator.vibrate?.(8);try{await A[b.dataset.act](b.dataset)}catch(x){console.error(x);toast('صار خطأ، جرّب مرة ثانية')}});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='billLabel')draft.billLabel=t.value.trim();else if(t.id==='billAmount')draft.billAmount=t.value;else if(t.dataset.k)draft.apartments[t.dataset.i][t.dataset.k]=t.value;else return;saveDraft();live()});
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.target.tagName!=='INPUT')return;e.preventDefault();const l=[...document.querySelectorAll('#billLabel,#billAmount,[data-k=current]')],n=l.find(x=>e.target.compareDocumentPosition(x)&4);n?n.focus():e.target.blur()});
const typing=()=>document.body.classList.toggle('typing',/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName));
document.addEventListener('focusin',typing);document.addEventListener('focusout',()=>setTimeout(typing,60));
function rename(t){
  const c=config(),i=+t.dataset.name,old=c.apartmentNames[i],nw=t.value.trim();
  if(!nw||nw===old) return t.value=old;
  if(c.apartmentNames.includes(nw)){t.value=old;return toast('الاسم مستخدم لشقة ثانية')}
  c.apartmentNames[i]=nw;write('config',c);
  const d=read('draft',null);if(d?.apartments?.[i]){d.apartments[i].name=nw;write('draft',d)}
  const rs=records();
  if(rs.some(r=>r.apartments.some(a=>a.name===old))&&confirm(`تغيّر «${old}» إلى «${nw}» في الفواتير السابقة بعد؟ هذا يخلي المقارنة تستمر.`)){rs.forEach(r=>r.apartments.some(a=>a.name===nw)||r.apartments.forEach(a=>{if(a.name===old)a.name=nw}));write('records',rs)}
  draft=loadDraft();toast('تم تغيير الاسم');
}
async function importFile(f){
  let p;try{p=JSON.parse(await f.text())}catch{return toast('الملف مو نسخة احتياطية من التطبيق')}
  if(records().length&&!confirm('الاستيراد يستبدل الفواتير الموجودة في التطبيق. تكمل؟'))return;
  try{restore(p)}catch(x){return toast(x.message)}
  draft=loadDraft();go('home');toast('تم استيراد النسخة');
}
async function addPhoto(f){
  try{
    const m=await createImageBitmap(f),k=Math.min(1,1100/Math.max(m.width,m.height)),c=document.createElement('canvas');c.width=m.width*k;c.height=m.height*k;c.getContext('2d').drawImage(m,0,0,c.width,c.height);
    const id='m'+Date.now(),a=draft.apartments[photoFor];if(!N.savePhoto(id,c.toDataURL('image/jpeg',.75).split(',')[1]))throw 0;
    if(a.photo&&!editId)N.deletePhoto(a.photo);a.photo=id;saveDraft();openEntry(1);
  }catch{toast('ما قدرت أحفظ الصورة')}
}
document.addEventListener('change',async e=>{
  const t=e.target;
  if(t.dataset.name) rename(t);
  else if(t.dataset.phone){const c=config();if(t.value&&!phone(t.value))toast('تأكد من رقم الجوال');c.phones[t.dataset.phone]=t.value.trim();write('config',c)}
  else if(t.id==='rDay'||t.id==='rHour'){setExtra({remindDay:+$('#rDay').value,remindHour:+$('#rHour').value});const x=extra();N.reminder(true,x.remindDay,x.remindHour)}
  else if(t.id==='bFreq'){const on=t.value!=='لا',b=backupCfg();write('backup',{...b,enabled:on?'نعم':'لا',frequency:on?t.value:b.frequency,nextPromptAt:on?nextBackup(t.value):''})}
  else if(t.files?.[0]){const f=t.files[0];await (t.id==='importInput'?importFile(f):addPhoto(f));t.value=''}
});
window.__back=()=>{if(!$('#sheet').hidden){closeSheet();return true}if(tab!=='home'){leaveEntry();go('home');return true}return false};
window.__new=()=>A.new();
migrate();draft=loadDraft();render();
document.fonts.ready.then(()=>{if(tab==='home'&&$('#sheet').hidden)render()});
