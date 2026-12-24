-- Dos islas · etapa 5, avisos. Pegar en el SQL Editor y ejecutar. Se puede repetir.
-- Guarda el par de llaves de los avisos, que la función "avisar" crea sola la primera vez.
-- Nadie lo puede leer desde la app: solo el servidor.
create table if not exists public.vapid (
  id int primary key default 1 check (id = 1),
  publica text not null,
  privada jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.vapid enable row level security; -- sin políticas a propósito
revoke all on public.vapid from anon, authenticated;
grant select, insert on public.vapid to service_role;

select 'listo' as avisos;
