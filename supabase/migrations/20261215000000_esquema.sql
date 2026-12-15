-- Motor de cotações — esquema do banco
--
-- Três grupos de tabelas:
--   1. Configuração (regionais, bases, serviços, adicionais, planos, tabelas de preço,
--      listas de veículos): todo usuário ativo lê, só administrador muda.
--   2. Operação (negociações, eventos): o vendedor vê as suas, o administrador vê todas.
--   3. Cotações: retrato imutável. Só o servidor grava (chave de serviço), ninguém altera.
--
-- Dinheiro é sempre inteiro, em centavos.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Usuários
-- ---------------------------------------------------------------------------

create table public.bases (
  id text primary key,
  nome text not null,
  publico text not null default 'interno' check (publico in ('interno', 'externo')),
  criado_em timestamptz not null default now()
);

create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null default '',
  email text not null default '',
  whatsapp text,
  perfil text not null default 'vendedor' check (perfil in ('admin', 'vendedor')),
  base_id text references public.bases (id) on delete set null,
  -- Nasce inativo: só quem o administrador cadastra consegue usar o sistema,
  -- mesmo que o cadastro público do Supabase esteja ligado.
  ativo boolean not null default false,
  criado_em timestamptz not null default now()
);

create or replace function public.criar_perfil_do_usuario()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfis (id, nome, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nome', ''),
    coalesce(new.email, '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.criar_perfil_do_usuario();

create or replace function public.usuario_ativo()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

create or replace function public.eh_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.perfis where id = auth.uid() and ativo and perfil = 'admin'
  );
$$;

-- ---------------------------------------------------------------------------
-- Configuração
-- ---------------------------------------------------------------------------

create table public.regionais (
  id text primary key,
  nome text not null,
  criado_em timestamptz not null default now()
);

-- A UF é a chave: cada estado pertence a uma regional só (R1).
create table public.regionais_ufs (
  uf text primary key check (uf ~ '^[A-Z]{2}$'),
  regional_id text not null references public.regionais (id) on delete cascade
);

create table public.bases_regionais (
  base_id text not null references public.bases (id) on delete cascade,
  regional_id text not null references public.regionais (id) on delete cascade,
  primary key (base_id, regional_id)
);

create table public.categorias (
  id text primary key,
  nome text not null,
  tipo_veiculo text not null check (tipo_veiculo in ('carro', 'moto', 'caminhao')),
  desempate integer not null default 1
);

create table public.servicos (
  id text primary key,
  nome text not null,
  tipo text not null default 'beneficio' check (tipo in ('beneficio', 'assistencia')),
  descricao text,
  criado_em timestamptz not null default now()
);

create table public.adicionais (
  id text primary key,
  nome text not null,
  preco_centavos integer not null default 0 check (preco_centavos >= 0),
  conflita_com text[] not null default '{}',
  criado_em timestamptz not null default now()
);

create table public.planos (
  id text primary key,
  nome text not null,
  descricao text,
  tipo_veiculo text not null default 'carro' check (tipo_veiculo in ('carro', 'moto', 'caminhao')),
  ordem integer not null default 100,
  criado_em timestamptz not null default now()
);

create table public.planos_regionais (
  plano_id text not null references public.planos (id) on delete cascade,
  regional_id text not null references public.regionais (id) on delete cascade,
  primary key (plano_id, regional_id)
);

create table public.planos_servicos (
  plano_id text not null references public.planos (id) on delete cascade,
  regional_id text not null references public.regionais (id) on delete cascade,
  servico_id text not null references public.servicos (id) on delete cascade,
  detalhe text,
  ordem integer not null default 0,
  primary key (plano_id, regional_id, servico_id)
);

create table public.planos_adicionais (
  plano_id text not null references public.planos (id) on delete cascade,
  regional_id text not null references public.regionais (id) on delete cascade,
  adicional_id text not null references public.adicionais (id) on delete cascade,
  preco_centavos integer not null default 0 check (preco_centavos >= 0),
  ordem integer not null default 0,
  primary key (plano_id, regional_id, adicional_id)
);

create table public.listas_de_veiculos (
  id text primary key,
  criado_em timestamptz not null default now()
);

-- Uma linha por marca em cada categoria da lista, como no dados.json.
create table public.veiculos_da_lista (
  id bigint generated always as identity primary key,
  lista_id text not null references public.listas_de_veiculos (id) on delete cascade,
  categoria_id text not null references public.categorias (id) on delete cascade,
  marca text not null,
  -- Marca normalizada (R7), pra buscar só a marca do veículo.
  marca_norm text not null,
  ano_minimo integer,
  familias text[] not null default '{}',
  versoes text[] not null default '{}'
);

create index veiculos_da_lista_busca on public.veiculos_da_lista (marca_norm, lista_id);

create table public.tabelas (
  id text primary key,
  regional_id text not null references public.regionais (id) on delete restrict,
  nome text not null,
  vigente_de date not null,
  vigente_ate date,
  adesao_padrao_centavos integer not null default 0 check (adesao_padrao_centavos >= 0),
  lista_de_veiculos text not null references public.listas_de_veiculos (id) on delete restrict,
  criado_em timestamptz not null default now(),
  check (vigente_ate is null or vigente_ate >= vigente_de)
);

create table public.faixas (
  id bigint generated always as identity primary key,
  tabela_id text not null references public.tabelas (id) on delete cascade,
  categoria_id text not null references public.categorias (id) on delete restrict,
  fipe_de_centavos bigint not null check (fipe_de_centavos >= 0),
  fipe_ate_centavos bigint not null,
  -- Vazio = vale a adesão padrão da tabela (R14).
  adesao_centavos integer check (adesao_centavos >= 0),
  participacao_tipo text not null check (participacao_tipo in ('fixa', 'percentual')),
  participacao_centavos integer check (participacao_centavos >= 0),
  participacao_bps integer check (participacao_bps >= 0),
  cobra_rastreador boolean not null default false,
  -- { "<plano>": centavos }. Plano sem preço na faixa não aparece (R12).
  mensalidades jsonb not null default '{}',
  check (fipe_ate_centavos >= fipe_de_centavos),
  check (
    (participacao_tipo = 'fixa' and participacao_centavos is not null)
    or (participacao_tipo = 'percentual' and participacao_bps is not null)
  )
);

create index faixas_tabela on public.faixas (tabela_id, categoria_id, fipe_de_centavos);

create table public.casos_de_conferencia (
  id text primary key,
  titulo text not null,
  regras text[] not null default '{}',
  entrada jsonb not null,
  esperado jsonb not null
);

-- ---------------------------------------------------------------------------
-- Operação
-- ---------------------------------------------------------------------------

create sequence public.negociacoes_numero_seq start 1;
create sequence public.cotacoes_numero_seq start 1;

create table public.negociacoes (
  id uuid primary key default gen_random_uuid(),
  numero bigint not null unique default nextval('public.negociacoes_numero_seq'),
  vendedor_id uuid not null default auth.uid() references public.perfis (id) on delete restrict,
  base_id text not null references public.bases (id) on delete restrict,
  etapa text not null default 'novo_lead'
    check (etapa in ('novo_lead', 'cotacao', 'em_negociacao', 'venda', 'perdida')),
  motivo_perda text,
  cliente_nome text not null check (length(trim(cliente_nome)) > 0),
  cliente_celular text not null,
  cliente_email text,
  veiculo_placa text,
  veiculo_tipo text not null check (veiculo_tipo in ('carro', 'moto', 'caminhao')),
  veiculo_marca text not null,
  veiculo_modelo text not null,
  veiculo_ano integer,
  veiculo_valor_fipe_centavos bigint not null check (veiculo_valor_fipe_centavos >= 0),
  veiculo_uf text,
  veiculo_fipe_codigo text,
  veiculo_fipe_referencia text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index negociacoes_vendedor on public.negociacoes (vendedor_id, etapa);

create table public.cotacoes (
  id uuid primary key default gen_random_uuid(),
  numero bigint not null unique default nextval('public.cotacoes_numero_seq'),
  negociacao_id uuid not null references public.negociacoes (id) on delete restrict,
  -- Token do link público da proposta: 32 caracteres aleatórios, impossível de adivinhar.
  token text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  status text not null check (status in ('ok', 'fora_da_tabela')),
  criado_por uuid not null references public.perfis (id) on delete restrict,
  criado_em timestamptz not null default now(),
  data date not null,
  valida_ate date,
  regional text not null,
  tabela text not null,
  categoria text,
  faixa_de_centavos bigint,
  faixa_ate_centavos bigint,
  valor_fipe_centavos bigint not null,
  motivo text,
  plano_escolhido text,
  mensalidade_final_centavos integer,
  adesao_original_centavos integer,
  adesao_final_centavos integer,
  participacao_centavos integer,
  cupom_pct integer,
  -- O retrato completo (R26): entrada, resultado do motor, cliente, veículo e vendedor.
  retrato jsonb not null
);

create index cotacoes_negociacao on public.cotacoes (negociacao_id, criado_em desc);

-- R26: a cotação gerada nunca muda. Vale pra qualquer papel, inclusive a chave de serviço.
create or replace function public.cotacao_e_imutavel()
returns trigger
language plpgsql
as $$
begin
  raise exception 'A cotação gerada não pode ser alterada nem apagada. Gere uma nova.'
    using errcode = 'P0001';
end;
$$;

create trigger cotacoes_imutaveis
  before update or delete on public.cotacoes
  for each row execute function public.cotacao_e_imutavel();

create table public.negociacao_eventos (
  id bigint generated always as identity primary key,
  negociacao_id uuid not null references public.negociacoes (id) on delete cascade,
  tipo text not null
    check (tipo in ('criada', 'cotacao_gerada', 'proposta_enviada', 'etapa_alterada', 'dados_editados')),
  descricao text not null default '',
  cotacao_id uuid references public.cotacoes (id) on delete restrict,
  criado_por uuid default auth.uid() references public.perfis (id) on delete set null,
  criado_em timestamptz not null default now()
);

create index negociacao_eventos_negociacao on public.negociacao_eventos (negociacao_id, criado_em desc);

create table public.proposta_visualizacoes (
  id bigint generated always as identity primary key,
  cotacao_id uuid not null references public.cotacoes (id) on delete restrict,
  visto_em timestamptz not null default now()
);

create index proposta_visualizacoes_cotacao on public.proposta_visualizacoes (cotacao_id);

create or replace function public.tocar_atualizado_em()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

create trigger negociacoes_atualizado_em
  before update on public.negociacoes
  for each row execute function public.tocar_atualizado_em();

-- O vendedor não troca o dono nem a base da negociação; o administrador pode.
create or replace function public.proteger_dono_da_negociacao()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (new.vendedor_id is distinct from old.vendedor_id or new.base_id is distinct from old.base_id)
     and auth.uid() is not null and not public.eh_admin() then
    raise exception 'Só o administrador troca o vendedor ou a base da negociação.';
  end if;
  return new;
end;
$$;

create trigger negociacoes_dono
  before update on public.negociacoes
  for each row execute function public.proteger_dono_da_negociacao();

-- ---------------------------------------------------------------------------
-- Proposta pública: o cliente abre pelo link, sem login.
-- Devolve só o retrato da cotação do token e registra a visualização.
-- ---------------------------------------------------------------------------

create or replace function public.proposta_publica(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c public.cotacoes;
begin
  if p_token is null or length(p_token) < 16 then
    return null;
  end if;

  select * into c from public.cotacoes where token = p_token and status = 'ok';
  if not found then
    return null;
  end if;

  -- Só conta quando quem abre não está logado (o cliente, e não o vendedor conferindo).
  if auth.uid() is null then
    insert into public.proposta_visualizacoes (cotacao_id) values (c.id);
  end if;

  return jsonb_build_object(
    'numero', c.numero,
    'criado_em', c.criado_em,
    'data', c.data,
    'valida_ate', c.valida_ate,
    'retrato', c.retrato
  );
end;
$$;

revoke all on function public.proposta_publica(text) from public;
grant execute on function public.proposta_publica(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Segurança por linha (RLS)
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  -- Configuração: usuário ativo lê, administrador muda.
  foreach t in array array[
    'regionais', 'regionais_ufs', 'bases', 'bases_regionais', 'categorias', 'servicos',
    'adicionais', 'planos', 'planos_regionais', 'planos_servicos', 'planos_adicionais',
    'listas_de_veiculos', 'veiculos_da_lista', 'tabelas', 'faixas', 'casos_de_conferencia'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "usuario ativo le" on public.%I for select to authenticated using (public.usuario_ativo())', t);
    execute format(
      'create policy "admin insere" on public.%I for insert to authenticated with check (public.eh_admin())', t);
    execute format(
      'create policy "admin altera" on public.%I for update to authenticated using (public.eh_admin()) with check (public.eh_admin())', t);
    execute format(
      'create policy "admin apaga" on public.%I for delete to authenticated using (public.eh_admin())', t);
  end loop;
end;
$$;

alter table public.perfis enable row level security;
alter table public.negociacoes enable row level security;
alter table public.cotacoes enable row level security;
alter table public.negociacao_eventos enable row level security;
alter table public.proposta_visualizacoes enable row level security;

-- Perfis: cada um vê o seu; o administrador vê e altera todos.
-- Criar usuário passa pelo servidor (chave de serviço), nunca pelo navegador.
create policy "ve o proprio perfil ou admin" on public.perfis
  for select to authenticated
  using (id = auth.uid() or public.eh_admin());

create policy "admin altera perfis" on public.perfis
  for update to authenticated
  using (public.eh_admin()) with check (public.eh_admin());

-- Negociações: o vendedor trabalha nas suas; o administrador em todas.
create policy "ve as suas negociacoes" on public.negociacoes
  for select to authenticated
  using (public.usuario_ativo() and (vendedor_id = auth.uid() or public.eh_admin()));

create policy "cria as suas negociacoes" on public.negociacoes
  for insert to authenticated
  with check (public.usuario_ativo() and (vendedor_id = auth.uid() or public.eh_admin()));

create policy "altera as suas negociacoes" on public.negociacoes
  for update to authenticated
  using (public.usuario_ativo() and (vendedor_id = auth.uid() or public.eh_admin()))
  with check (public.usuario_ativo() and (vendedor_id = auth.uid() or public.eh_admin()));

-- Cotações: leitura por quem enxerga a negociação. Não há política de escrita:
-- só o servidor grava, com o preço calculado por ele.
create policy "ve as cotacoes das suas negociacoes" on public.cotacoes
  for select to authenticated
  using (
    exists (select 1 from public.negociacoes n where n.id = cotacoes.negociacao_id)
  );

create policy "ve os eventos das suas negociacoes" on public.negociacao_eventos
  for select to authenticated
  using (
    exists (select 1 from public.negociacoes n where n.id = negociacao_eventos.negociacao_id)
  );

create policy "registra eventos nas suas negociacoes" on public.negociacao_eventos
  for insert to authenticated
  with check (
    criado_por = auth.uid()
    and exists (select 1 from public.negociacoes n where n.id = negociacao_eventos.negociacao_id)
  );

create policy "ve as visualizacoes das suas propostas" on public.proposta_visualizacoes
  for select to authenticated
  using (
    exists (select 1 from public.cotacoes c where c.id = proposta_visualizacoes.cotacao_id)
  );

-- O papel anônimo não lê tabela nenhuma: só chama proposta_publica().
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
