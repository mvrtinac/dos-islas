-- Dos islas · esquema completo. Pegar en Supabase > SQL Editor y ejecutar UNA vez.
-- Resultado esperado: "Success. No rows returned".
begin;

create extension if not exists pgcrypto with schema extensions;

-- PERSONAS: las dos filas se agregan a mano
create table public.miembros (
  id uuid primary key references auth.users(id),
  nombre text not null,
  isla text not null unique check (isla in ('izquierda','derecha')),
  apodos text[] not null default '{}',
  created_at timestamptz not null default now()
);

create function public.es_miembro() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.miembros where id = auth.uid());
$$;

create function public.hoy() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Santiago')::date;
$$;

create table public.ajustes (
  id int primary key default 1 check (id = 1),
  km int not null default 441 check (km >= 0),
  fecha_encuentro date,               -- pendiente
  updated_at timestamptz not null default now()
);
insert into public.ajustes (id) values (1);

create table public.albumes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 1 and 60),
  autor uuid not null default auth.uid() references public.miembros(id),
  created_at timestamptz not null default now()
);

create table public.fotos (
  id uuid primary key default gen_random_uuid(),
  autor uuid not null default auth.uid() references public.miembros(id),
  album_id uuid references public.albumes(id) on delete set null,
  ruta text not null unique,
  ruta_mini text not null unique,
  descripcion text check (char_length(descripcion) <= 200),
  al_widget boolean not null default true,
  bytes int not null default 0,
  created_at timestamptz not null default now()
);

create table public.botellas (
  id uuid primary key default gen_random_uuid(),
  autor uuid not null default auth.uid() references public.miembros(id),
  texto text check (char_length(texto) <= 1000),
  dibujo_ruta text,
  abierta_en timestamptz,
  created_at timestamptz not null default now(),
  check (texto is not null or dibujo_ruta is not null)
);

create table public.preguntas (
  id int generated always as identity primary key,
  texto text not null unique
);

create table public.preguntas_dia (
  fecha date primary key,
  pregunta_id int not null references public.preguntas(id)
);

create table public.respuestas (
  fecha date not null references public.preguntas_dia(fecha),
  autor uuid not null default auth.uid() references public.miembros(id),
  texto text not null check (char_length(texto) between 1 and 1000),
  created_at timestamptz not null default now(),
  primary key (fecha, autor)
);

create table public.cuidados (
  id uuid primary key default gen_random_uuid(),
  autor uuid not null default auth.uid() references public.miembros(id),
  tipo text not null check (tipo in ('comida','juego')),
  created_at timestamptz not null default now()
);

create table public.tesoros (
  id uuid primary key default gen_random_uuid(),
  autor uuid not null default auth.uid() references public.miembros(id),
  premio text not null,
  created_at timestamptz not null default now()
);

