-- Gravações em bloco da Configuração.
--
-- Trocar a composição de um plano ou as faixas de uma tabela mexe em várias
-- linhas. Feito por função, tudo entra numa transação só: ou grava inteiro, ou
-- não grava nada. As funções rodam com a permissão de quem chama (security
-- invoker), então a RLS continua valendo: só administrador consegue.

create or replace function public.salvar_plano(
  p_id text,
  p_nome text,
  p_descricao text,
  p_tipo_veiculo text,
  p_ordem integer,
  p_regionais text[],
  -- { "<regional>": { "servicos": [{servico, detalhe}], "adicionais": [{adicional, preco_centavos}] } }
  p_composicao jsonb
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_regional text;
  v_comp jsonb;
begin
  if not public.eh_admin() then
    raise exception 'Só o administrador altera planos.';
  end if;

  update public.planos
     set nome = p_nome, descricao = p_descricao, tipo_veiculo = p_tipo_veiculo, ordem = p_ordem
   where id = p_id;
  if not found then
    raise exception 'Plano não encontrado.';
  end if;

  delete from public.planos_regionais where plano_id = p_id;
  insert into public.planos_regionais (plano_id, regional_id)
  select p_id, r from unnest(p_regionais) as r;

  delete from public.planos_servicos where plano_id = p_id;
  delete from public.planos_adicionais where plano_id = p_id;

  for v_regional, v_comp in select key, value from jsonb_each(coalesce(p_composicao, '{}'::jsonb))
  loop
    insert into public.planos_servicos (plano_id, regional_id, servico_id, detalhe, ordem)
    select p_id, v_regional, s.item ->> 'servico', nullif(trim(s.item ->> 'detalhe'), ''), s.ordem - 1
      from jsonb_array_elements(coalesce(v_comp -> 'servicos', '[]'::jsonb)) with ordinality as s(item, ordem);

    insert into public.planos_adicionais (plano_id, regional_id, adicional_id, preco_centavos, ordem)
    select p_id, v_regional, a.item ->> 'adicional', (a.item ->> 'preco_centavos')::integer, a.ordem - 1
      from jsonb_array_elements(coalesce(v_comp -> 'adicionais', '[]'::jsonb)) with ordinality as a(item, ordem);
  end loop;
end;
$$;

create or replace function public.salvar_faixas(p_tabela text, p_faixas jsonb)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if not public.eh_admin() then
    raise exception 'Só o administrador altera tabelas de preços.';
  end if;
  if not exists (select 1 from public.tabelas where id = p_tabela) then
    raise exception 'Tabela não encontrada.';
  end if;

  delete from public.faixas where tabela_id = p_tabela;

  insert into public.faixas (
    tabela_id, categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos,
    participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador, mensalidades
  )
  select
    p_tabela,
    f ->> 'categoria',
    (f ->> 'fipe_de_centavos')::bigint,
    (f ->> 'fipe_ate_centavos')::bigint,
    (f ->> 'adesao_centavos')::integer,
    f ->> 'participacao_tipo',
    (f ->> 'participacao_centavos')::integer,
    (f ->> 'participacao_bps')::integer,
    coalesce((f ->> 'cobra_rastreador')::boolean, false),
    coalesce(f -> 'mensalidades', '{}'::jsonb)
  from jsonb_array_elements(coalesce(p_faixas, '[]'::jsonb)) as f;
end;
$$;

-- Duplica uma tabela com nova vigência: é como a operação troca de preço.
create or replace function public.duplicar_tabela(
  p_origem text,
  p_id text,
  p_nome text,
  p_vigente_de date,
  p_encerrar_origem boolean
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  o public.tabelas;
begin
  if not public.eh_admin() then
    raise exception 'Só o administrador altera tabelas de preços.';
  end if;
  select * into o from public.tabelas where id = p_origem;
  if not found then
    raise exception 'Tabela de origem não encontrada.';
  end if;

  insert into public.tabelas (id, regional_id, nome, vigente_de, vigente_ate, adesao_padrao_centavos, lista_de_veiculos)
  values (p_id, o.regional_id, p_nome, p_vigente_de, null, o.adesao_padrao_centavos, o.lista_de_veiculos);

  insert into public.faixas (
    tabela_id, categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos,
    participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador, mensalidades
  )
  select p_id, categoria_id, fipe_de_centavos, fipe_ate_centavos, adesao_centavos,
         participacao_tipo, participacao_centavos, participacao_bps, cobra_rastreador, mensalidades
    from public.faixas where tabela_id = p_origem;

  if p_encerrar_origem and (o.vigente_ate is null or o.vigente_ate >= p_vigente_de) then
    update public.tabelas set vigente_ate = p_vigente_de - 1 where id = p_origem;
  end if;
end;
$$;

revoke all on function public.salvar_plano(text, text, text, text, integer, text[], jsonb) from public, anon;
revoke all on function public.salvar_faixas(text, jsonb) from public, anon;
revoke all on function public.duplicar_tabela(text, text, text, date, boolean) from public, anon;
grant execute on function public.salvar_plano(text, text, text, text, integer, text[], jsonb) to authenticated;
grant execute on function public.salvar_faixas(text, jsonb) to authenticated;
grant execute on function public.duplicar_tabela(text, text, text, date, boolean) to authenticated;
