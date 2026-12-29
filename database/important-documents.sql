-- Mythoria : documents importants rattachés à chaque campagne.
-- À exécuter une seule fois dans Supabase > SQL Editor.

create table if not exists public.important_documents (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

create index if not exists important_documents_campaign_updated_idx
  on public.important_documents(campaign_id, updated_at desc);

alter table public.important_documents enable row level security;

grant select, insert, update, delete on public.important_documents to authenticated;

drop policy if exists "Authenticated users can read important documents"
  on public.important_documents;
create policy "Authenticated users can read important documents"
  on public.important_documents
  for select
  to authenticated
  using (true);

drop policy if exists "Admins can insert important documents"
  on public.important_documents;
create policy "Admins can insert important documents"
  on public.important_documents
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.role = 'admin'
    )
  );

drop policy if exists "Admins can update important documents"
  on public.important_documents;
create policy "Admins can update important documents"
  on public.important_documents
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.role = 'admin'
    )
  )
  with check (
    exists (
      select 1
      from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.role = 'admin'
    )
  );

drop policy if exists "Admins can delete important documents"
  on public.important_documents;
create policy "Admins can delete important documents"
  on public.important_documents
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.profiles
      where profiles.id = (select auth.uid())
        and profiles.role = 'admin'
    )
  );

-- Synchronise les documents entre les navigateurs via Supabase Realtime.
alter publication supabase_realtime drop table if exists public.important_documents;
alter publication supabase_realtime add table public.important_documents;