create table public.suscripciones_push (
  endpoint text primary key,
  miembro uuid not null default auth.uid() references public.miembros(id),
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- Solo se guarda la huella de la llave, nunca la llave
create table public.llaves_widget (
  miembro uuid primary key references public.miembros(id),
  huella text not null unique,
  created_at timestamptz not null default now()
);

create table public.heartbeat (id int primary key);
insert into public.heartbeat values (1);

create index on public.fotos (created_at desc);
create index on public.fotos (album_id);
create index on public.botellas (created_at desc);
create index on public.cuidados (tipo, created_at desc);

-- FUNCIONES
create function public.ambos_contestaron(f date) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.es_miembro()
    and (select count(*) from public.respuestas where fecha = f) >= 2;
$$;

create function public.pregunta_de_hoy()
returns table (fecha date, texto text, respuestas_listas int)
language plpgsql security definer set search_path = '' as $$
declare h date := public.hoy();
begin
  if not public.es_miembro() then raise exception 'Sin acceso'; end if;
  insert into public.preguntas_dia (fecha, pregunta_id)
  select h, p.id from public.preguntas p
  left join public.preguntas_dia d on d.pregunta_id = p.id
  group by p.id
  order by max(d.fecha) nulls first, random() limit 1
  on conflict do nothing;
  return query
    select d.fecha, p.texto,
      (select count(*)::int from public.respuestas r where r.fecha = d.fecha)
    from public.preguntas_dia d
    join public.preguntas p on p.id = d.pregunta_id
    where d.fecha = h;
end $$;

create function public.crear_llave_widget() returns text
language plpgsql security definer set search_path = '' as $$
declare k text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  if not public.es_miembro() then raise exception 'Sin acceso'; end if;
  insert into public.llaves_widget (miembro, huella)
  values (auth.uid(), encode(extensions.digest(k, 'sha256'), 'hex'))
  on conflict (miembro) do update
    set huella = excluded.huella, created_at = now();
  return k;
end $$;

create function public.anular_llave_widget() returns void
language sql security definer set search_path = '' as $$
  delete from public.llaves_widget where miembro = auth.uid();
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;

-- RLS EN TODAS LAS TABLAS
alter table public.miembros enable row level security;
alter table public.ajustes enable row level security;
alter table public.albumes enable row level security;
alter table public.fotos enable row level security;
alter table public.botellas enable row level security;
alter table public.preguntas enable row level security;
alter table public.preguntas_dia enable row level security;
alter table public.respuestas enable row level security;
alter table public.cuidados enable row level security;
alter table public.tesoros enable row level security;
alter table public.suscripciones_push enable row level security;
alter table public.llaves_widget enable row level security; -- sin políticas
alter table public.heartbeat enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on public.heartbeat to anon;  -- única tabla abierta, sin datos
grant select on public.miembros, public.ajustes, public.albumes, public.fotos,
  public.botellas, public.preguntas, public.preguntas_dia, public.respuestas,
  public.cuidados, public.tesoros, public.suscripciones_push to authenticated;
grant insert on public.albumes, public.fotos, public.botellas,
  public.respuestas, public.cuidados, public.tesoros,
  public.suscripciones_push to authenticated;
grant delete on public.albumes, public.fotos,
  public.suscripciones_push to authenticated;
grant update (apodos) on public.miembros to authenticated;
grant update (km, fecha_encuentro, updated_at) on public.ajustes to authenticated;
grant update (nombre) on public.albumes to authenticated;
grant update (album_id, descripcion) on public.fotos to authenticated;
grant update (abierta_en) on public.botellas to authenticated;

create policy ver on public.miembros for select to authenticated using (public.es_miembro());
create policy editar on public.miembros for update to authenticated
  using (public.es_miembro()) with check (public.es_miembro());
create policy ver on public.ajustes for select to authenticated using (public.es_miembro());
create policy editar on public.ajustes for update to authenticated
  using (public.es_miembro()) with check (public.es_miembro());
create policy todo on public.albumes for all to authenticated
  using (public.es_miembro())
  with check (public.es_miembro());

create policy ver on public.fotos for select to authenticated using (public.es_miembro());
create policy crear on public.fotos for insert to authenticated
  with check (public.es_miembro() and autor = auth.uid());
create policy editar on public.fotos for update to authenticated
  using (public.es_miembro()) with check (public.es_miembro());
create policy borrar on public.fotos for delete to authenticated
  using (public.es_miembro() and autor = auth.uid());

create policy ver on public.botellas for select to authenticated using (public.es_miembro());
create policy crear on public.botellas for insert to authenticated
  with check (public.es_miembro() and autor = auth.uid() and abierta_en is null);
create policy abrir on public.botellas for update to authenticated
  using (public.es_miembro() and autor <> auth.uid() and abierta_en is null)
  with check (public.es_miembro() and autor <> auth.uid());

create policy ver on public.preguntas for select to authenticated using (public.es_miembro());
create policy ver on public.preguntas_dia for select to authenticated using (public.es_miembro());
create policy ver on public.respuestas for select to authenticated
  using (public.es_miembro()
    and (autor = auth.uid() or public.ambos_contestaron(fecha)));
create policy crear on public.respuestas for insert to authenticated
  with check (public.es_miembro() and autor = auth.uid() and fecha = public.hoy());

create policy ver on public.cuidados for select to authenticated using (public.es_miembro());
create policy crear on public.cuidados for insert to authenticated
  with check (public.es_miembro() and autor = auth.uid());
create policy ver on public.tesoros for select to authenticated using (public.es_miembro());
create policy crear on public.tesoros for insert to authenticated
  with check (public.es_miembro() and autor = auth.uid());

create policy propias on public.suscripciones_push for all to authenticated
  using (public.es_miembro() and miembro = auth.uid())
  with check (public.es_miembro() and miembro = auth.uid());
create policy latido on public.heartbeat for select to anon using (true);

-- FOTOS Y DIBUJOS: carpeta privada, cada quien sube a la suya
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recuerdos', 'recuerdos', false, 3145728, array['image/jpeg','image/png']);

create policy recuerdos_ver on storage.objects for select to authenticated
  using (bucket_id = 'recuerdos' and public.es_miembro());
create policy recuerdos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'recuerdos' and public.es_miembro()
    and (storage.foldername(name))[1] = auth.uid()::text);
create policy recuerdos_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'recuerdos' and public.es_miembro()
    and (storage.foldername(name))[1] = auth.uid()::text);

-- La función del widget y la de avisos usan service_role en el servidor
grant select on all tables in schema public to service_role;
grant delete on public.suscripciones_push to service_role;

commit;
