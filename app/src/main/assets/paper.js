// رسم الإيصال كصورة، وتقارير PDF
const fontsReady=()=>Promise.all(['600 20px Alexandria','800 20px Alexandria','400 20px Plex','600 20px Plex'].map(f=>document.fonts.load(f,'فاتورة 123')));
function board(w,h,bg){
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');x.fillStyle=bg;x.fillRect(0,0,w,h);
  const t=(s,px,py,font,color,align='right',max=0)=>{x.font=font;x.fillStyle=color;x.textAlign=align;x.direction='rtl';s=String(s);while(max&&s.length>2&&x.measureText(s).width>max)s=s.replace(/…$/,'').slice(0,-1)+'…';x.fillText(s,px,py)};
  return {c,x,t};
}
function box(x,l,t,w,h,r,fill){x.beginPath();x.moveTo(l+r,t);x.arcTo(l+w,t,l+w,t+h,r);x.arcTo(l+w,t+h,l,t+h,r);x.arcTo(l,t+h,l,t,r);x.arcTo(l,t,l+w,t,r);x.fillStyle=fill;x.fill()}

// شقة وحدة، أو الفاتورة كاملة
async function drawReceipt(r,a){
  await fontsReady();
  const W=1080,L=70,R=W-70,Y='#ffd60a',T='#eef2ff',M='#a3aed3';
  if(a){
    const {c,x,t}=board(W,1130,'#080d1c');
    t('فاتورة الكهرباء',R,120,'600 44px Alexandria',Y); t(r.billLabel,R,190,'400 38px Plex',M,'right',940);
    t(a.name,R,320,'600 60px Alexandria',T,'right',940);
    t(money(a.amount),R,500,'800 140px Alexandria',Y); t('ريال',L,500,'600 48px Alexandria',M,'left');
    box(x,L,570,W-140,380,36,'#111932');
    [['القراءة السابقة',kwh(a.previous)],['القراءة الحالية',kwh(a.current)],['الاستهلاك',`${kwh(a.consumption)} ك.و.س`],['من إجمالي الفاتورة',share(a)]].forEach(([k,v],i)=>{const y=650+i*82;t(k,R-40,y,'400 38px Plex',M);t(v,L+40,y,'600 42px Alexandria',T,'left')});
    t(showDate(r.billDate),R,1050,'400 34px Plex',M); if(r.track) t(a.paid?'مدفوع':'لم يُدفع بعد',L,1050,'600 38px Alexandria',a.paid?Y:'#ff8a7a','left');
    return c;
  }
  const h=132,top=470,H=top+r.apartments.length*h+130,{c,x,t}=board(W,H,'#080d1c');
  t('فاتورة الكهرباء',R,120,'600 44px Alexandria',Y); t(showDate(r.billDate),L,120,'400 34px Plex',M,'left'); t(r.billLabel,R,190,'400 38px Plex',M,'right',940);
  t(money(r.billAmount),R,350,'800 130px Alexandria',T); t('ريال',L,350,'600 48px Alexandria',M,'left');
  let used=0;
  r.apartments.forEach((a,i)=>{
    const y=top+i*h,yc=y+(h-16)/2,s=60*a.consumption/(r.totalConsumption||1),cx=W-130+used+s/2; used+=s;
    x.beginPath();x.moveTo(cx,395);x.lineTo(cx,yc-28);x.quadraticCurveTo(cx,yc,cx-28,yc);x.lineTo(W-190,yc);x.lineWidth=Math.max(3,s);x.strokeStyle=a.paid?Y:'#3c4b80';x.stroke();
    box(x,L,y,W-260,h-16,26,'#111932');
    t(a.name,W-225,y+52,'600 36px Plex',T,'right',430); t(`${kwh(a.consumption)} ك.و.س${r.track?(a.paid?' · مدفوع':' · باقي'):''}`,W-225,y+96,'400 30px Plex',M);
    t(money(a.amount),105,y+74,'600 44px Alexandria',T,'left');
  });
  t(`إجمالي الاستهلاك ${kwh(r.totalConsumption)} ك.و.س`,R,H-55,'400 34px Plex',M);
  return c;
}
// جداول على صفحات A4
async function tablePages(title,sub,sections){
  await fontsReady();
  const W=1240,H=1754,pages=[];let b,y;
  const page=()=>{b=board(W,H,'#fff');pages.push(b.c);b.x.fillStyle='#ffd60a';b.x.fillRect(0,0,W,22);b.t(title,W-90,130,'600 44px Alexandria','#0b1020','right',1050);b.t(sub,W-90,185,'400 28px Plex','#55607f','right',1050);y=265};
  page();
  for(const s of sections){
    const cw=(W-180)/s.head.reduce((n,c)=>n+c[1],0);
    const line=(cells,font,color)=>{let px=W-90;cells.forEach((v,i)=>{const w=s.head[i][1]*cw;b.t(v,px-12,y+37,font,color,'right',w-20);px-=w})};
    const head=()=>{if(s.title){b.t(s.title,W-90,y+20,'600 30px Alexandria','#0b1020');y+=48}b.x.fillStyle='#0b1020';b.x.fillRect(90,y,W-180,56);line(s.head.map(c=>c[0]),'600 24px Plex','#fff');y+=56};
    if(y+220>H-90) page();
    head();
    s.rows.forEach((r,i)=>{if(y+56>H-90){page();head()}const last=i===s.rows.length-1;b.x.fillStyle=last?'#fff3b0':i%2?'#f3f5fb':'#fff';b.x.fillRect(90,y,W-180,56);line(r,(last?'600':'400')+' 25px Plex','#0b1020');y+=56});
    y+=60;
  }
  pages.forEach((c,i)=>{const x=c.getContext('2d');x.font='400 22px Plex';x.fillStyle='#55607f';x.textAlign='center';x.direction='ltr';x.fillText(`${i+1} / ${pages.length}`,W/2,H-45)});
  return pages;
}
const billPages=r=>tablePages(r.billLabel,`${showDate(r.billDate)}  ·  الإجمالي ${money(r.billAmount)} ريال`,[{head:[['الشقة',1.7],['السابقة',1.1],['الحالية',1.1],['الاستهلاك',1.1],['النسبة',.8],['المبلغ',1.1],['الدفع',.9]],
  rows:[...r.apartments.map(a=>[a.name,kwh(a.previous),kwh(a.current),kwh(a.consumption),share(a),money(a.amount),!r.track?'-':a.paid?'مدفوع':'باقي']),['الإجمالي','','',kwh(r.totalConsumption),'',money(r.billAmount),'']]}]);
