// Dos islas · función "avisar". Manda un aviso a los teléfonos de la otra persona.
// Revisa la sesión de quien llama y que sea una de las dos personas. En Supabase se apaga
// "Verify JWT", porque la revisión se hace aquí. Los avisos nunca llevan el contenido.
const BASE = Deno.env.get('SUPABASE_URL');
const SECRETA = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const APP = 'https://mvrtinac.github.io';
const TEXTOS = { foto: ['Llegó una foto', 'mar'], botella: ['Llegó una botella', 'mar'], pregunta: ['Ya hay respuesta en la pregunta del día', 'pregunta'], prueba: ['Los avisos funcionan', 'mar'] };
// Solo se manda a los servicios de avisos conocidos (Apple, Google, Mozilla, Microsoft)
const SERVICIOS = /^https:\/\/([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;
const CORS = { 'Access-Control-Allow-Origin': APP, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin' };

const responder = function (estado, cuerpo) { return new Response(JSON.stringify(cuerpo), { status: estado, headers: Object.assign({ 'Content-Type': 'application/json' }, CORS) }); };
async function base(ruta, extra) {
  const r = await fetch(BASE + '/rest/v1/' + ruta, Object.assign({}, extra, { headers: Object.assign({ apikey: SECRETA, Authorization: 'Bearer ' + SECRETA, 'Content-Type': 'application/json' }, extra && extra.headers) }));
  if (!r.ok) throw new Error('base ' + ruta.split('?')[0] + ' ' + r.status);
  const t = await r.text(); return t ? JSON.parse(t) : null;
}
const txt = function (s) { return new TextEncoder().encode(s); };
const b64 = function (b) { return btoa(String.fromCharCode.apply(null, Array.from(new Uint8Array(b)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const de64 = function (s) { return Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); }); };
const unir = function (...l) { const r = new Uint8Array(l.reduce(function (n, x) { return n + x.length; }, 0)); let i = 0; l.forEach(function (x) { r.set(x, i); i += x.length; }); return r; };

async function llaves() {
  const lee = async function () { return (await base('vapid?select=publica,privada&id=eq.1'))[0]; };
  const ya = await lee(); if (ya) return ya;
  const par = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const nueva = { id: 1, publica: b64(await crypto.subtle.exportKey('raw', par.publicKey)), privada: await crypto.subtle.exportKey('jwk', par.privateKey) };
  await base('vapid', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(nueva) });
  return lee(); // si dos teléfonos llegaron juntos, vale la que quedó guardada
}
// Firma que pide el servicio de avisos (VAPID, RFC 8292)
async function firma(destino, v) {
  const k = await crypto.subtle.importKey('jwk', v.privada, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const cuerpo = b64(txt('{"typ":"JWT","alg":"ES256"}')) + '.' + b64(txt(JSON.stringify({ aud: new URL(destino).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: APP + '/dos-islas/' })));
  return 'vapid t=' + cuerpo + '.' + b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, txt(cuerpo))) + ', k=' + v.publica;
}
// Cifrado del aviso para ese teléfono (RFC 8291): ni Apple puede leerlo
async function cifrar(mensaje, p256dh, auth) {
  const curva = { name: 'ECDH', namedCurve: 'P-256' }, suya = de64(p256dh), par = await crypto.subtle.generateKey(curva, true, ['deriveBits']);
  const mia = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const comun = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', suya, curva, false, []) }, par.privateKey, 256);
  const hkdf = async function (sal, material, info, n) {
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info: info }, await crypto.subtle.importKey('raw', material, 'HKDF', false, ['deriveBits']), n * 8));
  };
  const ikm = await hkdf(de64(auth), comun, unir(txt('WebPush: info\0'), suya, mia), 32), sal = crypto.getRandomValues(new Uint8Array(16));
  const clave = await crypto.subtle.importKey('raw', await hkdf(sal, ikm, txt('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const cifrado = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: await hkdf(sal, ikm, txt('Content-Encoding: nonce\0'), 12) }, clave, unir(txt(mensaje), new Uint8Array([2])));
  return unir(sal, new Uint8Array([0, 0, 16, 0, 65]), mia, new Uint8Array(cifrado));
}

Deno.serve(async function (pedido) {
  if (pedido.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (pedido.method !== 'POST') return responder(405, { error: 'metodo' });
  const sesion = pedido.headers.get('authorization') || '';
  if (!/^Bearer \S+$/.test(sesion)) return responder(401, { error: 'sesion' });
  try {
    const u = await fetch(BASE + '/auth/v1/user', { headers: { apikey: SECRETA, Authorization: sesion } });
    const yo = u.ok ? (await u.json()).id : null; if (!yo) return responder(401, { error: 'sesion' });
    if (!(await base('miembros?select=id&id=eq.' + yo)).length) return responder(403, { error: 'permiso' });
    const que = (await pedido.json().catch(function () { return {}; })).que, v = await llaves();
    if (que === 'clave') return responder(200, { clave: v.publica });
    if (!Object.hasOwn(TEXTOS, que)) return responder(400, { error: 'que' });
    const destinos = await base('suscripciones_push?select=endpoint,p256dh,auth&miembro=' + (que === 'prueba' ? 'eq.' : 'neq.') + yo);
    const estados = await Promise.all(destinos.map(async function (d) {
      try {
        if (!SERVICIOS.test(d.endpoint)) return 0;
        const r = await fetch(d.endpoint, { method: 'POST', headers: { Authorization: await firma(d.endpoint, v), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '86400', Urgency: 'high' }, body: await cifrar(JSON.stringify({ texto: TEXTOS[que][0], ir: TEXTOS[que][1], que: que }), d.p256dh, d.auth) });
        // El teléfono ya no recibe avisos: se olvida
        if (r.status === 404 || r.status === 410) await base('suscripciones_push?endpoint=eq.' + encodeURIComponent(d.endpoint), { method: 'DELETE' });
        else if (!r.ok) console.error('aviso ' + r.status + ' ' + (await r.text()).slice(0, 200));
        return r.status;
      } catch (e) { console.error('aviso ' + e.message); return 0; }
    }));
    return responder(200, { enviados: estados.filter(function (s) { return s >= 200 && s < 300; }).length, telefonos: destinos.length });
  } catch (e) {
    console.error(e.message); return responder(500, { error: 'servidor' });
  }
});
