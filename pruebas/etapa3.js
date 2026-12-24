const {chromium,OUT,res,t,srv,db,mk,toast}=require('./comun.js');
const hoy=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Santiago'}).format(new Date(Date.now()+(d||0)*864e5));
const txt=(p,s)=>p.textContent(s),ve=(p,s)=>p.isVisible(s),ref=p=>p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
const espera=async f=>{for(let i=0;i<80;i++){if(f())return true;await new Promise(r=>setTimeout(r,100))}return false};
(async()=>{await new Promise(r=>srv.listen(0,r));const br=await chromium.launch();const ca={},cb={};
const [A,B]=await Promise.all([mk(br,'iPhone 14 Pro Max','a',ca),mk(br,'iPhone 13','b',cb)]);const a=A.p,b=B.p;
// Pregunta
await a.click('[data-ir=pregunta]');t('sin preguntas avisa',(await txt(a,'#p-estado')).includes('Todavía no hay')&&!await ve(a,'#form-respuesta'));
db.pregunta={fecha:hoy(),texto:'¿Qué fue lo primero que pensaste cuando me viste?'};db.respuestas.push({fecha:hoy(-1),autor:'a',texto:'Ayer yo',preg:'¿La de ayer?'},{fecha:hoy(-1),autor:'b',texto:'Ayer ella',preg:'¿La de ayer?'});
await ref(a);await a.waitForSelector('#form-respuesta:visible');t('punto de pregunta',await ve(a,'#punto-pregunta'));
await a.fill('#respuesta','   ');await a.click('#encender');t('respuesta en blanco',await ve(a,'#error-respuesta')&&db.respuestas.length==2);
await a.fill('#respuesta','<i>Que quería</i> hablarte');await a.reload();await a.waitForFunction(()=>document.querySelector('#km').textContent);await a.click('[data-ir=pregunta]');t('borrador sobrevive',(await a.inputValue('#respuesta')).includes('hablarte'));
ca.rechaza=1;await a.click('#encender');await a.waitForSelector('#error-respuesta:visible');t('error conserva texto',(await a.inputValue('#respuesta')).includes('hablarte'));ca.rechaza=0;
ca.corta=1;await a.click('#encender');await a.waitForFunction(()=>document.querySelector('#error-respuesta').textContent.includes('conexión')||!document.querySelector('#form-respuesta').offsetParent);if(await ve(a,'#encender'))await a.click('#encender');
await a.waitForSelector('#form-respuesta',{state:'hidden'});t('respuesta cortada no duplica',db.respuestas.filter(x=>x.autor=='a'&&x.fecha==hoy()).length==1);
t('faro apagado con uno',!await a.$eval('#pregunta',e=>e.classList.contains('encendido')));t('sin punto',!await ve(a,'#punto-pregunta'));
await b.click('[data-ir=pregunta]');await ref(b);await b.waitForFunction(()=>document.querySelector('#p-estado').textContent.includes('ya contestó'));t('no se ve antes de contestar',!(await b.content()).includes('hablarte'));await b.setViewportSize({width:390,height:844});await b.screenshot({path:OUT+'/s3-1falta.png'});
await b.fill('#respuesta','Que tenías cara de monito.');await b.click('#encender');await b.waitForSelector('#pregunta.encendido');t('se abren las dos',await b.locator('#p-globos .globo').count()==2);
await ref(a);await a.waitForSelector('#pregunta.encendido');t('texto sin HTML',(await txt(a,'#p-globos')).includes('<i>'));await a.waitForTimeout(1700);await a.screenshot({path:OUT+'/s3-2listo.png'});
await a.click('#ver-anteriores');await a.waitForSelector('#d-anteriores[open]');t('anteriores sin la de hoy',(await a.locator('#lista-anteriores .globo').count())==2&&(await txt(a,'#lista-anteriores')).includes('¿La de ayer?'));await a.click('#d-anteriores [data-cerrar]');
// Nebula
await a.setViewportSize({width:430,height:932});
await a.click('[data-ir=nebula]');t('nadie todavía',(await txt(a,'#q-comida'))=='Todavía nadie');
const val=(p,q)=>p.getAttribute('#n-'+q,'aria-valuenow'),centro=async(p,q)=>{const r=await p.locator(q).boundingBox();return [r.x+r.width/2,r.y+r.height/2]},boca=p=>p.evaluate(()=>E('(()=>{const c=lugarBoca();return [c.clientX,c.clientY]})()')),libre=p=>p.waitForFunction(()=>E('(()=>!bocado)()'));
const arrastra=async(p,n,hasta)=>{const c=await centro(p,`.comida >> nth=${n}`);await p.mouse.move(...c);await p.mouse.down();await p.mouse.move(...hasta,{steps:8})};
let m=await boca(a);await arrastra(a,0,[m[0],m[1]+18]);t('abre la boca',await a.$eval('#gata-uso',e=>e.classList.contains('abre')));await a.screenshot({path:OUT+'/s3-3a-come.png'});await a.mouse.up();await a.waitForFunction(()=>document.querySelector('#gata-uso').classList.contains('mastica'));t('dice ñam',(await txt(a,'#animo')).includes('Ñam'));await a.screenshot({path:OUT+'/s3-3b-mastica.png'});
t('un bocado suma 25',await espera(()=>db.cuidados.length==1)&&await val(a,'comida')=='65');await libre(a);
await arrastra(a,1,[40,300]);await a.mouse.up();await libre(a);await a.waitForTimeout(100);t('soltar lejos no cuenta',db.cuidados.length==1&&await a.locator('#bocado').count()==0&&await a.locator('.comida.fuera').count()==0);
await a.click('.comida >> nth=2');await libre(a);t('un toque también sirve',await espera(()=>db.cuidados.length==2)&&await val(a,'comida')=='90');
await a.click('.comida >> nth=3');await a.waitForFunction(()=>document.querySelector('#animo').textContent.includes('llenita'));await libre(a);t('llenita no guarda',db.cuidados.length==2);
await b.click('[data-ir=nebula]');await ref(b);await b.waitForFunction(()=>document.querySelector('#q-comida').textContent.startsWith('Monito, hoy'));t('ella ve quién le dio y cuánto',await val(b,'comida')=='90');
// Pelota
const pe=await centro(a,'#sombra');const juegos=()=>db.cuidados.filter(c=>c.tipo=='juego').length;
await a.mouse.click(pe[0],pe[1]-24);await a.waitForFunction(()=>E('(()=>cabezazos>=1)()'));t('la cabecea',await ve(a,'#toques'));await a.screenshot({path:OUT+'/s3-3c-pelota.png'});
for(let i=0;i<30&&!juegos();i++){await a.evaluate(()=>E('(()=>{if(!viva||bola.y>300)patear()})()'));await a.waitForTimeout(250)}t('cuatro cabezazos suman juego',juegos()==1&&await val(a,'juego')=='65'&&await a.evaluate(()=>+localStorage.di_record>=1));
await a.waitForFunction(()=>E('(()=>!viva)()'),null,{timeout:12000});t('la pelota se detiene en la arena',await a.evaluate(()=>E('(()=>bola.y==402&&bola.x>=28&&bola.x<=362)()')));
const q=await a.evaluate(()=>{const c=document.querySelector('#pelota-giro').getBoundingClientRect();return [c.x+c.width/2,c.y+c.height/2]});await a.mouse.move(...q);await a.mouse.down();await a.mouse.move(q[0]>215?80:350,q[1]-150,{steps:6});t('la mano la lleva',await a.evaluate(()=>E('(()=>!!mano&&bola.y<330)()')));await a.mouse.up();t('sale lanzada',await a.evaluate(()=>E('(()=>Math.abs(bola.vx)>50)()')));
const sim=await a.evaluate(()=>E(`(()=>{let malos=0,dan=0,max=0;for(let i=0;i<400;i++){bola.x=28+Math.random()*334;bola.y=28+Math.random()*374;bola.vx=(Math.random()-.5)*2200;bola.vy=(Math.random()-.5)*2200;let n=0;while(pasoBola(.008)&&n<6000){n++;if(!(bola.x>=28&&bola.x<=362&&bola.y>=28&&bola.y<=402.01)){malos++;break}}max=Math.max(max,n);if(n>=6000)malos++}return {malos,max}})()`));t('400 lanzamientos terminan dentro '+JSON.stringify(sim),sim.malos==0);
await a.waitForFunction(()=>E('(()=>!(leer(K_COLA)||[]).length&&!viva)()'),null,{timeout:12000});await a.waitForTimeout(300);db.cuidados.splice(2);db.cuidados.push({id:'jj',autor:'a',tipo:'juego',created_at:new Date().toISOString()});
const n1=db.cuidados.length;cb.caida=1;await B.x.setOffline(true);for(const i of[0]){await b.evaluate(()=>E('(()=>datos.comidas=[])()'));await b.click(`.comida >> nth=${i}`);await toast(b,'Sin conexión')}t('bocado en cola',db.cuidados.length==n1&&(await txt(b,'#q-comida')).startsWith('Tú'));
cb.caida=0;await B.x.setOffline(false);t('sale solo una vez',await espera(()=>db.cuidados.length==n1+1)&&db.cuidados[n1].tipo=='comida');
db.cuidados.forEach(c=>c.created_at=new Date(Date.now()-40*36e5).toISOString());await ref(a);await a.waitForFunction(()=>document.querySelector('#n-comida').getAttribute('aria-valuenow')=='6');t('hambre con las horas',await ve(a,'#punto-nebula'));
await a.locator('#tocar-gata').click({force:true});t('caricia '+await a.locator('#corazones path').count()+await txt(a,'#animo')+await val(a,'juego'),await a.locator('#corazones path').count()==5&&(await txt(a,'#animo')).includes('Prrr'));await a.waitForTimeout(500);await a.screenshot({path:OUT+'/s3-3nebula.png'});
// Tesoro
const g=p=>p.evaluate(()=>JSON.parse(localStorage.di_tesoro||'null'));
await a.click('#abrir-tesoro');await a.click('#celdas button >> nth=0');let j=await g(a);if(j.t==0){await a.click('#otra-vez');await a.click('#celdas button >> nth=0');j=await g(a)}
await a.screenshot({path:OUT+'/s3-4tesoro.png'});await a.click('#d-tesoro [data-cerrar]');await a.click('#abrir-tesoro');t('partida sigue al volver',(await g(a)).t==j.t&&(await txt(a,'#palas'))=='5 palas');
for(let i=0,n=0;n<5;i++){if(i==j.t||j.hoyos.includes(i))continue;await a.click(`#celdas button >> nth=${i}`);n++}
t('pierde sin premio',await ve(a,'#otra-vez')&&(await txt(a,'#pista')).includes('acabaron')&&await a.locator('.cofre').count()==1);const antes=db.tesoros.length;await a.click(`#celdas button >> nth=${j.t}`);t('no cava después de perder',db.tesoros.length==antes);
const vistos=new Set(db.tesoros.map(x=>x.premio));while(vistos.size<8&&db.tesoros.length<12){await a.click('#otra-vez');j=await g(a);await a.click(`#celdas button >> nth=${j.t}`);const n=db.tesoros.length;await a.waitForFunction(()=>document.querySelector('#pista').textContent.includes('encontraste'));vistos.add(j.premio);await a.waitForTimeout(60)}
t('ocho premios sin repetir',vistos.size==8&&await espera(()=>db.tesoros.length==8));await a.waitForTimeout(200);await a.screenshot({path:OUT+'/s3-5gana.png'});
const cabe=await a.evaluate(()=>{const c=[...document.querySelectorAll('#celdas button')].map(x=>x.getBoundingClientRect());return [Math.min(...c.map(r=>r.width)),document.querySelector('#coleccion').getBoundingClientRect().bottom<=innerHeight]});t('celdas tocables '+cabe,cabe[0]>=44);
await a.click('#d-tesoro [data-cerrar]');t('juguetes en la isla',await a.locator('#juguetes use').count()==4);await a.waitForTimeout(1500);await a.screenshot({path:OUT+'/s3-6juguetes.png'});await a.click('[data-ir=mar]');t('hallazgos en mi mar',await a.locator('#hallazgos use').count()==4);await a.screenshot({path:OUT+'/s3-7mar.png'});await a.setViewportSize({width:430,height:932});await a.waitForTimeout(200);await a.screenshot({path:OUT+'/s3-8mar.png'});
await ref(b);await b.waitForFunction(()=>document.querySelectorAll('#juguetes use').length==4);t('juguetes compartidos, isla propia',await b.locator('#hallazgos use').count()==0);
// Copia vieja de la etapa 2 y salida
await b.evaluate(()=>{const c=JSON.parse(localStorage.di_cache);['pregunta','respuestas','comidas','juegos','tesoros'].forEach(k=>delete c[k]);localStorage.di_cache=JSON.stringify(c)});cb.caida=1;await b.reload();await b.waitForTimeout(500);t('abre con copia vieja',await ve(b,'#nav'));cb.caida=0;
for(const p of[a,b])for(const v of['pregunta','nebula','mar']){await p.click(`[data-ir=${v}]`);t('sin desborde '+v,await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
await a.click('#abrir-ajustes');await a.click('#salir');await a.waitForSelector('#entrar:visible');t('salir limpia',await a.evaluate(()=>!['di_cola','di_respuesta','di_tesoro','di_record','di_cache'].some(k=>localStorage[k])));
t('errores JS '+a.errs+b.errs,!a.errs.length&&!b.errs.length);
console.log('etapa 3: pasan',res.ok,'fallan',res.mal);await br.close();srv.close()})().catch(e=>{console.log('ERROR',e.message.slice(0,600),e.stack.split('\n').filter(l=>l.includes('etapa3')).join(),'pasan',res.ok);process.exit(1)});
