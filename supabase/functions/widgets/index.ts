// Dos islas · función "widgets". Entrega lo justo para pintar los widgets.
// No usa sesión: cada teléfono manda su propia llave y aquí se compara su huella.
// En Supabase hay que apagar "Verify JWT" en esta función, porque la llave no es un JWT.
// La clave secreta la pone Supabase solo en el servidor: no se copia ni se escribe aquí.
const URL_BASE = Deno.env.get('SUPABASE_URL');
const SECRETA = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const CABECERAS = { apikey: SECRETA, Authorization: 'Bearer ' + SECRETA, 'Content-Type': 'application/json' };

function responder(estado, cuerpo) {
  return new Response(JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
}
async function leer(consulta) {
  const r = await fetch(URL_BASE + '/rest/v1/' + consulta, { headers: CABECERAS });
  if (!r.ok) throw new Error('consulta ' + consulta.split('?')[0] + ' ' + r.status);
  return r.json();
}
// Enlace privado que vence a los 10 minutos
async function enlace(ruta) {
  const r = await fetch(URL_BASE + '/storage/v1/object/sign/recuerdos/' + ruta, { method: 'POST', headers: CABECERAS, body: '{"expiresIn":600}' });
  if (!r.ok) throw new Error('enlace ' + r.status);
  return URL_BASE + '/storage/v1' + (await r.json()).signedURL;
}

Deno.serve(async function (pedido) {
  if (pedido.method !== 'POST') return responder(405, { error: 'metodo' });
  const llave = pedido.headers.get('x-llave') || '';
  if (!/^[0-9a-f]{64}$/.test(llave)) return responder(401, { error: 'llave' });
  try {
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(llave)));
    const huella = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    const duenio = (await leer('llaves_widget?select=miembro&huella=eq.' + huella))[0];
    if (!duenio) return responder(401, { error: 'llave' });
    const yo = duenio.miembro, ultimas = '&order=created_at.desc&limit=1', bocados = '&order=created_at.desc&limit=12';
    const campos = 'fotos?select=id,autor,ruta_mini,descripcion,created_at&al_widget=is.true&autor=';
    const [gente, ajustes, suya, mia, botella, nuevas, comida, juego] = await Promise.all([
      leer('miembros?select=id,nombre'), leer('ajustes?select=km,fecha_encuentro&id=eq.1'),
      leer(campos + 'neq.' + yo + ultimas), leer(campos + 'eq.' + yo + ultimas),
      leer('botellas?select=id,texto,dibujo_ruta,abierta_en,created_at&autor=neq.' + yo + ultimas),
      leer('botellas?select=id&abierta_en=is.null&autor=neq.' + yo + '&limit=100'),
      leer('cuidados?select=created_at&tipo=eq.comida' + bocados), leer('cuidados?select=created_at&tipo=eq.juego' + bocados)
    ]);
    const nombre = function (id) { return id === yo ? 'Tú' : (gente.find(function (g) { return g.id === id; }) || { nombre: '' }).nombre; };
    const f = suya[0] || mia[0], b = botella[0], otro = gente.find(function (g) { return g.id !== yo; });
    return responder(200, {
      otro: otro ? otro.nombre : 'Tu amor', km: ajustes[0].km, fecha: ajustes[0].fecha_encuentro,
      foto: f ? { id: f.id, autor: nombre(f.autor), texto: f.descripcion, hora: f.created_at, url: await enlace(f.ruta_mini) } : null,
      botella: b ? { id: b.id, texto: b.texto, hora: b.created_at, dibujo: b.dibujo_ruta ? await enlace(b.dibujo_ruta) : null } : null,
      nuevas: nuevas.length, comidas: comida.map(function (c) { return c.created_at; }), juegos: juego.map(function (c) { return c.created_at; })
    });
  } catch (e) {
    console.error(e.message); // queda en los registros de Supabase, sin datos personales
    return responder(500, { error: 'servidor' });
  }
});
