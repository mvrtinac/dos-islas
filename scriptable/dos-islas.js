// Dos islas · widgets para Scriptable
// 1. Pega este código en Scriptable. 2. En la app: Ajustes > Widgets > copia tu llave.
// 3. Toca ▶ aquí: la llave se guarda en el llavero del iPhone, nunca en este archivo.
// Al poner un widget, el campo "Parameter" elige qué muestra: foto, dias, botella, nebula o km.
const APP = 'https://mvrtinac.github.io/dos-islas/';
const SERVIDOR = 'https://vqnqqyaimjvfmauhsepn.supabase.co/functions/v1/widgets';
const ZONA = 'America/Santiago', LLAVE = 'dos-islas-llave', DIBUJOS = '1'; // subir DIBUJOS si cambian los fondos
const MARINO = new Color('#0f1d4d'), BLANCO = new Color('#ffffff'), ROSA = new Color('#ffc7d1');
const fm = FileManager.local(), CARPETA = fm.joinPath(fm.documentsDirectory(), 'dos-islas');
if (!fm.fileExists(CARPETA)) fm.createDirectory(CARPETA, true);
const ruta = (n) => fm.joinPath(CARPETA, n);

/* ===== Datos: primero la nube; si no hay conexión, lo último guardado ===== */
function limpiar(deja) { fm.listContents(CARPETA).forEach((n) => { if (!deja || deja(n)) { try { fm.remove(ruta(n)); } catch (e) { /* otro widget ya lo borró */ } } }); }
async function pedir(llave) {
  const r = new Request(SERVIDOR);
  r.method = 'POST'; r.headers = { 'x-llave': llave, 'Content-Type': 'application/json' }; r.body = '{}'; r.timeoutInterval = 12;
  const d = await r.loadJSON();
  return { estado: r.response.statusCode, datos: d };
}
async function traer() {
  if (!Keychain.contains(LLAVE)) return { falta: 'Abre Scriptable y toca Dos islas para poner tu llave' };
  try {
    const r = await pedir(Keychain.get(LLAVE));
    if (r.estado === 401) { limpiar((n) => !n.startsWith('fondo-')); return { falta: 'Tu llave ya no sirve. Copia una nueva en la app' }; }
    if (r.estado === 200) { fm.writeString(ruta('datos.json'), JSON.stringify(r.datos)); return r.datos; }
  } catch (e) { console.warn('Sin conexión: ' + e); }
  if (fm.fileExists(ruta('datos.json'))) return JSON.parse(fm.readString(ruta('datos.json')));
  return { falta: 'Sin conexión. Se arregla solo cuando vuelva' };
}
async function imagen(nombre, url) {
  if (!fm.fileExists(ruta(nombre))) {
    const r = new Request(url); r.timeoutInterval = 15;
    const d = await r.load(); if (r.response.statusCode !== 200) throw new Error('imagen ' + r.response.statusCode);
    fm.write(ruta(nombre), d);
  }
  return fm.readImage(ruta(nombre));
}
const fondo = (n) => imagen('fondo-' + n + '-' + DIBUJOS + '.png', APP + 'scriptable/' + n + '.png?v=' + DIBUJOS);
// Baja la imagen una sola vez y borra la anterior
async function privada(tipo, id, url) {
  const n = tipo + '-' + id, im = await imagen(n, url);
  limpiar((x) => x.startsWith(tipo + '-') && x !== n); return im;
}

