import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { COOKIE_DA_SESSAO, supabaseChavePublica, supabaseUrl } from "./env";

/**
 * Cliente do Supabase com a sessão de quem está logado (cookies).
 * Tudo o que passa por ele respeita as permissões do banco (RLS).
 */
export async function criarClienteServidor() {
  const cookieStore = await cookies();
  return createServerClient(supabaseUrl(), supabaseChavePublica(), {
    cookieOptions: COOKIE_DA_SESSAO,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(lista) {
        try {
          lista.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Em Server Component não dá pra gravar cookie; o proxy renova a sessão.
        }
      },
    },
  });
}
