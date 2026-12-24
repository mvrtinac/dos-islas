const {chromium,devices}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const R=process.argv[2],OUT=process.argv[3];let ok=0,mal=0;const t=(n,c)=>{c?ok++:mal++;if(!c)console.log('FALLA',n)};
const mime={html:'text/html',js:'text/javascript',json:'application/json',png:'image/png',woff2:'font/woff2'};
const srv=http.createServer((q,r)=>{let f=decodeURIComponent(q.url.split('?')[0]).replace('/dos-islas','');if(f=='/')f='/index.html';f=path.join(R,f);if(!fs.existsSync(f)){r.writeHead(404);return r.end()}
 let b=fs.readFileSync(f);if(f.endsWith('index.html'))b=b.toString().replace(/  url: '.*'/,"  url: '"+(srv.vacio?'':'https://prueba.supabase.co')+"'").replace(/  clave: '.*'/,"  clave: '"+(srv.vacio?'':'publica')+"'");r.writeHead(200,{'content-type':mime[f.split('.').pop()]||'text/plain'});r.end(b)});
(async()=>{await new Promise(r=>srv.listen(0,r));const U=`http://localhost:${srv.address().port}/dos-islas/`;const b=await chromium.launch();
const mk=async(dev,st)=>{const {defaultBrowserType,...d}=devices[dev];const x=await b.newContext({...d,locale:'es-CL'});const p=await x.newPage();p.setDefaultTimeout(9000);p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));
 await x.route('https://prueba.supabase.co/**',async r=>{const q=r.request(),u=q.url(),h={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'};const j=(s,o)=>r.fulfill({status:s,headers:h,contentType:'application/json',body:JSON.stringify(o)});
 if(q.method()=='OPTIONS')return r.fulfill({status:204,headers:h});if(st.caida)return r.abort();
 if(u.includes('/token')){const c=q.postDataJSON();st.correo=c.email;if(st.auth500)return j(500,{message:'x'});if(c.password==='sinconfirmar')return j(400,{code:400,error_code:'email_not_confirmed',msg:'Email not confirmed'});if(c.password!=='buena')return j(400,{code:400,error_code:'invalid_credentials',msg:'Invalid login credentials'});
  const e=Math.floor(Date.now()/1000)+3600,z=o=>Buffer.from(JSON.stringify(o)).toString('base64url');return j(200,{access_token:z({alg:'HS256'})+'.'+z({sub:'id-a',exp:e})+'.x',refresh_token:'r',token_type:'bearer',expires_in:3600,expires_at:e,user:{id:'id-a',aud:'authenticated',email:'a@a.cl'}})}
 if(u.includes('/logout'))return r.fulfill({status:204,headers:h});
 if(/\/(albumes|fotos|botellas|respuestas|cuidados|tesoros)\?|\/rpc\//.test(u))return j(200,[]);if(u.includes('/miembros'))return j(200,st.miembro?[st.miembro]:[]);
 if(u.includes('/ajustes')){if(q.method()=='PATCH'){if(st.rechaza)return j(403,{message:'permission denied'});const c=q.postDataJSON();st.ajustes={km:c.km,fecha_encuentro:c.fecha_encuentro};st.n=(st.n||0)+1}return j(200,[st.ajustes])}
 j(404,{})});await p.goto(U);return {x,p}};
const mas=n=>new Date(Date.now()+n*864e5).toLocaleDateString('en-CA',{timeZone:'America/Santiago'});
const entrar=async(p,c='buena')=>{await p.check('[name=quien][value='+(p.q||'izquierda')+']',{force:true});await p.fill('#clave',c);await p.click('#boton-entrar')};
const st={miembro:{id:'id-a',nombre:'N',isla:'izquierda'},ajustes:{km:441,fecha_encuentro:null}};
let {x,p}=await mk('iPhone 14 Pro Max',st);
await p.waitForTimeout(400);await p.screenshot({path:OUT+'/1-entrar.png'});
await entrar(p,'mala');await p.waitForSelector('#error-entrar:visible');t('clave mala',(await p.textContent('#error-entrar')).includes('la clave de Monito'));
await p.click('#ver');t('ver clave',(await p.getAttribute('#clave','type'))==='text');await p.screenshot({path:OUT+'/1-entrar.png'});await p.click('#ver');await entrar(p,'sinconfirmar');await p.waitForFunction(()=>document.querySelector('#error-entrar').textContent.includes('sin confirmar'));t('sin confirmar',1);st.auth500=1;await entrar(p);await p.waitForFunction(()=>document.querySelector('#error-entrar').textContent.includes('servidor'));t('servidor caído',1);st.auth500=0;
await entrar(p);await p.waitForSelector('#abrir-ajustes:visible');await p.waitForFunction(()=>document.querySelector('#km').textContent);
t('sin fecha',(await p.textContent('#dias'))==='Pronto');t('km',(await p.textContent('#km'))==='441 km hasta su isla');
for(const [n,e] of [[12,'12 días'],[1,'1 día'],[0,'¡Es hoy!'],[-3,'Otra vez']]){await p.click('#abrir-ajustes');await p.fill('#fecha',mas(n));if(n==12)await p.screenshot({path:OUT+'/3-ajustes.png'});await p.click('#guardar');await p.waitForSelector('#ajustes',{state:'hidden'});t(e,(await p.textContent('#dias'))===e);t('servidor '+n,st.ajustes.fecha_encuentro===mas(n))}
await p.click('#abrir-ajustes');await p.fill('#kms','');await p.click('#guardar');t('km vacío',await p.isVisible('#error-ajustes'));
await p.fill('#kms','500');st.rechaza=1;await p.click('#guardar');await p.waitForFunction(()=>document.querySelector('#error-ajustes').textContent.includes('nube'));t('rechazo visible',1);st.rechaza=0;
await p.fill('#fecha',mas(12));await p.fill('#kms','441');await p.click('#guardar');await p.waitForSelector('#ajustes',{state:'hidden'});await p.waitForSelector('#aviso',{state:'hidden',timeout:9000});await p.screenshot({path:OUT+'/2-mar-izquierda.png'});
await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await p.waitForTimeout(600);t('sesión persiste',await p.isVisible('#abrir-ajustes'));
st.caida=1;await x.setOffline(true);await p.reload();await p.waitForTimeout(800);t('abre sin internet',(await p.textContent('#dias'))==='12 días');
await p.click('#abrir-ajustes');await p.fill('#kms','300');await p.click('#guardar');await p.waitForSelector('#pendiente:visible',{timeout:12000});t('queda pendiente',st.ajustes.km===441);
await p.reload();await p.waitForTimeout(500);t('pendiente sobrevive',(await p.textContent('#km')).startsWith('300'));
st.caida=0;await x.setOffline(false);await p.waitForFunction(()=>document.querySelector('#pendiente').hidden,null,{timeout:12000});t('se sube solo',st.ajustes.km===300);
await p.click('#abrir-ajustes');await p.click('#salir');await p.waitForSelector('#entrar:visible');t('recuerda quién',await p.isChecked('[value=izquierda]'));t('salir limpia',await p.evaluate(()=>!['di_sesion','di_cache','di_pendientes'].some(k=>localStorage[k])));t('sin km al salir',(await p.textContent('#km'))==='');
st.miembro=null;await entrar(p);await p.waitForFunction(()=>document.querySelector('#error-entrar').textContent.includes('falta el permiso'));t('intruso fuera',await p.isVisible('#entrar'));t('sin errores JS '+p.errs,!p.errs.length);
const s2={miembro:{id:'id-a',nombre:'N',isla:'derecha'},ajustes:{km:441,fecha_encuentro:mas(12)}};const o=await mk('iPhone 13',s2);t('quién vacío no entra',await o.p.evaluate(()=>!document.querySelector('#form-entrar').checkValidity()));o.p.q='derecha';await entrar(o.p);await o.p.waitForFunction(()=>document.querySelector('#km').textContent);await o.p.waitForTimeout(300);await o.p.screenshot({path:OUT+'/4-mar-derecha.png'});t('monita cerca',(await o.p.getAttribute('#cerca','href'))==='#monita');t('monito lejos',(await o.p.getAttribute('#lejos','href'))==='#monito');t('cuenta correcta',s2.correo==='monita@dosislas.example');
srv.vacio=1;const v=await mk('iPhone 13',s2);await v.p.check('[name=quien][value=derecha]',{force:true});await v.p.fill('#clave','x');await v.p.click('#boton-entrar');t('sin configurar',(await v.p.textContent('#error-entrar')).includes('todavía no está conectada'));
console.log('pasan',ok,'fallan',mal);await b.close();srv.close()})().catch(e=>{console.log('ERROR',e);process.exit(1)});
