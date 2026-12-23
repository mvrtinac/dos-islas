-- Dos islas · da acceso a las dos cuentas. No hay que cambiar nada
-- y se puede ejecutar más de una vez.
-- Antes, en Authentication > Users > Add user, crea estas dos con "Auto Confirm User" marcado
-- y una clave larga distinta para cada una:
--   monito@dosislas.example   (isla izquierda)
--   monita@dosislas.example   (isla derecha)
-- Son correos inventados: .example no existe en internet.
insert into public.miembros (id, nombre, isla)
select u.id, d.nombre, d.isla
from (values
  ('monito@dosislas.example', 'Monito', 'izquierda'),
  ('monita@dosislas.example', 'Monita', 'derecha')
) as d(correo, nombre, isla)
join auth.users u on lower(u.email) = d.correo
on conflict (id) do nothing;

-- Deben aparecer exactamente 2 filas
select nombre, isla from public.miembros;
