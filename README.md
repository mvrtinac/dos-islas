# Dos islas

App web privada para dos personas, instalable en el iPhone. Los datos viven en Supabase, detrás de login y permisos por fila; en este repositorio no va ningún dato personal.

- `index.html`: la app. La conexión se configura en `CONFIG`, solo con la clave pública.
- `supabase/preguntas.sql`: banco de preguntas del día. Se ejecuta en el SQL Editor y se puede repetir.
- `scriptable/`: código y fondos de los widgets de iPhone (app Scriptable).
- `supabase/functions/widgets/index.ts`: función que valida la llave del teléfono y entrega lo que muestran los widgets. Va con "Verify JWT" apagado.
- `mar.mp3`: música de fondo original, hecha para esta app.
- `supabase/schema.sql`: tablas y permisos. Se ejecuta una vez.
- `supabase/cuentas.sql`: plantilla para dar acceso a las dos cuentas. Los datos reales se escriben en Supabase, no aquí.
- `.github/workflows/mantener.yml`: consulta diaria para que la base gratuita no se pause.

Al publicar cambios, sube el número de `VERSION` en `sw.js`.

## Pruebas

- `bash pruebas/base.sh`: tablas y permisos en un Postgres local.
- `node pruebas/etapa1.js . /tmp`, `node pruebas/etapa2.js . /tmp`, `node pruebas/etapa3.js . /tmp` y `node pruebas/etapa4.js . /tmp`: la app en teléfonos simulados, con un servidor imitado (usa Playwright). Nunca tocan la base real.

## Avisos

1. Ejecutar `supabase/etapa5.sql` en el SQL Editor.
2. Crear la Edge Function `avisar` con `supabase/functions/avisar/index.ts` y apagar "Verify JWT" (la función revisa la sesión por su cuenta).

Las llaves de los avisos las crea la función sola y quedan en una tabla que solo lee el servidor.
