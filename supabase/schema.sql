-- Trap-Shit : base de données Supabase
-- À coller une seule fois dans Supabase : menu de gauche « SQL Editor » → « New query » → coller → « Run ».
-- Peut être relancé sans risque (ne supprime rien).

-- Une ligne par partie. Les choix sont rangés en JSON, comme dans le navigateur :
-- choix = { "j1": { "idA|idB": ["idGagnant", horodatage], ... }, "j2": { ... } }
create table if not exists public.parties (
  id        text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  owner     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  artiste   text not null check (char_length(artiste) <= 40),
  joueurs   jsonb not null,
  cfg       jsonb,
  choix     jsonb not null default '{}'::jsonb check (octet_length(choix::text) < 2000000),
  resume    jsonb not null default '{}'::jsonb,
  creee     bigint not null,
  maj       bigint not null,               -- dernier choix (affiché)
  rev       bigint not null default 0,     -- dernière modification (sert à savoir quelle copie est la plus récente)
  modifie_le timestamptz not null default now()
);
create index if not exists parties_owner_maj_idx on public.parties (owner, maj desc);

-- Règles d'accès (RLS) : chacun ne voit et ne modifie que ses propres parties.
-- (Les salons partagés du mode « en ligne » ajouteront leurs propres règles plus tard.)
alter table public.parties enable row level security;

drop policy if exists "lire ses parties" on public.parties;
drop policy if exists "créer ses parties" on public.parties;
drop policy if exists "modifier ses parties" on public.parties;
drop policy if exists "supprimer ses parties" on public.parties;

create policy "lire ses parties" on public.parties
  for select to authenticated using ((select auth.uid()) = owner);
create policy "créer ses parties" on public.parties
  for insert to authenticated with check ((select auth.uid()) = owner);
create policy "modifier ses parties" on public.parties
  for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
create policy "supprimer ses parties" on public.parties
  for delete to authenticated using ((select auth.uid()) = owner);

-- Seuls les utilisateurs connectés passent par l'API ; les visiteurs anonymes n'ont aucun accès.
revoke all on public.parties from anon;
grant select, insert, update, delete on public.parties to authenticated;

-- ---- Protections (ajoutées le 2026-12-06) ----
-- Taille et forme des données : un compte ne peut pas remplir la base gratuite (500 Mo).
-- « not valid » : les lignes déjà là ne sont pas revérifiées, seules les nouvelles écritures le sont.
alter table public.parties
  drop constraint if exists parties_artiste_fmt,
  drop constraint if exists parties_joueurs_fmt,
  drop constraint if exists parties_cfg_fmt,
  drop constraint if exists parties_resume_fmt,
  drop constraint if exists parties_choix_fmt,
  drop constraint if exists parties_dates;
alter table public.parties
  add constraint parties_artiste_fmt check (artiste ~ '^[a-z0-9-]{1,40}$') not valid,
  add constraint parties_joueurs_fmt check (jsonb_typeof(joueurs) = 'array' and jsonb_array_length(joueurs) between 1 and 6 and octet_length(joueurs::text) <= 2000) not valid,
  add constraint parties_cfg_fmt check (cfg is null or (jsonb_typeof(cfg) = 'object' and octet_length(cfg::text) <= 20000)) not valid,
  add constraint parties_resume_fmt check (jsonb_typeof(resume) = 'object' and octet_length(resume::text) <= 200) not valid,
  add constraint parties_choix_fmt check (jsonb_typeof(choix) = 'object' and octet_length(choix::text) <= 1000000) not valid,
  add constraint parties_dates check (creee between 0 and 4102444800000 and maj between 0 and 4102444800000 and rev between 0 and 4102444800000) not valid;

-- 50 parties au plus par compte.
-- Un envoi du site est un « upsert » (INSERT … ON CONFLICT) : ce déclencheur passe aussi pour les mises à jour,
-- donc il laisse passer une partie qui existe déjà.
create or replace function public.parties_quota() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.owner::text, 0));
  if not exists (select 1 from public.parties where id = new.id and owner = new.owner)
     and (select count(*) from public.parties where owner = new.owner) >= 50 then
    raise exception 'quota: 50 parties max' using errcode = '23514';
  end if;
  return new;
end $$;
drop trigger if exists parties_quota on public.parties;
create trigger parties_quota before insert on public.parties for each row execute function public.parties_quota();
