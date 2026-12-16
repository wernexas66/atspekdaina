// „Nardymas“: kasdienis žaidimas – 7 atviri klausimai apie lietuvių muziką. Kuo rečiau kiti žaidėjai taip atsako, tuo giliau nusileidi.
// Visi duomenys imami iš songs.json, todėl nereikia Deezer. Retumas skaičiuojamas iš žaidėjų atsakymų (Upstash, jei yra) ir iš YouTube peržiūrų (kol atsakymų mažai).
module.exports=function(c){
  const{norm,day,seeded,send,readJ,isBad,rc,UP,getSNAP,getYT}=c;
  const mem={cnt:{},usr:{},board:{}};
  const core=t=>norm(String(t).replace(/\(.*?\)|\[.*?\]/g,"").replace(/\s+-\s+.*$/,""));
  let CACHE=null;
  function songs(){
    const S=getSNAP();if(CACHE&&CACHE.src===S)return CACHE;
    const by={},list=[];
    for(const k in S)for(const t of S[k]){const key=core(t.title)+"|"+norm(t.artist);if(!core(t.title)||by[key])continue;by[key]=1;
      list.push({id:t.id,title:t.title,artist:t.artist,album:t.album||"",albumId:t.albumId||0,key,ct:core(t.title)})}
    const byId={};list.forEach(x=>byId[x.id]=x);
    // visi to paties pavadinimo variantai (Remix, Live) rodo į tą pačią dainą
    const byKey={};list.forEach(x=>byKey[x.key]=x);
    return CACHE={src:S,list,byId,byKey};
  }
  // ---- klausimai pagal dieną (visiems vienodi) ----
  function prompts(d){
    const{list}=songs();if(!list.length)return[];
    const rnd=seeded("dive"+d),pick=a=>a[Math.floor(rnd()*a.length)],out=[];
    const artists=[...new Set(list.map(x=>x.artist))].filter(a=>list.filter(x=>x.artist===a).length>=10).sort();
    const shuf=a=>a.map(x=>[rnd(),x]).sort((p,q)=>p[0]-q[0]).map(x=>x[1]);
    for(const a of shuf(artists).slice(0,4))out.push({kind:"artist",text:`Įvardink ${a} dainą`,test:s=>s.artist===a});
    const albums={};list.forEach(x=>{if(x.albumId)(albums[x.albumId]=albums[x.albumId]||[]).push(x)});
    const al=Object.values(albums).filter(a=>a.length>=6).sort((p,q)=>p[0].albumId-q[0].albumId);
    if(al.length){const a=pick(al);out.push({kind:"album",text:`Įvardink dainą iš albumo „${a[0].album}“ (${a[0].artist})`,test:s=>String(s.albumId)===String(a[0].albumId)})}
    const letters={};list.forEach(x=>{const L=x.ct[0];if(L&&/[a-z]/.test(L))letters[L]=(letters[L]||0)+1});
    const ls=Object.keys(letters).filter(l=>letters[l]>=18).sort();
    for(const L of shuf(ls).slice(0,2))out.push({kind:"letter",text:`Įvardink dainą, kurios pavadinimas prasideda raide „${L.toUpperCase()}“`,test:s=>s.ct[0]===L});
    return shuf(out).slice(0,7).map((p,i)=>({...p,i}));
  }
  // ---- saugykla: atmintis arba Upstash ----
  async function hgetall(k){if(UP){const r=await rc(["HGETALL",k])||[],o={};for(let i=0;i<r.length;i+=2)o[r[i]]=r[i+1];return o}return Object.assign({},mem.cnt[k]||{})}
  async function hincr(k,f){if(UP){rc(["HINCRBY",k,f,"1"]).then(()=>rc(["EXPIRE",k,"1728000"])).catch(()=>{});return}(mem.cnt[k]=mem.cnt[k]||{})[f]=(+(mem.cnt[k][f]||0))+1}
  async function uget(k){if(UP){const r=await rc(["GET",k]);return r?JSON.parse(r):null}return mem.usr[k]||null}
  async function uset(k,v){if(UP){rc(["SET",k,JSON.stringify(v),"EX","1728000"]).catch(()=>{});return}mem.usr[k]=v}
  async function bset(k,m,s){if(UP){rc(["ZADD",k,String(s),m]).then(()=>rc(["EXPIRE",k,"1728000"])).catch(()=>{});return}(mem.board[k]=mem.board[k]||{})[m]=s}
  async function btop(k){if(UP){const r=await rc(["ZREVRANGE",k,"0","9","WITHSCORES"])||[],o=[];for(let i=0;i<r.length;i+=2)o.push({n:r[i],d:+r[i+1]});return o}
    return Object.entries(mem.board[k]||{}).map(([n,d])=>({n,d})).sort((a,b)=>b.d-a.d).slice(0,10)}
  async function bcount(k){if(UP)return+(await rc(["ZCARD",k]))||0;return Object.keys(mem.board[k]||{}).length}
  async function brank(k,m){if(UP){const r=await rc(["ZREVRANK",k,m]);return r==null?0:+r+1}const a=Object.entries(mem.board[k]||{}).sort((x,y)=>y[1]-x[1]);return a.findIndex(x=>x[0]===m)+1}
  // ---- retumas ----
  // pakopos pagal jūros gyvius: kuo rečiau atsakoma, tuo gilesnis gyvis
  const label=p=>p<.02?"Krakenas":p<.06?"Banginis":p<.15?"Tunas":p<.3?"Menkė":p<.5?"Sardinė":"Planktonas";
  const note=p=>p<.02?"Beveik niekas taip neatsako.":p<.06?"Labai retas atsakymas.":p<.15?"Retas atsakymas.":p<.3?"Nedažnas atsakymas.":p<.5?"Daug kas taip atsako.":"Tai atsakymas, kurį visi išrėkia.";
  // nišiniai atsakymai vertinami daug daugiau: nuolydis staigus
  function depthOf(share){return Math.round(10+260*Math.pow(1-share,5))}
  // klaidų taisymas: atstumas tarp dviejų eilučių
  function lev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(!m||!n)return Math.max(m,n);let p=Array.from({length:n+1},(_,i)=>i);
    for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
  function match(q,p){
    const nq=norm(String(q||"")).replace(/\s+(feat|ft)\s.*$/,"");if(nq.length<2)return null;
    const{list}=songs(),ok=x=>p&&p.test(x)?0:1;let best=null;
    const consider=(x,d,t)=>{const k=[d,ok(x),t];if(!best||k[0]<best.k[0]||(k[0]===best.k[0]&&(k[1]<best.k[1]||(k[1]===best.k[1]&&k[2]<best.k[2]))))best={x,k}};
    for(const x of list){
      if(x.ct===nq){consider(x,0,0);continue}
      if(nq.length>=4&&x.ct.startsWith(nq))consider(x,1,x.ct.length-nq.length);
      const lim=nq.length<=4?0:nq.length<=7?1:2,d=lev(nq,x.ct);if(d<=lim)consider(x,2+d,0);
    }
    if(!best)return null;return{id:best.x.id,title:best.x.title,artist:best.x.artist,exact:best.x.ct===nq}}
  // pradinis svoris pagal YouTube peržiūras: populiaresnės dainos – dažnesni atsakymai
  function prior(valid){const YT=getYT(),v=valid.map(x=>1+(+YT[x.id]||50000)),sum=v.reduce((a,b)=>a+b,0),o={};valid.forEach((x,i)=>o[x.key]=v[i]/sum);return o}
  const K=25;
  async function stats(d,p){
    const{list}=songs(),valid=list.filter(p.test),pr=prior(valid),h=await hgetall(`dv:${d}:${p.i}`);
    let total=0;for(const k in h)total+=+h[k];
    const share=key=>((+h[key]||0)+K*(pr[key]||0))/(total+K);
    return{valid,share,total,top:()=>valid.map(x=>({x,s:share(x.key)})).sort((a,b)=>b.s-a.s).slice(0,3).map(o=>({title:o.x.title,artist:o.x.artist,pct:Math.round(o.s*100)}))};
  }
  const tokOk=t=>/^[a-f0-9]{16,64}$/.test(String(t||""));
  const nick=n=>String(n||"").replace(/[<>&"]/g,"").trim().slice(0,16);
  return async function handle(req,res,u,q){
    const d=day(),P=prompts(d);
    if(u.pathname==="/api/dive/start"){
      const tok=q.get("tok");let mine=tokOk(tok)?await uget(`dvu:${d}:${tok}`):null;
      return send(res,200,{day:d,prompts:P.map(p=>({i:p.i,text:p.text})),done:mine?mine.a:{},total:await bcount("dvb:"+d)});
    }
    if(u.pathname==="/api/dive/match"){
      const p=P[+q.get("i")];const m=match(q.get("q"),p);return send(res,200,m||{none:true});
    }
    if(u.pathname==="/api/dive/answer"&&req.method==="POST"){
      const j=await readJ(req),i=+j.i,p=P[i],tok=j.tok;
      if(!p||!tokOk(tok))return send(res,400,{error:"Netinka"});
      const uk=`dvu:${d}:${tok}`,me=(await uget(uk))||{a:{},n:0};
      if(me.a[i])return send(res,200,{...me.a[i],again:true});
      const st=await stats(d,p),S=songs();
      const s=j.id?S.byId[+j.id]:null;
      let r;
      if(!s||!p.test(s)){r={i,ok:false,gain:0,top:st.top(),answer:s?{title:s.title,artist:s.artist}:null}}
      else{const sh=st.share(s.key);r={i,ok:true,gain:depthOf(sh),pct:Math.max(1,Math.round(sh*100)),label:label(sh),note:note(sh),top:st.top(),answer:{title:s.title,artist:s.artist}};await hincr(`dv:${d}:${i}`,s.key)}
      me.a[i]=r;await uset(uk,me);return send(res,200,r);
    }
    if(u.pathname==="/api/dive/finish"&&req.method==="POST"){
      const j=await readJ(req),tok=j.tok,n=nick(j.nick);
      if(!tokOk(tok))return send(res,400,{error:"Netinka"});
      const me=(await uget(`dvu:${d}:${tok}`))||{a:{}};
      if(Object.keys(me.a).length<P.length)return send(res,200,{error:"Dar ne viskas atsakyta"});
      const depth=Object.values(me.a).reduce((s,x)=>s+(x.gain||0),0);
      let rank=0,total=0;
      if(n.length>=2&&!isBad(n)&&!me.sub){me.sub=1;await uset(`dvu:${d}:${tok}`,me);await bset("dvb:"+d,n,depth)}
      if(n.length>=2&&!isBad(n)){rank=await brank("dvb:"+d,n)}
      total=await bcount("dvb:"+d);
      return send(res,200,{depth,rank,total,top:await btop("dvb:"+d)});
    }
    if(u.pathname==="/api/dive/top")return send(res,200,{top:await btop("dvb:"+d),total:await bcount("dvb:"+d)});
    return send(res,404,{error:"Nerasta"});
  };
};
