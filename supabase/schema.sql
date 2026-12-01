-- Outfit-Planner: Datenbank für Konto, Sicherung und Gruppen (Supabase)
-- Einmal komplett im SQL-Editor des Supabase-Projekts ausführen (Anleitung: supabase/ANLEITUNG.md).
-- Das Skript lässt sich gefahrlos erneut ausführen: Es legt nur an, was fehlt, und setzt die Regeln neu.
--
-- Grundsatz: Jede Tabelle hat Row Level Security. Niemand liest etwas, das ihn nichts angeht:
--   * die eigene Sicherung nur man selbst,
--   * Gruppen, Mitglieder, Beiträge, Bewertungen und Kommentare nur Mitglieder der Gruppe,
--   * beitreten nur mit dem Einladungscode (Funktion join_group), nicht durch Raten von Kennungen.

-- ---------------------------------------------------------------- Profile
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default 'Unbekannt' check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);

-- Neues Konto: Profil mit dem Namen aus der Registrierung anlegen
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(nullif(left(btrim(regexp_replace(new.raw_user_meta_data ->> 'name', '[[:cntrl:]<>]', '', 'g')), 40), ''), 'Unbekannt'))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- Gruppen
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  code text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  owner uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user on public.group_members (user_id);

-- Hilfsfunktionen für die Regeln (security definer: sonst würden sich die Regeln von group_members selbst aufrufen)
create or replace function public.is_member(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members m where m.group_id = gid and m.user_id = auth.uid());
$$;
create or replace function public.is_owner(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.groups g where g.id = gid and g.owner = auth.uid());
$$;
create or replace function public.shares_group(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.group_members a join public.group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = other);
$$;

-- Gruppe anlegen: Gruppe und eigene Mitgliedschaft in einem Schritt
create or replace function public.create_group(group_name text) returns public.groups
language plpgsql security definer set search_path = '' as $$
declare g public.groups;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if (select count(*) from public.groups where owner = auth.uid()) >= 20 then raise exception 'too_many_groups'; end if;
  insert into public.groups (name, owner) values (left(btrim(group_name), 60), auth.uid()) returning * into g;
  insert into public.group_members (group_id, user_id) values (g.id, auth.uid());
  return g;
end $$;

-- Beitreten mit Einladungscode
create or replace function public.join_group(invite text) returns public.groups
language plpgsql security definer set search_path = '' as $$
declare g public.groups;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into g from public.groups where code = upper(btrim(invite));
  if not found then raise exception 'bad_code'; end if;
  if (select count(*) from public.group_members where group_id = g.id) >= 50 then raise exception 'group_full'; end if;
  insert into public.group_members (group_id, user_id) values (g.id, auth.uid()) on conflict do nothing;
  return g;
end $$;

-- Neuer Einladungscode (alter Code gilt dann nicht mehr), nur für die Person, die die Gruppe angelegt hat
create or replace function public.new_code(gid uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if not public.is_owner(gid) then raise exception 'not_owner'; end if;
  c := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  update public.groups set code = c where id = gid;
  return c;
end $$;

-- ---------------------------------------------------------------- Beiträge, Bewertungen, Kommentare
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  author uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  note text not null default '' check (char_length(note) <= 500),
  image text not null check (char_length(image) <= 200),   -- Pfad im Speicher „posts“: <group_id>/<post_id>.jpg
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 30 and octet_length(items::text) <= 20000),
  created_at timestamptz not null default now()
);
create index if not exists posts_group on public.posts (group_id, created_at desc);

