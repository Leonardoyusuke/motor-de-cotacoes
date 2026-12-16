-- Revisão de segurança e de desempenho. Nada aqui muda o cálculo nem os dados.

-- ---------------------------------------------------------------------------
-- Tabelas de preços: uma regional não pode ter duas tabelas começando no mesmo
-- dia. A R4 escolhe a tabela pelo início da vigência; com empate, o preço
-- dependeria da ordem em que o banco devolve as linhas.
-- ---------------------------------------------------------------------------

alter table public.tabelas
  add constraint tabelas_regional_inicio_unico unique (regional_id, vigente_de);

-- ---------------------------------------------------------------------------
-- Cotações: o gatilho de linha não vê TRUNCATE. Este fecha a porta que sobrava.
-- ---------------------------------------------------------------------------

create trigger cotacoes_sem_truncate
  before truncate on public.cotacoes
  for each statement execute function public.cotacao_e_imutavel();

-- Quem usa o sistema nunca precisa esvaziar tabela, criar gatilho ou chave
-- estrangeira. O padrão do Supabase dá esses privilégios; aqui eles saem.
revoke truncate, references, trigger on all tables in schema public from authenticated;
alter default privileges in schema public revoke truncate, references, trigger on tables from authenticated;

-- ---------------------------------------------------------------------------
-- Proposta pública: devolve o retrato sem os dados de contato do cliente e sem
-- os identificadores do vendedor e da base. O retrato gravado guarda o celular
-- e o e-mail do cliente, o e-mail de login do vendedor e quem cotou; nada disso
-- precisa sair pra quem só tem o link.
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
    'retrato', (c.retrato
      #- '{cliente,celular}'
      #- '{cliente,email}'
      #- '{vendedor,id}'
      #- '{vendedor,email}'
      #- '{entrada,base}') - 'cotado_por' - 'base'
  );
end;
$$;

