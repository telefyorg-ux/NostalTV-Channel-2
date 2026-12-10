-- NostalTV — Schema completo para Supabase (PostgreSQL + Auth + Storage + RLS)
-- Execute este script no SQL Editor do seu projeto Supabase.

create extension if not exists "pgcrypto";

-- 1. Perfis e Controle de Acesso (RBAC)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'moderator', 'admin')),
  preferred_quality text not null default 'auto' check (preferred_quality in ('auto', '1080p', '720p', '480p')),
  notifications_enabled boolean not null default true,
  bio text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Perfis públicos visíveis para usuários autenticados"
  on public.profiles for select
  using (auth.uid() = id or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  ));

create policy "Usuário atualiza apenas seu próprio perfil"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Trigger para criar perfil automaticamente no cadastro
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. Canais e Transmissões HLS
create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  channel_number integer not null unique,
  name text not null,
  slug text not null unique,
  category text not null default 'Cultura',
  description text not null default '',
  stream_url text,
  poster_url text,
  is_live boolean not null default false,
  is_featured boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.channels enable row level security;

create policy "Leitura pública de canais"
  on public.channels for select
  using (true);

-- 3. Programação (EPG) dos Canais
create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels(id) on delete cascade,
  title text not null,
  description text not null default '',
  category text not null default 'Transmissão',
  start_time timestamptz not null,
  end_time timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.schedules enable row level security;

create policy "Leitura pública da grade de programação"
  on public.schedules for select
  using (true);

-- 4. Notícias e Integrações de Feed
create table if not exists public.news_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  summary text not null default '',
  content text not null default '',
  category text not null default 'Editorial',
  source_provider text not null default 'editorial',
  external_url text,
  image_url text,
  is_published boolean not null default true,
  published_at timestamptz not null default now(),
  author_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.news_items enable row level security;

create policy "Leitura pública de notícias publicadas"
  on public.news_items for select
  using (is_published = true);

-- 5. Alertas, Comunicados e Mensagens Personalizadas
create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  severity text not null default 'info' check (severity in ('info', 'warning', 'urgent')),
  alert_type text not null default 'system' check (alert_type in ('system', 'broadcast', 'community', 'custom_message')),
  target_scope text not null default 'all' check (target_scope in ('all', 'subscribers', 'channel')),
  channel_id uuid references public.channels(id) on delete set null,
  is_active boolean not null default true,
  expires_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.alerts enable row level security;

create policy "Leitura pública de alertas ativos"
  on public.alerts for select
  using (is_active = true);

-- 6. RetroMemorial — Acervo Histórico Colaborativo
create table if not exists public.retromemorial_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  category text not null check (category in ('musica', 'livro', 'arquivo', 'video', 'documento', 'software')),
  era_year integer,
  origin text not null default '',
  description text not null default '',
  license text not null default 'Domínio Público / Preservação',
  storage_path text,
  file_url text,
  file_size_bytes bigint,
  mime_type text,
  checksum_sha256 text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  moderation_notes text not null default '',
  author_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.retromemorial_items enable row level security;

create policy "Leitura pública de itens aprovados do RetroMemorial"
  on public.retromemorial_items for select
  using (status = 'approved' or auth.uid() = author_id);

create policy "Usuários autenticados enviam itens para moderação"
  on public.retromemorial_items for insert
  with check (auth.uid() = author_id and status = 'pending');

-- 7. Contribuições estilo GitHub para itens do RetroMemorial
create table if not exists public.retromemorial_contributions (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.retromemorial_items(id) on delete cascade,
  contributor_id uuid references public.profiles(id) on delete set null,
  commit_hash text not null,
  change_type text not null check (change_type in ('create', 'metadata_edit', 'restoration', 'transcription')),
  summary text not null,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending', 'merged', 'rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.retromemorial_contributions enable row level security;

create policy "Leitura pública de contribuições integradas"
  on public.retromemorial_contributions for select
  using (status = 'merged' or auth.uid() = contributor_id);

create policy "Usuários autenticados propõem contribuições"
  on public.retromemorial_contributions for insert
  with check (auth.uid() = contributor_id and status = 'pending');

-- 8. Registro de Provedores Futuros (APIs de Notícias e Notificações)
create table if not exists public.integration_providers (
  id uuid primary key default gen_random_uuid(),
  provider_key text not null unique,
  provider_type text not null check (provider_type in ('news_api', 'notifications_webhook', 'push_service')),
  display_name text not null,
  endpoint_url text not null default '',
  is_enabled boolean not null default false,
  config jsonb not null default '{}'::jsonb,
  last_sync_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.integration_providers enable row level security;

-- 9. Buckets do Supabase Storage
insert into storage.buckets (id, name, public)
values ('retromemorial-files', 'retromemorial-files', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('channel-assets', 'channel-assets', true)
on conflict (id) do nothing;

create policy "Leitura pública dos arquivos preservados"
  on storage.objects for select
  using (bucket_id in ('retromemorial-files', 'channel-assets'));

create policy "Upload autenticado para RetroMemorial"
  on storage.objects for insert
  with check (bucket_id = 'retromemorial-files' and auth.role() = 'authenticated');