create table if not exists public.ratings (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  updated_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists comments_post on public.comments (post_id, created_at);

create or replace function public.group_of(pid uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select p.group_id from public.posts p where p.id = pid;
$$;

-- Beiträge mit Zusammenfassung (Name, Durchschnitt, eigene Bewertung, Zahl der Kommentare); läuft mit den Rechten der Person (security_invoker)
create or replace view public.post_feed with (security_invoker = on) as
  select p.id, p.group_id, p.author, coalesce(pr.name, 'Ehemaliges Mitglied') as author_name, p.title, p.note, p.image, p.items, p.created_at,
    coalesce((select round(avg(r.stars)::numeric, 1) from public.ratings r where r.post_id = p.id), 0) as avg_stars,
    (select count(*) from public.ratings r where r.post_id = p.id) as ratings,
    (select r.stars from public.ratings r where r.post_id = p.id and r.user_id = auth.uid()) as my_stars,
    (select count(*) from public.comments c where c.post_id = p.id) as comments
  from public.posts p left join public.profiles pr on pr.id = p.author;

-- Konto löschen: alles, was zur Person gehört, verschwindet mit (on delete cascade)
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------------------------------------------------------------- Regeln (Row Level Security)
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.posts enable row level security;
alter table public.ratings enable row level security;
alter table public.comments enable row level security;

drop policy if exists "profil lesen" on public.profiles;
create policy "profil lesen" on public.profiles for select to authenticated using (id = auth.uid() or public.shares_group(id));
drop policy if exists "profil ändern" on public.profiles;
create policy "profil ändern" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "gruppe lesen" on public.groups;
create policy "gruppe lesen" on public.groups for select to authenticated using (public.is_member(id));
drop policy if exists "gruppe umbenennen" on public.groups;
create policy "gruppe umbenennen" on public.groups for update to authenticated using (owner = auth.uid()) with check (owner = auth.uid());
drop policy if exists "gruppe löschen" on public.groups;
create policy "gruppe löschen" on public.groups for delete to authenticated using (owner = auth.uid());

drop policy if exists "mitglieder lesen" on public.group_members;
create policy "mitglieder lesen" on public.group_members for select to authenticated using (public.is_member(group_id));
drop policy if exists "austreten oder entfernen" on public.group_members;
create policy "austreten oder entfernen" on public.group_members for delete to authenticated
  using ((user_id = auth.uid() and not public.is_owner(group_id)) or (public.is_owner(group_id) and user_id <> auth.uid()));

drop policy if exists "beiträge lesen" on public.posts;
create policy "beiträge lesen" on public.posts for select to authenticated using (public.is_member(group_id));
drop policy if exists "beitrag schreiben" on public.posts;
create policy "beitrag schreiben" on public.posts for insert to authenticated
  with check (author = auth.uid() and public.is_member(group_id) and image like group_id::text || '/%');
drop policy if exists "beitrag löschen" on public.posts;
create policy "beitrag löschen" on public.posts for delete to authenticated using (author = auth.uid() or public.is_owner(group_id));

drop policy if exists "bewertungen lesen" on public.ratings;
create policy "bewertungen lesen" on public.ratings for select to authenticated using (public.is_member(public.group_of(post_id)));
drop policy if exists "bewerten" on public.ratings;
create policy "bewerten" on public.ratings for insert to authenticated with check (user_id = auth.uid() and public.is_member(public.group_of(post_id)));
drop policy if exists "bewertung ändern" on public.ratings;
create policy "bewertung ändern" on public.ratings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_member(public.group_of(post_id)));
drop policy if exists "bewertung löschen" on public.ratings;
create policy "bewertung löschen" on public.ratings for delete to authenticated using (user_id = auth.uid());

drop policy if exists "kommentare lesen" on public.comments;
create policy "kommentare lesen" on public.comments for select to authenticated using (public.is_member(public.group_of(post_id)));
drop policy if exists "kommentieren" on public.comments;
create policy "kommentieren" on public.comments for insert to authenticated with check (author = auth.uid() and public.is_member(public.group_of(post_id)));
drop policy if exists "kommentar löschen" on public.comments;
create policy "kommentar löschen" on public.comments for delete to authenticated
  using (author = auth.uid() or public.is_owner(public.group_of(post_id)));

-- Nur angemeldete Personen dürfen überhaupt etwas; Gäste (anon) bekommen keine Rechte
revoke all on public.profiles, public.groups, public.group_members, public.posts, public.ratings, public.comments, public.post_feed from anon;
revoke all on public.profiles, public.groups, public.group_members, public.posts, public.ratings, public.comments, public.post_feed from authenticated;   -- nur das Folgende, nicht die breiten Standardrechte
grant select, update (name) on public.profiles to authenticated;
grant select, update (name), delete on public.groups to authenticated;
grant select, delete on public.group_members to authenticated;
grant select, insert, delete on public.posts to authenticated;
grant select, insert, update, delete on public.ratings to authenticated;
grant select, insert, delete on public.comments to authenticated;
grant select on public.post_feed to authenticated;
revoke execute on function public.create_group(text), public.join_group(text), public.new_code(uuid), public.delete_account() from anon, public;
grant execute on function public.create_group(text), public.join_group(text), public.new_code(uuid), public.delete_account() to authenticated;
-- Die Spalte „code“ (Einladung) sehen Mitglieder; Fremde sehen die Gruppe gar nicht.

-- ---------------------------------------------------------------- Dateien (Storage)
-- backups: eine Datei je Konto unter <user_id>/data.json (der ganze Stand der App, nur für die Person selbst)
-- posts:   Outfit-Bilder unter <group_id>/<post_id>.jpg (nur für Mitglieder der Gruppe)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('backups', 'backups', false, 52428800, array['application/json']),
       ('posts', 'posts', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "sicherung lesen" on storage.objects;
create policy "sicherung lesen" on storage.objects for select to authenticated
  using (bucket_id = 'backups' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "sicherung schreiben" on storage.objects;
create policy "sicherung schreiben" on storage.objects for insert to authenticated
  with check (bucket_id = 'backups' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "sicherung ersetzen" on storage.objects;
create policy "sicherung ersetzen" on storage.objects for update to authenticated
  using (bucket_id = 'backups' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'backups' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "sicherung löschen" on storage.objects;
create policy "sicherung löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'backups' and (storage.foldername(name))[1] = auth.uid()::text);

-- Ordnername als Gruppenkennung; unbrauchbare Namen ergeben null statt eines Fehlers
create or replace function public.folder_group(path text) returns uuid
language plpgsql immutable set search_path = '' as $$
begin
  return (storage.foldername(path))[1]::uuid;
exception when others then return null;
end $$;

drop policy if exists "bilder lesen" on storage.objects;
create policy "bilder lesen" on storage.objects for select to authenticated
  using (bucket_id = 'posts' and public.is_member(public.folder_group(name)));
drop policy if exists "bild hochladen" on storage.objects;
create policy "bild hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'posts' and public.is_member(public.folder_group(name)));
drop policy if exists "bild löschen" on storage.objects;
create policy "bild löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'posts' and (owner_id = auth.uid()::text or public.is_owner(public.folder_group(name))));
