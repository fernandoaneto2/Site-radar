-- Radar de Prospecção — schema inicial
create extension if not exists pgcrypto;

-- ───────── Configurações do usuário ─────────
create table public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  sender_name text not null default '',
  sender_company text not null default '',
  whatsapp_template_name text not null default '',
  whatsapp_template_lang text not null default 'pt_BR',
  whatsapp_template_params int not null default 1 check (whatsapp_template_params between 1 and 2),
  whatsapp_body_template text not null default '',
  email_subject_template text not null default '',
  email_body_template text not null default '',
  optout_footer text not null default 'Se preferir não receber mais mensagens, é só responder "sair".',
  max_places_requests_per_day int not null default 200,
  max_search_queries_per_day int not null default 100,
  max_results_per_niche int not null default 20 check (max_results_per_niche between 1 and 60),
  revalidate_after_days int not null default 30,
  updated_at timestamptz not null default now()
);

-- ───────── Integrações (credenciais sempre criptografadas pela aplicação) ─────────
create table public.integrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('whatsapp','gmail')),
  status text not null default 'connected' check (status in ('connected','error','disconnected')),
  display text,                         -- e-mail conectado / número comercial
  encrypted_credentials text not null,  -- AES-256-GCM (ver src/lib/crypto.ts)
  meta jsonb not null default '{}'::jsonb,
  last_verified_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (user_id, provider)
);

-- ───────── Pesquisas ─────────
create table public.searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  params jsonb not null,
  status text not null default 'queued' check (status in ('queued','running','completed','failed','cancelled')),
  phase text,
  found int not null default 0,
  analyzed int not null default 0,
  opportunities int not null default 0,
  new_count int not null default 0,
  duplicates int not null default 0,
  places_requests int not null default 0,
  search_queries int not null default 0,
  error text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index on public.searches (user_id, created_at desc);

-- ───────── Estabelecimentos / Leads (um registro por empresa e usuário) ─────────
create table public.establishments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  place_id text not null,
  name text not null,
  niche text not null,
  address text,
  city text,
  state text,
  neighborhood text,
  country text,
  lat double precision,
  lng double precision,
  phone text,
  phone_e164 text,
  whatsapp_e164 text,
  email text,
  instagram text,
  facebook text,
  other_socials jsonb not null default '[]'::jsonb,
  maps_url text,
  rating numeric,
  rating_count int,
  maps_website text,                    -- website informado pelo Google Places (pode ser rede social)
  -- validação
  site_status text not null default 'unverified'
    check (site_status in ('confirmed_no_site','possibly_no_site','has_site','unverifiable','unverified')),
  confidence int not null default 0 check (confidence between 0 and 100),
  detected_site text,
  evidence jsonb not null default '[]'::jsonb,
  sources jsonb not null default '[]'::jsonb,
  verified_at timestamptz,
  -- gestão de leads
  in_leads boolean not null default false,
  lead_status text not null default 'novo'
    check (lead_status in ('novo','em_analise','contato_preparado','contatado','respondeu','em_negociacao','convertido','nao_interessado')),
  favorite boolean not null default false,
  excluded boolean not null default false,
  notes text not null default '',
  first_search_id uuid references public.searches(id) on delete set null,
  discovered_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- relevância: oportunidade (sem site) > possivelmente sem site > demais; confiança e canais de contato desempatam
  relevance_rank int generated always as (
    (case site_status when 'confirmed_no_site' then 300 when 'possibly_no_site' then 200 when 'unverifiable' then 50 else 0 end)
    + confidence
    + (case when whatsapp_e164 is not null then 20 else 0 end)
    + (case when email is not null then 10 else 0 end)
  ) stored,
  unique (user_id, place_id)
);
create index on public.establishments (user_id, discovered_at desc);
create index on public.establishments (user_id, site_status);
create index on public.establishments (user_id, in_leads, lead_status);
create index on public.establishments (user_id, phone_e164);

create table public.search_results (
  search_id uuid not null references public.searches(id) on delete cascade,
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  is_new boolean not null default true,
  primary key (search_id, establishment_id)
);

-- ───────── Interações / histórico de contatos ─────────
create table public.interactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  establishment_id uuid not null references public.establishments(id) on delete cascade,
  kind text not null check (kind in ('whatsapp','email','note','status_change','call_note')),
  direction text not null default 'out' check (direction in ('out','in','internal')),
  status text not null default 'recorded' check (status in ('recorded','sent','delivered','read','failed','received')),
  to_address text,
  subject text,
  body text,
  external_id text,
  error text,
  authorized_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.interactions (user_id, created_at desc);
create index on public.interactions (establishment_id, created_at desc);
create index on public.interactions (external_id);

-- ───────── Controle de custo das APIs ─────────
create table public.api_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  provider text not null check (provider in ('places','search')),
  count int not null default 0,
  primary key (user_id, day, provider)
);

-- ───────── LGPD: lista de supressão e log de atividades ─────────
create table public.opt_outs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('phone','email')),
  value text not null,
  reason text,
  created_at timestamptz not null default now(),
  unique (user_id, kind, value)
);

create table public.activity_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null,
  entity text,
  entity_id text,
  detail jsonb,
  created_at timestamptz not null default now()
);
create index on public.activity_log (user_id, created_at desc);

-- Incremento atômico de uso; retorna o novo total do dia (usado pelo limitador).
create or replace function public.bump_usage(p_user uuid, p_provider text, p_amount int default 1)
returns int language plpgsql security definer set search_path = public as $$
declare v int;
begin
  insert into public.api_usage(user_id, day, provider, count)
  values (p_user, current_date, p_provider, p_amount)
  on conflict (user_id, day, provider) do update set count = api_usage.count + p_amount
  returning count into v;
  return v;
end $$;
revoke all on function public.bump_usage(uuid, text, int) from public, anon, authenticated;

-- ───────── Row Level Security ─────────
alter table public.user_settings enable row level security;
alter table public.integrations enable row level security;
alter table public.searches enable row level security;
alter table public.establishments enable row level security;
alter table public.search_results enable row level security;
alter table public.interactions enable row level security;
alter table public.api_usage enable row level security;
alter table public.opt_outs enable row level security;
alter table public.activity_log enable row level security;

do $$
declare t text;
begin
  foreach t in array array['user_settings','integrations','searches','establishments','search_results','interactions','opt_outs'] loop
    execute format('create policy "own rows" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- uso e log: somente leitura para o dono (escritas feitas pelo servidor)
create policy "own usage read" on public.api_usage for select to authenticated using (user_id = auth.uid());
create policy "own log read" on public.activity_log for select to authenticated using (user_id = auth.uid());
