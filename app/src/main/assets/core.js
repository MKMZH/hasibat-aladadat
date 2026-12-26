// الحساب والبيانات. نفس مفاتيح الحفظ القديمة عشان تبقى الفواتير السابقة
const KEYS={records:'electricity_splitter_records_v5',config:'electricity_splitter_config_v5',draft:'electricity_splitter_draft_v5',backup:'electricity_splitter_backup_settings_v5',ui:'electricity_splitter_ui_settings_v5',extra:'wamda_extra_v1'};
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(KEYS[k]))??d}catch{return d}};
const write=(k,v)=>localStorage.setItem(KEYS[k],JSON.stringify(v));
const LINE='➖➖➖➖➖➖➖➖➖➖';
const FULL_MSG=`⚡ حساب العدادات المشتركة ⚡\n${LINE}\n📅 التاريخ: {{date}}\n${LINE}\n💰 المبلغ الإجمالي: {{billAmount}} ريال\n🔢 عدد العدادات: {{apartmentCount}}\n🧾 وصف الدورة: {{billLabel}}\n${LINE}\n\n{{apartments}}\n🙏 شكراً لاستخدامك تطبيق العدادات المشتركة`;
const ONE_MSG=`السلام عليكم\nهذا حساب {{name}} من {{billLabel}}\n\nالقراءة السابقة: {{previous}}\nالقراءة الحالية: {{current}}\nالاستهلاك: {{consumption}} ك.و.س\n\nالمبلغ المطلوب: {{amount}} ريال`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const money=v=>Number(v||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const kwh=v=>Number(v||0).toLocaleString('en-US',{maximumFractionDigits:2});
const digits=s=>String(s??'').replace(/[٠-٩]/g,d=>d.charCodeAt(0)-0x660).replace(/[۰-۹]/g,d=>d.charCodeAt(0)-0x6F0);
const toNum=s=>{const t=digits(s).replace(/٫/g,'.').replace(/[,٬\s]/g,'');return /^(\d+\.?\d*|\.\d+)$/.test(t)?Number(t):NaN};
const MONTHS=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${String(d.getFullYear()).slice(-2)}`};
const lastMonthLabel=()=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-1);return `فاتورة ${MONTHS[d.getMonth()]} ${d.getFullYear()}`};
const showDate=v=>{const m=/^(\d{4})-(\d\d)-(\d\d)/.exec(v||'');return m?`${m[3]}/${m[2]}/${m[1].slice(-2)}`:(v||'-')};
const shortLabel=r=>String(r.billLabel||showDate(r.billDate)).replace(/^فاتورة\s+/,'').replace(/\s20(\d\d)$/,' $1');
const yearOf=r=>{const l=/20\d\d/.exec(r.billLabel||'');if(l)return l[0];const d=/^(\d{4})-|\/(\d\d)$/.exec(r.billDate||'');if(d)return d[1]||'20'+d[2];return String(new Date(r.createdAt||Date.now()).getFullYear())};

const records=()=>{const r=read('records',[]);return Array.isArray(r)?r.filter(x=>x&&Array.isArray(x.apartments)):[]};
const find=id=>records().find(r=>r.id===id);
function config(){
  const c={apartmentCount:3,fixedNamesEnabled:'لا',quickModeEnabled:'لا',...read('config',{})};
  const n=c.apartmentCount>0?Math.floor(c.apartmentCount):3;
  c.apartmentCount=n;
  c.apartmentNames=Array.from({length:n},(_,i)=>String(c.apartmentNames?.[i]||'').trim()||`الشقة ${i+1}`);
  c.phones=Array.from({length:n},(_,i)=>c.phones?.[i]||'');
  return c;
}
const extra=()=>({remindOn:false,remindDay:1,remindHour:18,lock:false,oneMsg:ONE_MSG,...read('extra',{})});
const setExtra=o=>write('extra',{...extra(),...o});
const ui=()=>({whatsappTemplate:FULL_MSG,...read('ui',{})});
const backupCfg=()=>({email:'',frequency:'شهري',enabled:'لا',lastPromptAt:'',nextPromptAt:'',...read('backup',{})});

// أول تشغيل بعد التحديث: الفواتير القديمة ما كان فيها تسجيل دفع، فما نحسبها ديون.
// وأسماء الشقق في النسخة القديمة ممكن تكون محفوظة في المسودة بس، فناخذها منها
function migrate(){
  if(read('extra',{}).since) return;
  const rs=records(),c=config(),d=read('draft',null);
  if(rs[0]&&rs[0].track===undefined){rs[0].track=true;write('records',rs)}
  const src=d?.apartments?.length===c.apartmentCount?d.apartments:rs[0]?.apartments.length===c.apartmentCount?rs[0].apartments:null;
  if(src&&c.fixedNamesEnabled!=='نعم'){c.apartmentNames=c.apartmentNames.map((n,i)=>src[i].name||n);write('config',c)}
  setExtra({since:new Date().toISOString()});
}
function calculate(data,editId){
  if(!data.billLabel) throw Error('اكتب وصف الفاتورة');
  const total=toNum(data.billAmount); if(!(total>0)) throw Error('اكتب مبلغ الفاتورة');
  const list=data.apartments.map(a=>{
    const p=toNum(a.previous),c=toNum(a.current);
    if(Number.isNaN(p)||Number.isNaN(c)) throw Error(`أكمل قراءات ${a.name}`);
    if(c<p) throw Error(`القراءة الحالية أقل من السابقة في ${a.name}`);
    return {name:a.name,previous:p,current:c,consumption:c-p,...(a.photo?{photo:a.photo}:{})};
  });
  const sum=list.reduce((s,a)=>s+a.consumption,0);
  if(!(sum>0)) throw Error('ما فيه استهلاك، تأكد من القراءات');
  const all=records(),at=all.findIndex(r=>r.id===editId),old=at>=0?all[at]:null,before=all.slice(at+1),now=new Date().toISOString();
  const rec={...(old||{}),id:old?.id||`rec_${Date.now()}`,createdAt:old?.createdAt||now,updatedAt:now,billLabel:data.billLabel,billDate:old?.billDate||today(),billAmount:total,totalConsumption:sum,track:old?old.track:true};
  rec.apartments=list.map((a,i)=>{
    const prev=before.map(r=>r.apartments.find(x=>x.name===a.name)).find(Boolean),was=old?.apartments[i];
    const pc=prev?Number(prev.consumption):null,ratio=pc>0?a.consumption/pc:0;
    const level=ratio>=2?'critical':ratio>=1.5?'high':ratio>=1.25?'medium':'normal';
    return {...a,percentage:a.consumption/sum*100,amount:a.consumption/sum*total,previousConsumption:pc,diff:pc===null?null:a.consumption-pc,anomaly:level!=='normal',level,...(was?.paid?{paid:true,paidAt:was.paidAt}:{})};
  });
  if(old) all[at]=rec; else all.unshift(rec);
  write('records',all);
  return rec;
}
const owed=r=>r.track?r.apartments.filter(a=>!a.paid&&a.amount>0).reduce((s,a)=>s+a.amount,0):0;
const isDue=r=>owed(r)>0.005;
function nextDraft(){
  const c=config(),l=records()[0]?.apartments||[];
  return {billLabel:lastMonthLabel(),billAmount:'',apartments:c.apartmentNames.map((name,i)=>{const p=l.find(a=>a.name===name)||(l.length===c.apartmentCount?l[i]:null);return {name,previous:p?String(p.current):'',current:''}})};
}
function loadDraft(){
  const d=read('draft',null),c=config();
  if(!d||!Array.isArray(d.apartments)||d.apartments.length!==c.apartmentCount) return nextDraft();
  return {...d,billLabel:d.billLabel||lastMonthLabel(),billAmount:String(d.billAmount??''),apartments:d.apartments.map((a,i)=>({...a,name:c.apartmentNames[i],previous:String(a.previous??''),current:String(a.current??'')}))};
}
const fill=(t,m)=>t.replace(/\{\{(\w+)\}\}/g,(x,k)=>m[k]??x).trim();
function fullText(r){
  const dots=['🔵','🟢','🟠','🟣','🔴','🟡','⚪','⚫'];
  const apartments=r.apartments.map((a,i)=>`${dots[i%8]} العداد: ${a.name}\n📉 القراءة السابقة: ${money(a.previous)}\n📈 القراءة الحالية: ${money(a.current)}\n⚡ الاستهلاك: ${money(a.consumption)} كيلوواط\n💲 المبلغ: ${money(a.amount)} ريال\n📊 النسبة: ${share(a)}\n${a.diff==null?'':`📈 مقارنة بالشهر السابق: ${a.diff>0?'+':''}${money(a.diff)} ك.و.س\n`}${LINE}`).join('\n\n');
  return fill(ui().whatsappTemplate,{date:showDate(r.billDate),billAmount:money(r.billAmount),apartmentCount:r.apartments.length,billLabel:r.billLabel||'-',apartments});
}
const share=a=>Number(a.percentage||0).toFixed(1)+'%';
const oneText=(r,a)=>fill(extra().oneMsg||ONE_MSG,{name:a.name,billLabel:r.billLabel,date:showDate(r.billDate),previous:kwh(a.previous),current:kwh(a.current),consumption:kwh(a.consumption),amount:money(a.amount)});
const phone=p=>{let d=digits(p).replace(/\D/g,'').replace(/^00/,'');if(/^05\d{8}$/.test(d))d='966'+d.slice(1);else if(/^5\d{8}$/.test(d))d='966'+d;return d.length>=10&&d[0]!=='0'?d:''};
const payload=()=>({exportedAt:new Date().toISOString(),config:config(),backupSettings:backupCfg(),uiSettings:ui(),draft:read('draft',null),records:records(),extra:extra()});
function restore(p){
  if(!p||typeof p!=='object'||!(Array.isArray(p.records)||p.config)) throw Error('الملف مو نسخة احتياطية من التطبيق');
  if(Array.isArray(p.records)) write('records',p.records);
  if(p.config) write('config',p.config);
  if(p.backupSettings||p.backup) write('backup',p.backupSettings||p.backup);
  if(p.uiSettings||p.ui) write('ui',p.uiSettings||p.ui);
  if(p.draft) write('draft',p.draft); else localStorage.removeItem(KEYS.draft);
  // القفل والتنبيه يبقون على إعداد هذا الجوال
  const {lock,remindOn,remindDay,remindHour,oneMsg}=extra();
  write('extra',{oneMsg,...(p.extra||{}),since:p.extra?.since,lock,remindOn,remindDay,remindHour});
  migrate();
}
function nextBackup(f){const d=new Date();f==='يومي'?d.setDate(d.getDate()+1):f==='أسبوعي'?d.setDate(d.getDate()+7):f==='سنوي'?d.setFullYear(d.getFullYear()+1):d.setMonth(d.getMonth()+1);return d.toISOString()}