function yearPages(y){
  const rs=records().filter(r=>yearOf(r)===y).reverse(),m=new Map();
  rs.forEach(r=>r.apartments.forEach(a=>{const t=m.get(a.name)||{k:0,s:0,n:0};t.k+=+a.consumption||0;t.s+=+a.amount||0;t.n++;m.set(a.name,t)}));
  const K=kwh(rs.reduce((s,r)=>s+(+r.totalConsumption||0),0)),S=money(rs.reduce((s,r)=>s+(+r.billAmount||0),0));
  return tablePages(`تقرير الكهرباء ${y}`,`عدد الفواتير ${rs.length}  ·  الإجمالي ${S} ريال`,[
    {title:'حسب الشقة',head:[['الشقة',1.6],['عدد الفواتير',1],['الاستهلاك ك.و.س',1],['المبلغ',1]],rows:[...[...m].map(([n,t])=>[n,t.n,kwh(t.k),money(t.s)]),['الإجمالي','',K,S]]},
    {title:'حسب الفاتورة',head:[['الفاتورة',1.6],['التاريخ',1],['الاستهلاك ك.و.س',1],['المبلغ',1]],rows:[...rs.map(r=>[r.billLabel,showDate(r.billDate),kwh(r.totalConsumption),money(r.billAmount)]),['الإجمالي','',K,S]]}]);
}
// ملف PDF بسيط: كل صفحة صورة
function toPdf(pages){
  let out='%PDF-1.4\n';const off=[],add=(n,s)=>{off[n]=out.length;out+=`${n} 0 obj\n${s}\nendobj\n`},n=pages.length;
  add(1,'<</Type/Catalog/Pages 2 0 R>>');add(2,`<</Type/Pages/Count ${n}/Kids[${pages.map((_,i)=>`${3+i*3} 0 R`).join(' ')}]>>`);
  pages.forEach((c,i)=>{const o=3+i*3,j=atob(c.toDataURL('image/jpeg',.9).split(',')[1]),d='q 595 0 0 842 0 0 cm /I Do Q';
    add(o,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</XObject<</I ${o+2} 0 R>>>>/Contents ${o+1} 0 R>>`);
    add(o+1,`<</Length ${d.length}>>\nstream\n${d}\nendstream`);
    add(o+2,`<</Type/XObject/Subtype/Image/Width ${c.width}/Height ${c.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${j.length}>>\nstream\n${j}\nendstream`)});
  const x=out.length,m=3+n*3;out+=`xref\n0 ${m}\n0000000000 65535 f \n`;for(let i=1;i<m;i++)out+=String(off[i]).padStart(10,'0')+' 00000 n \n';
  return btoa(out+`trailer\n<</Size ${m}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
}