/* ===== Textos ===== */
const dia = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
function faltan(d) { return d.fecha ? Math.round((Date.parse(d.fecha) - Date.parse(dia(new Date()))) / 864e5) : null; }
function viaje(d) { const n = faltan(d); return n === null || n < 0 ? 'Pronto nos vemos' : n === 0 ? '¡Hoy llega el barco!' : 'El barco llega en ' + n + (n === 1 ? ' día' : ' días'); }
function cuando(iso) {
  const f = new Date(iso), h = new Intl.DateTimeFormat('es-CL', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(f);
  if (dia(f) === dia(new Date())) return h;
  if (dia(f) === dia(new Date(Date.now() - 864e5))) return 'ayer ' + h;
  return new Intl.DateTimeFormat('es-CL', { timeZone: ZONA, day: 'numeric', month: 'short' }).format(f);
}
// La misma cuenta que usa la app
function nebula(d) {
  const n = (veces, dura) => { // cada bocado o rato de pelota suma 25 y baja con las horas
    let v = 40, antes = 0;
    veces.map((x) => Date.parse(x)).sort((a, b) => a - b).concat(0).forEach((h) => {
      const t = h || Date.now(); if (antes) v = Math.max(0, v - Math.max(0, t - antes) / 36e5 / dura * 100);
      if (h) v = Math.min(100, v + 25); antes = t;
    });
    return v;
  };
  const c = n(d.comidas || [d.comida].filter(Boolean), 20) < 30, j = n(d.juegos || [d.juego].filter(Boolean), 26) < 30;
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  if (h >= 23 || h < 7) return { corto: 'zzz', texto: 'Nebula duerme', duerme: true };
  return c && j ? { corto: 'mimos', texto: 'Quiere mimos' } : c ? { corto: 'hambre', texto: 'Tiene hambre' } : j ? { corto: 'jugar', texto: 'Quiere jugar' } : { corto: 'feliz', texto: 'Está feliz' };
}
function mensajeBotella(d) { return d.botella.texto || 'Te mandó un dibujo'; }

/* ===== Piezas ===== */
function texto(caja, t, tam, color, lineas) {
  const x = caja.addText(String(t)); x.font = Font.heavyRoundedSystemFont(tam); x.textColor = color; x.lineLimit = lineas || 1; x.minimumScaleFactor = 0.6; return x;
}
function sombra(x) { x.shadowColor = new Color('#0f1d4d', 0.9); x.shadowRadius = 4; return x; }
// La foto va detrás del dibujo, que tiene un hueco transparente en la vela
function enLaVela(escena, foto, hueco) {
  const c = new DrawContext(), T = escena.size, k = T.width / 338; c.size = T; c.respectScreenScale = false; c.opaque = true;
  c.setFillColor(new Color('#dfe9ff')); c.fillRect(new Rect(0, 0, T.width, T.height));
  if (foto) {
    const e = Math.max(hueco.w * k / foto.size.width, hueco.h * k / foto.size.height), w = foto.size.width * e, h = foto.size.height * e;
    c.drawImageInRect(foto, new Rect((hueco.x + hueco.w / 2) * k - w / 2, (hueco.y + hueco.h / 2) * k - h / 2, w, h));
  }
  c.drawImageInRect(escena, new Rect(0, 0, T.width, T.height)); return c.getImage();
}

/* ===== Pantalla de inicio ===== */
async function wFoto(w, d, familia) {
  const foto = d.foto ? await privada('foto', d.foto.id, d.foto.url) : null;
  const t = d.foto ? d.foto.texto || (d.foto.autor === 'Tú' ? 'Tu foto va en el barco' : 'Una foto para ti') : 'El barco espera su primera foto';
  const pie = d.foto ? d.foto.autor + ', ' + cuando(d.foto.hora) : viaje(d);
  if (familia === 'small') {
    if (foto) w.backgroundImage = foto; else w.backgroundImage = await fondo('dias');
    w.setPadding(12, 14, 12, 14); w.addSpacer(); sombra(texto(w, foto ? d.foto.autor : 'Sin fotos aún', 15, BLANCO)); return;
  }
  if (familia === 'medium') {
    w.backgroundImage = enLaVela(await fondo('mediano'), foto, { x: 24, y: 16, w: 152, h: 104 }); w.setPadding(16, 0, 14, 14);
    const fila = w.addStack(); fila.addSpacer(); const col = fila.addStack(); col.layoutVertically(); col.size = new Size(138, 0);
    texto(col, t, 18, MARINO, 3); w.addSpacer();
    const f2 = w.addStack(); f2.addSpacer(); const c2 = f2.addStack(); c2.size = new Size(138, 0); texto(c2, pie, 13, BLANCO); c2.addSpacer(); return;
  }
  w.backgroundImage = enLaVela(await fondo('grande'), foto, { x: 59, y: 28, w: 220, h: 170 }); w.setPadding(16, 18, 15, 18);
  w.addSpacer(); texto(w, t, 21, BLANCO, 2); w.addSpacer(3); texto(w, pie, 14, BLANCO);
}
async function wDias(w, d) {
  const n = faltan(d); w.backgroundImage = await fondo('dias'); w.setPadding(10, 14, 11, 14);
  if (n === null || n < 0) { texto(w, 'Pronto', 32, MARINO); texto(w, 'nos vemos', 16, MARINO); }
  else if (n === 0) { texto(w, '¡Hoy!', 38, MARINO); texto(w, 'llega el barco', 16, MARINO); }
  else { texto(w, n, 50, MARINO); texto(w, n === 1 ? 'día de mar' : 'días de mar', 16, MARINO); }
  w.addSpacer(); texto(w, d.km.toLocaleString('es-CL') + ' km', 19, BLANCO);
}
async function wBotella(w, d) {
  const b = d.botella;
  if (b && b.dibujo) {
    w.backgroundColor = BLANCO; w.setPadding(8, 8, 8, 8);
    const im = w.addImage(await privada('dibujo', b.id, b.dibujo)); im.imageSize = new Size(112, 112); im.centerAlignImage(); im.applyFittingContentMode();
    const x = texto(w, b.texto || d.otro + ', ' + cuando(b.hora), 13, MARINO); x.centerAlignText(); return;
  }
  if (b) {
    w.backgroundImage = await fondo('nota'); w.setPadding(13, 14, 12, 14);
    texto(w, d.nuevas ? 'Botella nueva' : 'Botella', 13, ROSA); w.addSpacer(4); texto(w, b.texto, 18, BLANCO, 4);
    w.addSpacer(); texto(w, d.otro + ', ' + cuando(b.hora), 13, BLANCO); return;
  }
  w.backgroundImage = await fondo('botella'); w.setPadding(12, 10, 12, 10); w.addSpacer(); texto(w, 'Sin botellas aún', 15, BLANCO).centerAlignText();
}
async function wNebula(w, d) {
  const n = nebula(d); w.backgroundImage = await fondo(n.duerme ? 'nebula-duerme' : 'nebula'); w.setPadding(12, 8, 11, 8);
  w.addSpacer(); texto(w, n.texto, 16, BLANCO).centerAlignText();
}

/* ===== Pantalla de bloqueo: un solo color y poco espacio ===== */
function bloqueo(w, d, familia, que) {
  const linea = (caja, t, tam, n) => { const x = caja.addText(String(t)); x.font = Font.boldRoundedSystemFont(tam); x.lineLimit = n || 1; x.minimumScaleFactor = 0.6; return x; };
  if (familia === 'accessoryInline') { linea(w, d.falta ? 'Dos islas: falta la llave' : que === 'km' ? d.km + ' km hasta su isla' : que === 'nebula' ? nebula(d).texto : viaje(d), 14); return; }
  w.addAccessoryWidgetBackground = true;
  if (familia === 'accessoryCircular') {
    w.setPadding(4, 4, 4, 4); if (d.falta) { linea(w, 'Abre', 13).centerAlignText(); return; }
    if (que === 'nebula') {
      const s = SFSymbol.named('cat.fill') || SFSymbol.named('pawprint.fill'), im = w.addImage(s.image); im.imageSize = new Size(26, 26); im.tintColor = BLANCO; im.centerAlignImage();
      linea(w, nebula(d).corto, 11).centerAlignText(); return;
    }
    const n = faltan(d), dias = que === 'dias', falta = n === null || n < 0;
    linea(w, !dias ? d.km : falta ? '?' : n, 22).centerAlignText(); linea(w, !dias ? 'km' : n === 1 ? 'día' : 'días', 12).centerAlignText(); return;
  }
  w.setPadding(4, 8, 4, 8); if (d.falta) { linea(w, d.falta, 13, 3); return; }
  if (que === 'botella' && d.botella) { linea(w, d.nuevas > 1 ? d.nuevas + ' botellas nuevas' : d.nuevas ? 'Botella nueva' : 'De ' + d.otro, 12); linea(w, mensajeBotella(d), 14, 2); }
  else if (que === 'nebula') { linea(w, 'Nebula', 12); linea(w, nebula(d).texto, 16); }
  else { linea(w, viaje(d), 16, 2); linea(w, d.km + ' km', 13); }
}

/* ===== Armar el widget ===== */
const DEFECTO = { small: 'dias', medium: 'foto', large: 'foto', extraLarge: 'foto', accessoryCircular: 'km', accessoryRectangular: 'botella', accessoryInline: 'dias' };
async function armar(familia, parametro) {
  const que = String(parametro || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') || DEFECTO[familia];
  const w = new ListWidget(); w.url = APP; w.refreshAfterDate = new Date(Date.now() + 15 * 6e4);
  const d = await traer();
  if (familia.startsWith('accessory')) { bloqueo(w, d, familia, que); return w; }
  w.backgroundColor = new Color('#203a82');
  if (d.falta) { w.setPadding(14, 14, 14, 14); texto(w, 'Dos islas', 18, ROSA); w.addSpacer(6); texto(w, d.falta, 15, BLANCO, 5); return w; }
  try {
    if (familia !== 'small' || que === 'foto') await wFoto(w, d, familia);
    else if (que === 'botella') await wBotella(w, d);
    else if (que === 'nebula') await wNebula(w, d);
    else await wDias(w, d);
    return w;
  } catch (e) { // sin red y sin la imagen guardada: al menos el texto
    console.warn(String(e)); const s = new ListWidget(); s.url = APP; s.backgroundColor = new Color('#203a82'); s.refreshAfterDate = new Date(Date.now() + 5 * 6e4);
    texto(s, viaje(d), 18, BLANCO, 3); s.addSpacer(6); texto(s, d.km + ' km', 15, ROSA); return s;
  }
}

/* ===== Al abrirlo dentro de Scriptable ===== */
async function decir(titulo, mensaje) { const a = new Alert(); a.title = titulo; a.message = mensaje; a.addAction('Listo'); await a.presentAlert(); }
async function ponerLlave() {
  const pegada = (Pasteboard.pasteString() || '').trim();
  if (!/^[0-9a-f]{64}$/.test(pegada)) { await decir('Falta tu llave', 'En la app Dos islas entra a Ajustes, Widgets y toca "Copiar mi llave". Después vuelve aquí y toca ▶ otra vez.'); return false; }
  let r; try { r = await pedir(pegada); } catch (e) { await decir('Sin conexión', 'No se pudo revisar la llave. Prueba de nuevo.'); return false; }
  if (r.estado !== 200) { await decir('No funcionó', r.estado === 401 ? 'Esa llave ya no sirve. Copia una nueva en la app.' : 'El servidor de los widgets no respondió bien (' + r.estado + ').'); return false; }
  Keychain.set(LLAVE, pegada); Pasteboard.copyString(' '); limpiar(); // la llave no queda en el portapapeles
  await decir('¡Listo!', 'Tu llave quedó guardada. Ya puedes agregar los widgets.'); return true;
}
async function actualizar() {
  try {
    const r = new Request(APP + 'scriptable/dos-islas.js?t=' + Date.now()), c = await r.loadString();
    if (r.response.statusCode !== 200 || !c.startsWith('// Dos islas')) throw new Error('descarga');
    const nube = FileManager.iCloud(), aqui = module.filename; (nube.fileExists(aqui) ? nube : fm).writeString(aqui, c); limpiar((n) => n.startsWith('fondo-'));
    await decir('Actualizado', 'Cierra este código y ábrelo de nuevo.');
  } catch (e) { await decir('No se pudo actualizar', 'Revisa la conexión y prueba de nuevo.'); }
}
async function menu() {
  if (!Keychain.contains(LLAVE) && !(await ponerLlave())) return;
  const a = new Alert(); a.title = 'Dos islas';
  ['Ver widget grande', 'Ver widget mediano', 'Ver días', 'Ver botella', 'Ver Nebula', 'Cambiar mi llave', 'Actualizar código'].forEach((x) => a.addAction(x)); a.addCancelAction('Cerrar');
  const i = await a.presentSheet();
  if (i === 0) await (await armar('large')).presentLarge();
  else if (i === 1) await (await armar('medium')).presentMedium();
  else if (i >= 2 && i <= 4) await (await armar('small', ['dias', 'botella', 'nebula'][i - 2])).presentSmall();
  else if (i === 5) await ponerLlave();
  else if (i === 6) await actualizar();
}
if (config.runsInWidget || config.runsInAccessoryWidget) Script.setWidget(await armar(config.widgetFamily || 'small', args.widgetParameter));
else await menu();
Script.complete();
