const {chromium,devices}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const [,,R,OUT]=process.argv;let ok=0,mal=0;const t=(n,c)=>{c?ok++:(mal++,console.log('FALLA',n))};
const mime={html:'text/html',js:'text/javascript',json:'application/json',png:'image/png',woff2:'font/woff2',mp3:'audio/mpeg'};
const srv=http.createServer((q,r)=>{let f=q.url.split('?')[0];if(f=='/')f='/index.html';f=path.join(R,f);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}let b=fs.readFileSync(f);
 if(f.endsWith('index.html'))b=b.toString().replace(/  url: '.*'/,"  url: 'https://prueba.supabase.co'").replace(/  clave: '.*'/,"  clave: 'publica'");r.writeHead(200,{'content-type':mime[f.split('.').pop()]});r.end(b)});
// Base en memoria compartida por los dos teléfonos
const db={miembros:[{id:'a',nombre:'Monito',isla:'izquierda',apodos:['apodo tres']},{id:'b',nombre:'Monita',isla:'derecha',apodos:[]}],ajustes:[{id:1,km:441,fecha_encuentro:null}],albumes:[],fotos:[],botellas:[]},arch=new Map();let seq=0;
const mk=async(b,dev,quien,ctl)=>{const {defaultBrowserType,...d}=devices[dev];const x=await b.newContext({...d,locale:'es-CL'});const p=await x.newPage();p.setDefaultTimeout(9000);p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('dialog',e=>e.accept());
await x.route('https://prueba.supabase.co/**',async r=>{const q=r.request(),u=new URL(q.url()),h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'},j=(s,o)=>r.fulfill({status:s,headers:h,contentType:'application/json',body:JSON.stringify(o)});
 if(q.method()=='OPTIONS')return r.fulfill({status:204,headers:h});if(ctl.caida)return r.abort();const m=q.method();
 if(u.pathname.includes('/token')){const z=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),e=Math.floor(Date.now()/1000)+3600;return j(200,{access_token:z({alg:'HS256'})+'.'+z({sub:quien,exp:e})+'.x',refresh_token:'r',token_type:'bearer',expires_in:3600,expires_at:e,user:{id:quien,aud:'authenticated'}})}
 if(u.pathname.includes('/logout'))return r.fulfill({status:204,headers:h});
 if(u.pathname.startsWith('/storage/v1/')){const k=u.pathname.slice(12);
  if(k=='object/sign/recuerdos'){return j(200,q.postDataJSON().paths.map(p=>arch.has(p)?{path:p,signedURL:'/object/sign/recuerdos/'+p+'?token=x',error:null}:{path:p,signedURL:null,error:'no'}))}
  if(k.startsWith('object/sign/recuerdos/'))return r.fulfill({status:200,headers:h,contentType:k.endsWith('png')?'image/png':'image/jpeg',body:arch.get(k.slice(22))});
  if(m=='POST'){if(ctl.sinEspacio)return j(400,{statusCode:'413',error:'x',message:'too large'});const n=k.slice(17);if(arch.has(n))return j(400,{statusCode:'409',error:'Duplicate',message:'The resource already exists'});let c=q.postDataBuffer();const a=c.indexOf(Buffer.from([0xff,0xd8,0xff])),g=c.indexOf(Buffer.from([0x89,0x50,0x4e,0x47]));const i=a>=0&&(g<0||a<g)?a:g;arch.set(n,i>0?c.subarray(i):c);ctl.subidas=(ctl.subidas||0)+1;return j(200,{Key:n,Id:'1'})}
  if(m=='DELETE'){q.postDataJSON().prefixes.forEach(p=>arch.delete(p));return j(200,[])}}
 const tb=u.pathname.split('/').pop(),T=db[tb],f=[...u.searchParams].filter(([k])=>!['select','order','limit','offset','columns'].includes(k));
 const pasa=o=>f.every(([k,v])=>v.startsWith('eq.')?String(o[k])===v.slice(3):v.startsWith('gt.')?o[k]>v.slice(3):v=='is.null'?o[k]==null:true);
 if(m=='GET'){let l=T.filter(pasa);if((u.searchParams.get('order')||'').includes('desc'))l=[...l].sort((a,b)=>a.created_at<b.created_at?1:-1);const o=+(u.searchParams.get('offset')||0);l=l.slice(o,o+ +(u.searchParams.get('limit')||1000));return j(200,l)}
 if(m=='POST'){const o=q.postDataJSON();if(o.id&&T.some(x=>x.id==o.id))return j(409,{code:'23505',message:'dup'});const n={id:'x'+ ++seq,autor:quien,abierta_en:null,created_at:new Date(Date.now()+seq).toISOString(),...o};T.push(n);if(ctl.corta){ctl.corta=0;return r.abort()}return j(201,[n])}
 if(m=='PATCH'){const c=q.postDataJSON(),l=T.filter(pasa);l.forEach(o=>Object.assign(o,c));return j(200,l)}
 if(m=='DELETE'){const l=T.filter(o=>pasa(o)&&(tb!='fotos'||o.autor==quien));db[tb]=T.filter(o=>!l.includes(o));if(tb=='albumes')db.fotos.forEach(f=>{if(l.some(a=>a.id==f.album_id))f.album_id=null});return j(200,l)}
 j(404,{})});