revoke all on function public.proposta_publica(text) from public;
grant execute on function public.proposta_publica(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Resumo da cotação pras listas (funil, início, histórico): o nome do plano
-- escolhido e a mensalidade dele, ou a menor mensalidade quando o cliente ainda
-- não escolheu. Sai do retrato gravado, então nunca diverge da cotação; as
-- listas deixam de baixar o retrato inteiro (uns 5 kB) pra mostrar uma linha.
-- O PostgREST expõe a função como um campo da tabela: select=...,resumo
-- ---------------------------------------------------------------------------

create function public.resumo(c public.cotacoes)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case
    when c.status <> 'ok' then null
    else jsonb_build_object(
      'plano', (
        select p ->> 'nome'
        from jsonb_array_elements(c.retrato -> 'resultado' -> 'planos') p
        where (p ->> 'selecionado')::boolean
        limit 1
      ),
      'centavos', coalesce(
        (
          select (p ->> 'mensalidade_final_centavos')::bigint
          from jsonb_array_elements(c.retrato -> 'resultado' -> 'planos') p
          where (p ->> 'selecionado')::boolean
          limit 1
        ),
        (
          select min((p ->> 'mensalidade_final_centavos')::bigint)
          from jsonb_array_elements(c.retrato -> 'resultado' -> 'planos') p
        )
      )
    )
  end
$$;

revoke all on function public.resumo(public.cotacoes) from public, anon;
grant execute on function public.resumo(public.cotacoes) to authenticated;

-- ---------------------------------------------------------------------------
-- Índices pras ordenações que as telas usam: funil e início ordenam as
-- negociações pela última mexida; o histórico ordena as cotações pela criação.
-- ---------------------------------------------------------------------------

create index negociacoes_atualizado on public.negociacoes (atualizado_em desc);
create index negociacoes_vendedor_atualizado on public.negociacoes (vendedor_id, atualizado_em desc);
create index cotacoes_criado on public.cotacoes (criado_em desc);

-- ---------------------------------------------------------------------------
-- Permissões por linha: as mesmas regras de antes, com as perguntas "quem está
-- logado", "está ativo" e "é administrador" embrulhadas em sub-select. Assim o
-- Postgres responde cada uma uma vez por consulta, e não uma vez por linha
-- lida (cada resposta é uma consulta à tabela de perfis).
-- ---------------------------------------------------------------------------

alter policy "admin altera" on public.adicionais
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.adicionais
  using ((select public.eh_admin()));
alter policy "admin insere" on public.adicionais
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.adicionais
  using ((select public.usuario_ativo()));
alter policy "admin altera" on public.bases
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.bases
  using ((select public.eh_admin()));
alter policy "admin insere" on public.bases
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.bases
  using ((select public.usuario_ativo()));
alter policy "admin altera" on public.bases_regionais
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.bases_regionais
  using ((select public.eh_admin()));
alter policy "admin insere" on public.bases_regionais
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.bases_regionais
  using ((select public.usuario_ativo()));
alter policy "admin altera" on public.casos_de_conferencia
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.casos_de_conferencia
  using ((select public.eh_admin()));
alter policy "admin insere" on public.casos_de_conferencia
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.casos_de_conferencia
  using ((select public.usuario_ativo()));
alter policy "admin altera" on public.categorias
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.categorias
  using ((select public.eh_admin()));
alter policy "admin insere" on public.categorias
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.categorias
  using ((select public.usuario_ativo()));
alter policy "admin altera" on public.faixas
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.faixas
  using ((select public.eh_admin()));
alter policy "admin insere" on public.faixas
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.faixas
  using ((select public.usuario_ativo()));
alter policy "admin altera" on public.listas_de_veiculos
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.listas_de_veiculos
  using ((select public.eh_admin()));
alter policy "admin insere" on public.listas_de_veiculos
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.listas_de_veiculos
  using ((select public.usuario_ativo()));
alter policy "registra eventos nas suas negociacoes" on public.negociacao_eventos
  with check (((criado_por = (select auth.uid())) AND (EXISTS ( SELECT 1 FROM public.negociacoes n WHERE (n.id = negociacao_eventos.negociacao_id)))));
alter policy "altera as suas negociacoes" on public.negociacoes
  using (((select public.usuario_ativo()) AND ((vendedor_id = (select auth.uid())) OR (select public.eh_admin()))))
  with check (((select public.usuario_ativo()) AND ((vendedor_id = (select auth.uid())) OR (select public.eh_admin()))));
alter policy "cria as suas negociacoes" on public.negociacoes
  with check (((select public.usuario_ativo()) AND ((select public.eh_admin()) OR ((vendedor_id = (select auth.uid())) AND (base_id = ( SELECT p.base_id FROM public.perfis p WHERE (p.id = (select auth.uid()))))))));
alter policy "ve as suas negociacoes" on public.negociacoes
  using (((select public.usuario_ativo()) AND ((vendedor_id = (select auth.uid())) OR (select public.eh_admin()))));
alter policy "admin altera perfis" on public.perfis
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "ve o proprio perfil ou admin" on public.perfis
  using (((id = (select auth.uid())) OR (select public.eh_admin())));
alter policy "admin altera" on public.planos
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.planos
  using ((select public.eh_admin()));
alter policy "admin insere" on public.planos
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.planos
  using ((select public.usuario_ativo()));
alter policy "admin altera" on public.planos_adicionais
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.planos_adicionais
  using ((select public.eh_admin()));
alter policy "admin insere" on public.planos_adicionais
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.planos_adicionais
  using ((select public.usuario_ativo()));
alter policy "admin altera" on public.planos_regionais
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.planos_regionais
  using ((select public.eh_admin()));
alter policy "admin insere" on public.planos_regionais
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.planos_regionais
  using ((select public.usuario_ativo()));
alter policy "admin altera" on public.planos_servicos
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.planos_servicos
  using ((select public.eh_admin()));
alter policy "admin insere" on public.planos_servicos
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.planos_servicos
  using ((select public.usuario_ativo()));
alter policy "admin altera" on public.regionais
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.regionais
  using ((select public.eh_admin()));
alter policy "admin insere" on public.regionais
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.regionais
  using ((select public.usuario_ativo()));
alter policy "admin altera" on public.regionais_ufs
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.regionais_ufs
  using ((select public.eh_admin()));
alter policy "admin insere" on public.regionais_ufs
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.regionais_ufs
  using ((select public.usuario_ativo()));
alter policy "admin altera" on public.servicos
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.servicos
  using ((select public.eh_admin()));
alter policy "admin insere" on public.servicos
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.servicos
  using ((select public.usuario_ativo()));
alter policy "admin altera" on public.tabelas
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.tabelas
  using ((select public.eh_admin()));
alter policy "admin insere" on public.tabelas
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.tabelas
  using ((select public.usuario_ativo()));
alter policy "admin altera" on public.veiculos_da_lista
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()));
alter policy "admin apaga" on public.veiculos_da_lista
  using ((select public.eh_admin()));
alter policy "admin insere" on public.veiculos_da_lista
  with check ((select public.eh_admin()));
alter policy "usuario ativo le" on public.veiculos_da_lista
  using ((select public.usuario_ativo()));
