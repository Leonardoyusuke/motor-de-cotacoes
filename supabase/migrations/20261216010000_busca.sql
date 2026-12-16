-- ---------------------------------------------------------------------------
-- Busca do histórico de cotações.
--
-- O texto em que a busca procura: nome do cliente, marca, modelo e placa do
-- retrato, em minúsculas e sem acento. Assim "joao" acha "João", "peugeot 208"
-- acha a marca e o modelo juntos, e a tela não precisa montar um filtro por
-- campo. A troca de acentos é feita com translate, sem depender de extensão.
-- O PostgREST expõe a função como um campo da tabela: busca=ilike.*termo*
-- ---------------------------------------------------------------------------

create function public.busca(c public.cotacoes)
returns text
language sql
stable
set search_path = ''
as $$
  select translate(
    lower(concat_ws(' ',
      c.retrato -> 'cliente' ->> 'nome',
      c.retrato -> 'veiculo' ->> 'marca',
      c.retrato -> 'veiculo' ->> 'modelo',
      c.retrato -> 'veiculo' ->> 'placa'
    )),
    'áàâãäéèêëíìîïóòôõöúùûüçñ',
    'aaaaaeeeeiiiiooooouuuucn'
  )
$$;

revoke all on function public.busca(public.cotacoes) from public, anon;
grant execute on function public.busca(public.cotacoes) to authenticated;
