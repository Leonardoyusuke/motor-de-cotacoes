-- O vendedor só cria negociação na base dele; o administrador, em qualquer uma.
-- (A troca de base depois de criada já era barrada pelo gatilho
-- proteger_dono_da_negociacao; faltava a mesma regra na criação.)

drop policy "cria as suas negociacoes" on public.negociacoes;

create policy "cria as suas negociacoes" on public.negociacoes
  for insert to authenticated
  with check (
    public.usuario_ativo()
    and (
      public.eh_admin()
      or (
        vendedor_id = auth.uid()
        and base_id = (select p.base_id from public.perfis p where p.id = auth.uid())
      )
    )
  );
