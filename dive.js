// „Nardymas“: kasdienis žaidimas – 7 atviri klausimai apie lietuvių muziką. Kuo mažiau klausoma daina ir kuo rečiau ją renkasi kiti, tuo giliau nusileidi.
// Dainos imamos iš songs.json (Deezer nereikia). Populiarumas: YouTube peržiūros (youtube.json); kai atsiranda žaidėjų atsakymų (Upstash), jie vis labiau lemia retumą.
const fs=require("fs"),path=require("path");
let RK=null;const ranks=()=>{if(RK)return RK;try{RK=JSON.parse(fs.readFileSync(path.join(__dirname,"rank.json"),"utf8"))}catch(e){RK={}}return RK};
module.exports=function(c){
  const{norm,day,seeded,send,readJ,isBad,rc,UP,getSNAP,getYT}=c;
  const mem={cnt:{},usr:{},board:{}};
  const core=t=>norm(String(t).replace(/\(.*?\)|\[.*?\]/g,"").replace(/\s+-\s+.*$/,""));
  const disp=a=>(/^[^A-Z]*$/.test(a)||/[A-Z]{3,}/.test(a))&&!/[&]/.test(a)?a.replace(/\b(\w)(\w*)/g,(m,f,r)=>f.toUpperCase()+r.toLowerCase()):a;
  let CACHE=null;
  function songs(){
    const S=getSNAP(),YT=getYT();if(CACHE&&CACHE.src===S)return CACHE;
    const by={},list=[];
    for(const k in S)for(const t of S[k]){const key=core(t.title)+"|"+norm(t.artist);if(!core(t.title))continue;
      const v=+YT[t.id]||0,rk=+ranks()[t.id]||0;
      if(by[key]){if(v>by[key].views)by[key].views=v;if(rk>by[key].rank)by[key].rank=rk;continue}
      const x={id:t.id,title:t.title,artist:disp(t.artist),album:t.album||"",albumId:t.albumId||0,cover:t.coverBig||t.cover||"",key,ct:core(t.title),views:v,rank:rk,feat:/feat|ft\.|\bsu\b/i.test(t.title+" "+t.artist)};by[key]=x;list.push(x)}
    const byId={};list.forEach(x=>byId[x.id]=x);
    return CACHE={src:S,list,byId};
  }
  // ---- klausimai pagal dieną (visiems vienodi) ----
  const WORDTXT={meil:"meil",nakt:"nakt",dang:"dang",vasar:"vasar",sird:"šird / širdis",laik:"laik",sap:"sap",dien:"dien",saul:"saul",kel:"kel",vej:"vėj",miest:"miest",liet:"liet",ugn:"ugn",vand:"vand",zem:"žem",aki:"akys / akių",vard:"vard",laim:"laim",svajon:"svajon",zvaig:"žvaig",tyl:"tyl",snieg:"snieg",myl:"myl",ziem:"žiem",pasak:"pasak",balt:"balt",juod:"juod",raud:"raud",kalb:"kalb",draug:"draug",vien:"vien",gyv:"gyv",laisv:"laisv"};
  const NUMW=/\b(\d+|vienas|viena|du|dvi|trys|keturi|penki|sesi|septyni|astuoni|devyni|desimt|simtas|tukstantis)\b/;
  function prompts(d){
    const{list}=songs();if(!list.length)return[];
    const rnd=seeded("dive2"+d),pick=a=>a[Math.floor(rnd()*a.length)];
    const shuf=a=>a.map(x=>[rnd(),x]).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);
    const cnt=t=>{let n=0;for(const x of list)if(t(x))n++;return n};
    const used=new Set(),out=[];
    const add=(p,min=3,max=400)=>{const n=cnt(p.test);if(n<min||n>max||used.has(p.id))return false;used.add(p.id);out.push(p);return true};
    const artists=[...new Set(list.map(x=>x.artist))].sort();
    const bigA=artists.filter(a=>cnt(x=>x.artist===a)>=12);
    // 1) albumo viršelis (vaizdinis klausimas)
    const albums={};list.forEach(x=>{if(x.albumId&&x.cover)(albums[x.albumId]=albums[x.albumId]||[]).push(x)});
    const al=Object.values(albums).filter(a=>a.length>=4&&a.length<=20).sort((p,q)=>p[0].albumId-q[0].albumId);
    for(const a of shuf(al)){if(add({id:"cov"+a[0].albumId,kind:"cover",text:"Įvardink dainą iš šio albumo",cover:a[0].cover,test:s=>String(s.albumId)===String(a[0].albumId)},3,30))break}
    // 2) albumas pagal pavadinimą
    for(const a of shuf(al)){if(add({id:"alb"+a[0].albumId,kind:"album",text:`Įvardink dainą iš albumo „${a[0].album}“ (${a[0].artist})`,test:s=>String(s.albumId)===String(a[0].albumId)},3,30))break}
    // 3) atlikėjas
    for(const a of shuf(bigA)){if(add({id:"art"+a,kind:"artist",text:`Įvardink ${a} dainą`,test:s=>s.artist===a},10,400))break}
    // 4) atlikėjas + raidė (siauresnis)
    for(const a of shuf(bigA)){let ok=false;
      for(const L of shuf(["a","b","d","g","j","k","l","m","n","p","r","s","t","v","z"])){if(add({id:"al"+a+L,kind:"artistletter",text:`Įvardink ${a} dainą, kurios pavadinimas prasideda raide „${L.toUpperCase()}“`,test:s=>s.artist===a&&s.ct[0]===L},3,40)){ok=true;break}}if(ok)break}
    // 5) žodis pavadinime
    const ws=shuf(Object.keys(WORDTXT).filter(w=>{const n=cnt(x=>x.ct.includes(w));return n>=3&&n<=60}));
    for(const w of ws.slice(0,2)){add({id:"w"+w,kind:"word",text:`Įvardink dainą, kurios pavadinime yra „${WORDTXT[w]}…“`,test:s=>s.ct.includes(w)},3,60)}
    // 6) išskirtiniai pavadinimo bruožai
    const cons=shuf([
      {id:"one",text:"Įvardink dainą, kurios pavadinimą sudaro tik vienas žodis",test:s=>!/\s/.test(s.ct)},
      {id:"long",text:"Įvardink dainą, kurios pavadinime yra bent keturi žodžiai",test:s=>s.ct.split(" ").length>=4},
      {id:"num",text:"Įvardink dainą, kurios pavadinime yra skaičius",test:s=>NUMW.test(s.ct)},
      {id:"feat",text:"Įvardink bendradarbiavimo dainą (su kitu atlikėju)",test:s=>s.feat},
      {id:"q",text:"Įvardink dainą, kurios pavadinime yra klaustukas arba šauktukas",test:s=>/[?!]/.test(s.title)},
      {id:"ends",text:"Įvardink dainą, kurios pavadinimas baigiasi raide „S“",test:s=>/s$/.test(s.ct)},
      {id:"eng",text:"Įvardink dainą su angliškais žodžiais pavadinime",test:s=>/\b(the|you|love|my|me|baby|night|day|time|life|heart|dream|feat|of|in|on|and|to|your|no|yes|but|one|all)\b/.test(s.ct)},
    ]);
    for(const q of cons){if(out.length>=7)break;add({...q,kind:"trait"},3,120)}
    // 7) papildymas, kol bus 7
    const letters={};list.forEach(x=>{const L=x.ct[0];if(L&&/[a-z]/.test(L))letters[L]=(letters[L]||0)+1});
    for(const L of shuf(Object.keys(letters).filter(l=>letters[l]>=15))){if(out.length>=7)break;add({id:"L"+L,kind:"letter",text:`Įvardink dainą, kurios pavadinimas prasideda raide „${L.toUpperCase()}“`,test:s=>s.ct[0]===L},3,300)}
    for(const a of shuf(bigA)){if(out.length>=7)break;add({id:"art"+a,kind:"artist",text:`Įvardink ${a} dainą`,test:s=>s.artist===a},10,400)}
    return shuf(out).slice(0,7).map((p,i)=>({...p,i}));
  }
  // ---- saugykla: atmintis arba Upstash ----
  async function hgetall(k){if(UP){const r=await rc(["HGETALL",k])||[],o={};for(let i=0;i<r.length;i+=2)o[r[i]]=r[i+1];return o}return Object.assign({},mem.cnt[k]||{})}
  async function hincr(k,f){if(UP){rc(["HINCRBY",k,f,"1"]).then(()=>rc(["EXPIRE",k,"1728000"])).catch(()=>{});return}(mem.cnt[k]=mem.cnt[k]||{})[f]=(+(mem.cnt[k][f]||0))+1}
  async function uget(k){if(UP){const r=await rc(["GET",k]);return r?JSON.parse(r):null}return mem.usr[k]||null}
  async function uset(k,v){if(UP){rc(["SET",k,JSON.stringify(v),"EX","1728000"]).catch(()=>{});return}mem.usr[k]=v}
  async function bset(k,m,s){if(UP){rc(["ZADD",k,String(s),m]).then(()=>rc(["EXPIRE",k,"1728000"])).catch(()=>{});return}(mem.board[k]=mem.board[k]||{})[m]=s}
  async function ball(k){if(UP){const r=await rc(["ZRANGE",k,"0","1999","WITHSCORES"])||[],o=[];for(let i=0;i<r.length;i+=2)o.push({n:r[i],d:+r[i+1]});return o}return Object.entries(mem.board[k]||{}).map(([n,d])=>({n,d}))}
  // ---- retumas: kuo mažiau klausoma ir kuo rečiau pasirenkama, tuo giliau ----
  const TIERS=["Planktonas","Sardinė","Menkė","Tunas","Banginis","Krakenas"];
  const NOTES=["Tai atsakymas, kurį visi išrėkia.","Daug kas taip atsako.","Nedažnas atsakymas.","Retas atsakymas.","Labai retas atsakymas.","Beveik niekas taip neatsako."];
  const tierOf=c=>c>.85?0:c>.65?1:c>.45?2:c>.25?3:c>.1?4:5;
  const depthOf=c=>Math.round(10+260*Math.pow(1-c,1.7));
  const K2=40;
  async function stats(d,p){
    const{list}=songs(),valid=list.filter(p.test),h=await hgetall(`dv:${d}:${p.i}`);
    let total=0,mx=0;for(const k in h){total+=+h[k];mx=Math.max(mx,+h[k])}
    // populiarumas: Deezer reitingas (turime visoms dainoms) + YouTube peržiūros (kur yra); kuo daugiau klausoma, tuo „įprasčiau“
    const pct=(key)=>{const kn=valid.filter(x=>x[key]>0).map(x=>x[key]).sort((a,b)=>a-b);if(!kn.length)return null;const low=kn[Math.floor(kn.length*.25)];
      const vv=valid.map(x=>({x,v:x[key]>0?x[key]:low})).sort((a,b)=>b.v-a.v),N=vv.length,o={};vv.forEach((q,i)=>{o[q.x.key]=N<2?.5:1-i/(N-1)});return o};
    const pr=pct("rank"),pv=pct("views"),cv={};
    valid.forEach(x=>{const a=pr?pr[x.key]:null,b=pv?pv[x.key]:null;cv[x.key]=a!==null&&b!==null?(a+b)/2:a!==null?a:b!==null?b:.5});
    const w=total/(total+K2);
    const comm=x=>(1-w)*cv[x.key]+w*(mx?(+h[x.key]||0)/mx:0);
    return{valid,h,total,comm,top:()=>valid.map(x=>({x,c:comm(x)})).sort((a,b)=>b.c-a.c).slice(0,3).map(o=>({title:o.x.title,artist:o.x.artist}))};
  }
  // klaidų taisymas: tik tarp tinkamų šiam klausimui atsakymų (kitų dainų spėlioti negalima)
  function lev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(!m||!n)return Math.max(m,n);let p=Array.from({length:n+1},(_,i)=>i);
    for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
  function match(q,p){
    const nq=norm(String(q||"")).replace(/\s+(feat|ft)\s.*$/,"");if(nq.length<2||!p)return null;
    const{list}=songs();let best=null;
    for(const x of list){if(!p.test(x))continue;let d=null;
      if(x.ct===nq)d=0;
      else{const lim=nq.length<=4?0:nq.length<=7?1:2,l=lev(nq,x.ct);if(l<=lim)d=2+l;else if(nq.length>=4&&x.ct.startsWith(nq))d=1}
      if(d!==null&&(!best||d<best.d))best={x,d}}
    return best?{id:best.x.id,title:best.x.title,artist:best.x.artist,exact:best.d===0}:null}
  const tokOk=t=>/^[a-f0-9]{16,64}$/.test(String(t||""));
  const nick=n=>String(n||"").replace(/[<>&"]/g,"").trim().slice(0,16);
  const base=Date.UTC(2026,11,16);
  const num=d=>Math.max(1,Math.round((Date.parse(d+"T00:00:00Z")-base)/864e5));
  async function admin(){
    const d=day(),P=prompts(d),S=songs(),byKey={};S.list.forEach(x=>byKey[x.key]=x);
    const board=await ball("dvb:"+d).catch(()=>[]),out=[];
    for(const p of P){const st=await stats(d,p);
      const ans=Object.entries(st.h).map(([k,c])=>({k,c:+c})).sort((a,b)=>b.c-a.c).slice(0,10).map(o=>{const x=byKey[o.k];return x?{title:x.title,artist:x.artist,count:o.c,tier:TIERS[tierOf(st.comm(x))]}:null}).filter(Boolean);
      out.push({i:p.i,text:p.text,cover:!!p.cover,valid:st.valid.length,answers:st.total,top:ans,model:st.top()})}
    return{day:d,n:num(d),players:board.length,best:board.reduce((m,x)=>Math.max(m,x.d),0),persistent:!!UP,prompts:out}}
  handle.admin=admin;
  return handle;
  async function handle(req,res,u,q){
    const d=day(),P=prompts(d);
    if(u.pathname==="/api/dive/start"){
      const tok=q.get("tok"),mine=tokOk(tok)?await uget(`dvu:${d}:${tok}`):null;
      return send(res,200,{day:d,n:num(d),prompts:P.map(p=>({i:p.i,text:p.text,cover:p.cover||""})),done:mine?Object.fromEntries(Object.entries(mine.a).map(([k,v])=>[k,{gain:v.gain,ok:v.ok,tier:v.tier}])):{}});
    }
    if(u.pathname==="/api/dive/match"){const m=match(q.get("q"),P[+q.get("i")]);return send(res,200,m||{none:true})}
    if(u.pathname==="/api/dive/answer"&&req.method==="POST"){
      const j=await readJ(req),i=+j.i,p=P[i],tok=j.tok;
      if(!p||!tokOk(tok))return send(res,400,{error:"Netinka"});
      const uk=`dvu:${d}:${tok}`,me=(await uget(uk))||{a:{}};
      if(me.a[i])return send(res,200,{ok:me.a[i].ok,gain:me.a[i].gain,tier:me.a[i].tier,label:me.a[i].label,note:me.a[i].note,again:true});
      const st=await stats(d,p),S=songs(),s=j.id?S.byId[+j.id]:null;let r;
      if(!s||!p.test(s)){r={ok:false,gain:0,tier:-1}}
      else{const c=st.comm(s),t=tierOf(c);r={ok:true,gain:depthOf(c),tier:t,label:TIERS[t],note:NOTES[t],sid:s.id,key:s.key};await hincr(`dv:${d}:${i}`,s.key)}
      me.a[i]=r;await uset(uk,me);return send(res,200,{ok:r.ok,gain:r.gain,tier:r.tier,label:r.label,note:r.note});
    }
    if(u.pathname==="/api/dive/finish"&&req.method==="POST"){
      const j=await readJ(req),tok=j.tok,n=nick(j.nick);
      if(!tokOk(tok))return send(res,400,{error:"Netinka"});
      const uk=`dvu:${d}:${tok}`,me=(await uget(uk))||{a:{}};
      if(Object.keys(me.a).length<P.length)return send(res,200,{error:"Dar ne viskas atsakyta"});
      const depth=Object.values(me.a).reduce((s,x)=>s+(x.gain||0),0),S=songs();
      const goodNick=n.length>=2&&!isBad(n);
      if(goodNick&&!me.sub){me.sub=1;await uset(uk,me);await bset("dvb:"+d,n,depth)}
      const all=await ball("dvb:"+d).catch(()=>[]);
      const total=all.length,lower=all.filter(x=>x.d<depth).length,bins=Array(12).fill(0);
      all.forEach(x=>{bins[Math.min(11,Math.floor(x.d/160))]++});
      const rank=goodNick?all.filter(x=>x.d>depth).length+1:0;
      const rows=[];
      for(const p of P){const a=me.a[p.i]||{},st=await stats(d,p),s=a.sid?S.byId[a.sid]:null;
        rows.push({i:p.i,text:p.text,cover:p.cover||"",ok:!!a.ok,gain:a.gain||0,tier:a.tier,label:a.label||"",answer:s?{title:s.title,artist:s.artist}:null,
          others:s?Math.max(0,(+st.h[s.key]||0)-1):0,top:st.top()})}
      return send(res,200,{n:num(d),depth,rank,total,better:total>=3?Math.round(lower/total*100):null,bins,rows,top:all.sort((a,b)=>b.d-a.d).slice(0,10)});
    }
    return send(res,404,{error:"Nerasta"});
  };
};
