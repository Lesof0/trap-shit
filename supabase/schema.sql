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
