const {chromium,OUT,res,t,srv,db,arch,mk,toast}=require('./comun.js');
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
console.log('etapa 2: pasan',res.ok,'fallan',res.mal);await br.close();srv.close()})().catch(e=>{console.log('ERROR',e.message,'pasan',res.ok);process.exit(1)});
