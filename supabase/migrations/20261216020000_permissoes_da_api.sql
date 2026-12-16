-- ---------------------------------------------------------------------------
-- Permissões dos papéis da API, ditas com todas as letras.
--
-- As migrações anteriores só tiravam permissões: contavam que o Supabase desse
-- a `authenticated` e a `service_role` o acesso às tabelas de `public` assim
-- que elas fossem criadas. O Supabase local ainda faz isso; os projetos novos
-- na nuvem não. Sem esta migração, num projeto novo o `npm run seed` para em
-- "permission denied for table regionais" e nenhum usuário logado lê nada.
--
-- O resultado é o mesmo nos dois lugares:
--   anon           nada nas tabelas (só executa a função da proposta pública);
--   authenticated  ler e gravar; quem decide o que cada um alcança é o RLS;
--                  não esvazia tabela, não cria gatilho nem chave estrangeira;
--   service_role   ler e gravar (é o servidor ao gerar cotação, criar usuário
--                  e na carga inicial).
-- ---------------------------------------------------------------------------

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- As políticas de RLS perguntam "está ativo?" e "é administrador?" a estas
-- duas funções, no papel de quem consulta.
grant execute on function public.usuario_ativo() to authenticated, service_role;
grant execute on function public.eh_admin() to authenticated, service_role;

-- O mesmo para tabelas e sequências que vierem depois.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;