await p.goto(`http://localhost:${srv.address().port}/`);await p.check(`[name=quien][value=${quien=='a'?'izquierda':'derecha'}]`,{force:true});await p.fill('#clave','x');await p.click('#boton-entrar');await p.waitForFunction(()=>document.querySelector('#km').textContent);return {x,p}};
const toast=(p,s)=>p.waitForFunction(s=>{const a=document.querySelector('#aviso');return a.matches(':popover-open')&&a.textContent.includes(s)},s);
(async()=>{await new Promise(r=>srv.listen(0,r));const br=await chromium.launch();
const im=async(w,h,c,c2,n)=>{const p=await br.newPage({viewport:{width:w,height:h}});await p.setContent(`<body style="margin:0;height:100vh;background:radial-gradient(circle at 60% 40%,${c},${c2})">`);const b=await p.screenshot({type:'jpeg'});await p.close();return {name:n,mimeType:'image/jpeg',buffer:b}};
const F=[await im(2400,1800,'#ffd166','#ee5f7e','1.jpg'),await im(1200,1600,'#7cc2a0','#2b4a9c','2.jpg'),await im(900,900,'#fff','#7a4b38','3.jpg')];
const ca={},cb={};const [A,B]=await Promise.all([mk(br,'iPhone 14 Pro Max','a',ca),mk(br,'iPhone 13','b',cb)]);const a=A.p,b=B.p;
// islas y fotos
await a.click('[data-ir=islas]');t('mapa vacío',await a.isVisible('#mapa .vacio'));
await a.click('#nueva-isla');await a.fill('#isla-nombre','   ');await a.click('#guardar-isla');t('isla sin nombre',await a.isVisible('#error-isla'));
for(const n of['Primeras veces','Videollamadas']){if(!await a.isVisible('#d-isla'))await a.click('#nueva-isla');await a.fill('#isla-nombre',n);await a.click('#guardar-isla');await a.waitForSelector('#d-isla',{state:'hidden'})}
await a.waitForFunction(()=>document.querySelectorAll('.isla').length==2);
await a.click('[data-ir=mar]');await a.click('#nueva-foto');await a.setInputFiles('#galeria',F[0]);await a.waitForSelector('#subir-foto:enabled');await a.fill('#descripcion','<b>Te extraño</b>');await a.selectOption('#foto-album',{label:'Primeras veces'});await a.screenshot({path:OUT+'/s2-1foto.png'});
ca.sinEspacio=1;await a.click('#subir-foto');await a.waitForSelector('#error-foto:visible');t('foto rechazada sigue',await a.isVisible('#vista img'));ca.sinEspacio=0;
ca.corta=1;await a.click('#subir-foto');await a.waitForFunction(()=>document.querySelector('#error-foto').textContent.includes('conexión'));t('respuesta cortada',db.fotos.length==1);
await a.click('#subir-foto');await a.waitForSelector('#d-foto',{state:'hidden'});t('reintento no duplica',db.fotos.length==1&&arch.size==2);
t('bytes',db.fotos[0].bytes>1000);await a.waitForFunction(()=>document.querySelector('#vela').style.display=='');
{const dims=await a.evaluate(async u=>{const o=[];for(const x of u){const i=new Image();i.src='data:image/jpeg;base64,'+x;await i.decode();o.push(i.naturalWidth)}return o},[...arch.values()].map(v=>Buffer.from(v).toString('base64')));t('tamaños '+dims,dims.join()=='1600,640')}
await a.click('[data-ir=islas]');await a.click('.isla >> nth=1');t('isla vacía',await a.isVisible('#album-vacio'));await a.click('#foto-aqui');t('álbum preelegido',(await a.$eval('#foto-album',s=>s.selectedOptions[0].text))=='Videollamadas');t('no va al barco por defecto',!await a.isChecked('#al-barco'));
await a.setInputFiles('#galeria',[F[1],F[2],{name:'mala.jpg',mimeType:'image/jpeg',buffer:Buffer.from('no')}]);await a.waitForSelector('#subir-foto:enabled');t('foto mala avisa',(await a.textContent('#error-foto')).includes('Una foto'));await a.click('#subir-foto');await a.waitForSelector('#d-foto',{state:'hidden'});await a.waitForFunction(()=>document.querySelectorAll('#rejilla img[src]').length==2);t('dos fotos',db.fotos.length==3);
await a.click('#volver');await a.waitForTimeout(400);await a.screenshot({path:OUT+'/s2-2islas.png'});
// ella recibe
await b.reload();await b.waitForFunction(()=>document.querySelector('#vela').style.display==''&&document.querySelector('#vela-img').getAttribute('href'));await b.waitForTimeout(400);await b.click('#vela',{force:true});await b.waitForFunction(()=>document.querySelector('#visor-img').naturalWidth==1600);t('texto sin HTML',(await b.textContent('#visor-desc'))=='<b>Te extraño</b>');t('no borra ajena',await b.isHidden('#borrar-foto'));await b.screenshot({path:OUT+'/s2-3visor.png'});
await b.selectOption('#visor-album',{label:'Videollamadas'});await toast(b,'Videollamadas');t('mueve de isla',db.fotos[0].album_id==db.albumes[1].id);await b.click('#visor [data-cerrar]');
// botella con dibujo
await b.click('#nueva-botella');await b.click('#lanzar');t('botella vacía',await b.isVisible('#error-botella'));
await b.fill('#nota-texto','Cuenta los días, mi monito');await b.click('#modo-dibujo');await b.locator('#lienzo').scrollIntoViewIfNeeded();const c=await b.locator('#lienzo').boundingBox();
const corazon=[[.5,.75],[.25,.5],[.25,.3],[.4,.25],[.5,.38],[.6,.25],[.75,.3],[.75,.5],[.5,.75]];await b.click('#pintura [aria-label=Rosado]');await b.mouse.move(c.x+c.width*.5,c.y+c.height*.75);await b.mouse.down();for(const[x,y]of corazon)await b.mouse.move(c.x+c.width*x,c.y+c.height*y,{steps:4});await b.mouse.up();
await b.screenshot({path:OUT+'/s2-4dibujo.png'});await b.reload();await b.waitForFunction(()=>document.querySelector('#km').textContent);await b.click('#nueva-botella');t('borrador sobrevive',(await b.inputValue('#nota-texto')).startsWith('Cuenta'));
cb.caida=1;await B.x.setOffline(true);await b.click('#lanzar');await b.waitForSelector('#pendiente:visible',{timeout:15000});t('sin red queda en cola',db.botellas.length==0);
await b.click('#ver-botellas');t('se ve en espera',(await b.textContent('#lista-botellas')).includes('Espera conexión'));await b.click('#d-botellas [data-cerrar]');
cb.caida=0;await B.x.setOffline(false);await b.waitForFunction(()=>document.querySelector('#pendiente').hidden,null,{timeout:15000});t('sale sola una vez',db.botellas.length==1&&!!db.botellas[0].dibujo_ruta);
// él la abre
await a.click('[data-ir=mar]');await a.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));await a.waitForFunction(()=>document.querySelector('#texto-botellas').textContent=='Botella nueva');await a.waitForTimeout(3500);await a.screenshot({path:OUT+'/s2-5mar.png'});
await a.click('#ver-botellas');await a.waitForFunction(()=>document.querySelector('#carta-dibujo').naturalWidth==900);t('usa apodo',(await a.textContent('#t-carta'))=='Para apodo tres');await a.screenshot({path:OUT+'/s2-6carta.png'});await a.waitForFunction(()=>document.querySelector('#texto-botellas').textContent=='Botellas');t('marcada abierta',!!db.botellas[0].abierta_en);
await a.click('#responder');await a.fill('#nota-texto','Ya falta menos');await a.click('#lanzar');await toast(a,'en camino');t('respuesta',db.botellas.length==2);
await a.click('#ver-botellas');await a.waitForTimeout(200);await a.screenshot({path:OUT+'/s2-7lista.png'});await a.click('#d-botellas [data-cerrar]');
// borrar
await a.click('[data-ir=islas]');await a.click('.isla >> nth=1');await a.click('#rejilla button >> nth=0');await a.click('#borrar-foto');await toast(a,'borrada');t('borra foto y archivos',db.fotos.length==2&&arch.size==5);
await a.click('#editar-isla');await a.click('#borrar-isla');await toast(a,'Isla borrada');await a.waitForFunction(()=>document.querySelector('#mapa').textContent.includes('Fotos sin isla'));t('fotos sobreviven',db.fotos.length==2&&(await a.textContent('#mapa')).includes('Fotos sin isla'));
// apodos y música
await a.click('[data-ir=mar]');await a.click('#abrir-ajustes');await a.fill('#apodos','apodo uno, apodo dos,');await a.click('#guardar');await toast(a,'Guardado');t('apodos',db.miembros[1].apodos.join('|')=='apodo uno|apodo dos');
await a.click('#musica');t('música apagada',(await a.getAttribute('#musica','aria-pressed'))=='false');await a.reload();t('música recordada',(await a.getAttribute('#musica','aria-pressed'))=='false');
const mus=await a.evaluate(async()=>{const c=new AudioContext(),b=await c.decodeAudioData(await(await fetch('./mar.mp3')).arrayBuffer());const d=b.getChannelData(0),s=c.sampleRate,i=Math.round(.5*s),n=Math.round(64*s);let e=0,p=0;for(let k=0;k<2000;k++){e+=Math.abs(d[i+k]-d[i+n+k]);p+=Math.abs(d[i+k])}return [b.duration,e/p]});t('loop cierra '+mus,mus[0]>=64.5&&mus[1]<.35);
t('errores JS '+a.errs+b.errs,!a.errs.length&&!b.errs.length);
for(const p of[a,b])t('sin desborde',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
console.log('etapa 2: pasan',ok,'fallan',mal);await br.close();srv.close()})().catch(e=>{console.log('ERROR',e.message,'pasan',ok);process.exit(1)});
