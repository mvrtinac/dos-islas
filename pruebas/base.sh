#!/bin/bash
# Prueba schema.sql y los permisos en un Postgres local y desechable. Ejecutar como root.
set -e
R=$(cd "$(dirname "$0")/.." && pwd); D=$(mktemp -d /var/tmp/islas-XXXX); B=$(ls -d /usr/lib/postgresql/*/bin | tail -1)
cp "$R"/supabase/*.sql "$R"/pruebas/*.sql "$D"; chown -R postgres "$D"
su postgres -s /bin/bash -c "
$B/initdb -D $D/db -A trust >/dev/null; $B/pg_ctl -D $D/db -o '-k $D -c listen_addresses=' -w -l $D/log start >/dev/null
P='psql -q -h $D -v ON_ERROR_STOP=1 -d postgres'
\$P -f $D/stubs.sql && \$P -f $D/schema.sql -f $D/etapa5.sql -f $D/etapa5.sql && \$P -t -f $D/preguntas.sql -f $D/preguntas.sql && \$P -v cuentas=$D/cuentas.sql -f $D/permisos.sql | tail -11
$B/pg_ctl -D $D/db -m fast stop >/dev/null"
rm -rf "$D"
