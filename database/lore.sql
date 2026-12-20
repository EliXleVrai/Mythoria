-- Mythoria : table et stockage pour la rubrique Lore
-- À exécuter une seule fois dans Supabase > SQL Editor.

create table if not exists public.lore_pages (
  id integer primary key check (id = 1),
  title text not null default 'Lore de Mythoria',
  blocks jsonb not null default '[]'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

insert into public.lore_pages (id, title, blocks)
values (1, 'Lore de Mythoria', '[]'::jsonb)
on conflict (id) do nothing;

alter table public.lore_pages enable row level security;

-- Active les mises à jour en direct de la page Lore si la publication existe.
do $
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'lore_pages'
     ) then
    alter publication supabase_realtime add table public.lore_pages;
  end if;
end $;

drop policy if exists "Authenticated users can read lore" on public.lore_pages;
create policy "Authenticated users can read lore"
on public.lore_pages for select
to authenticated
using (true);

drop policy if exists "Admins can insert lore" on public.lore_pages;
create policy "Admins can insert lore"
on public.lore_pages for insert
to authenticated
with check (
  exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);

drop policy if exists "Admins can update lore" on public.lore_pages;
create policy "Admins can update lore"
on public.lore_pages for update
to authenticated
using (
  exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role = 'admin')
)
with check (
  exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lore-images', 'lore-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "Lore images are publicly readable" on storage.objects;
create policy "Lore images are publicly readable"
on storage.objects for select
to public
using (bucket_id = 'lore-images');

drop policy if exists "Admins can upload lore images" on storage.objects;
create policy "Admins can upload lore images"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'lore-images'
  and exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);

drop policy if exists "Admins can update lore images" on storage.objects;
create policy "Admins can update lore images"
on storage.objects for update
to authenticated
using (
  bucket_id = 'lore-images'
  and exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role = 'admin')
)
with check (
  bucket_id = 'lore-images'
  and exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);

drop policy if exists "Admins can delete lore images" on storage.objects;
create policy "Admins can delete lore images"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'lore-images'
  and exists (select 1 from public.profiles where profiles.id = auth.uid() and profiles.role = 'admin')
);
