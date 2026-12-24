// Servidor imitado, compartido por los dos teléfonos de las pruebas. Nunca toca la base real.
const {chromium,devices}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const [,,R,OUT]=process.argv;const res={ok:0,mal:0};const t=(n,c)=>{c?res.ok++:(res.mal++,console.log('FALLA',n))};
const mime={html:'text/html',js:'text/javascript',json:'application/json',png:'image/png',woff2:'font/woff2',mp3:'audio/mpeg'};
const srv=http.createServer((q,r)=>{let f=q.url.split('?')[0];if(f=='/')f='/index.html';f=path.join(R,f);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}let b=fs.readFileSync(f);
 if(f.endsWith('index.html'))b=b.toString().replace(/  url: '.*'/,"  url: 'https://prueba.supabase.co'").replace(/  clave: '.*'/,"  clave: 'publica'").replace(/\}\)\(\);\s*<\/script>(?![\s\S]*<script)/,";window.E=function(c){return eval(c)};\n})();</script>");r.writeHead(200,{'content-type':mime[f.split('.').pop()]});r.end(b)});
// Base en memoria compartida por los dos teléfonos
const db={miembros:[{id:'a',nombre:'Monito',isla:'izquierda',apodos:['apodo tres']},{id:'b',nombre:'Monita',isla:'derecha',apodos:[]}],ajustes:[{id:1,km:441,fecha_encuentro:null}],albumes:[],fotos:[],botellas:[],pregunta:null,respuestas:[],cuidados:[],tesoros:[],suscripciones_push:[]},arch=new Map();let seq=0;
const mk=async(b,dev,quien,ctl)=>{const {defaultBrowserType,...d}=devices[dev];const x=await b.newContext({...d,locale:'es-CL'});if(ctl.antes)await x.addInitScript(ctl.antes);const p=await x.newPage();p.setDefaultTimeout(9000);p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',e=>e.accept());
await x.route('https://prueba.supabase.co/**',async r=>{const q=r.request(),u=new URL(q.url()),h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},j=(s,o)=>r.fulfill({status:s,headers:h,contentType:'application/json',body:JSON.stringify(o)});
 if(q.method()=='OPTIONS')return r.fulfill({status:204,headers:h});if(ctl.caida)return r.abort();const m=q.method();
 if(u.pathname.includes('/token')){const z=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),e=Math.floor(Date.now()/1000)+3600;return j(200,{access_token:z({alg:'HS256'})+'.'+z({sub:quien,exp:e})+'.x',refresh_token:'r',token_type:'bearer',expires_in:3600,expires_at:e,user:{id:quien,aud:'authenticated'}})}
 if(u.pathname.includes('/logout'))return r.fulfill({status:204,headers:h});
 if(u.pathname.startsWith('/storage/v1/')){const k=u.pathname.slice(12);
  if(k=='object/sign/recuerdos'){return j(200,q.postDataJSON().paths.map(p=>arch.has(p)?{path:p,signedURL:'/object/sign/recuerdos/'+p+'?token=x',error:null}:{path:p,signedURL:null,error:'no'}))}
  if(k.startsWith('object/sign/recuerdos/'))return r.fulfill({status:200,headers:h,contentType:k.endsWith('png')?'image/png':'image/jpeg',body:arch.get(k.slice(22))});
  if(m=='POST'){if(ctl.sinEspacio)return j(400,{statusCode:'413',error:'x',message:'too large'});const n=k.slice(17);if(arch.has(n))return j(400,{statusCode:'409',error:'Duplicate',message:'The resource already exists'});let c=q.postDataBuffer();const a=c.indexOf(Buffer.from([0xff,0xd8,0xff])),g=c.indexOf(Buffer.from([0x89,0x50,0x4e,0x47]));const i=a>=0&&(g<0||a<g)?a:g;arch.set(n,i>0?c.subarray(i):c);ctl.subidas=(ctl.subidas||0)+1;return j(200,{Key:n,Id:'1'})}
  if(m=='DELETE'){q.postDataJSON().prefixes.forEach(p=>arch.delete(p));return j(200,[])}}
 if(u.pathname.endsWith('/functions/v1/avisar')){const que=q.postDataJSON().que;(ctl.avisos=ctl.avisos||[]).push(que);return ctl.sinAvisar?j(500,{}):j(200,que=='clave'?{clave:'BPn9'+'A'.repeat(83)}:{enviados:1,telefonos:1})}
 if(u.pathname.endsWith('_llave_widget')){if(ctl.rechaza)return j(403,{message:'no'});if(u.pathname.includes('anular')){delete db.llave;return r.fulfill({status:204,headers:h})}db.llave=require('crypto').randomBytes(32).toString('hex');return j(200,db.llave)}
 if(u.pathname.endsWith('/rpc/pregunta_de_hoy')){const q=db.pregunta;return j(200,q?[{...q,respuestas_listas:db.respuestas.filter(x=>x.fecha==q.fecha).length}]:[])}
 const tb=u.pathname.split('/').pop(),T=tb!='respuestas'||m!='GET'?db[tb]:db.respuestas.filter(o=>o.autor==quien||db.respuestas.filter(x=>x.fecha==o.fecha).length>1).map(o=>({...o,preguntas_dia:{preguntas:{texto:o.preg||'?'}}})),f=[...u.searchParams].filter(([k])=>!['select','order','limit','offset','columns'].includes(k));
 const pasa=o=>f.every(([k,v])=>v.startsWith('eq.')?String(o[k])===v.slice(3):v.startsWith('lt.')?o[k]<v.slice(3):v.startsWith('gt.')?o[k]>v.slice(3):v=='is.null'?o[k]==null:true);
 if(m=='GET'){let l=T.filter(pasa);if((u.searchParams.get('order')||'').includes('desc'))l=[...l].sort((a,b)=>a.created_at<b.created_at?1:-1);const o=+(u.searchParams.get('offset')||0);l=l.slice(o,o+ +(u.searchParams.get('limit')||1000));return j(200,l)}
 if(m=='POST'){const o=q.postDataJSON();if(ctl.rechaza)return j(403,{code:'42501',message:'no'});if(o.id&&T.some(x=>x.id==o.id)||tb=='respuestas'&&T.some(x=>x.autor==quien&&x.fecha==o.fecha))return j(409,{code:'23505',message:'dup'});const n={id:'x'+ ++seq,autor:quien,abierta_en:null,created_at:new Date(Date.now()+seq).toISOString(),...o};T.push(n);if(ctl.corta){ctl.corta=0;return r.abort()}return j(201,[n])}
 if(m=='PATCH'){const c=q.postDataJSON(),l=T.filter(pasa);l.forEach(o=>Object.assign(o,c));return j(200,l)}
 if(m=='DELETE'){const l=T.filter(o=>pasa(o)&&(tb!='fotos'||o.autor==quien));db[tb]=T.filter(o=>!l.includes(o));if(tb=='albumes')db.fotos.forEach(f=>{if(l.some(a=>a.id==f.album_id))f.album_id=null});return j(200,l)}
 j(404,{})});
await p.goto(`http://localhost:${srv.address().port}/`);await p.check(`[name=quien][value=${quien=='a'?'izquierda':'derecha'}]`,{force:true});await p.fill('#clave','x');await p.click('#boton-entrar');await p.waitForFunction(()=>document.querySelector('#km').textContent);return {x,p}};
const toast=(p,s)=>p.waitForFunction(s=>{const a=document.querySelector('#aviso');return a.matches(':popover-open')&&a.textContent.includes(s)},s);
module.exports={chromium,R,OUT,res,t,srv,db,arch,mk,toast};
