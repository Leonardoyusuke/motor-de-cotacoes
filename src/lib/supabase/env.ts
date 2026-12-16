/** Variáveis públicas do Supabase (podem ir pro navegador). */
export function supabaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url) throw new Error("Falta NEXT_PUBLIC_SUPABASE_URL no ambiente.");
  return url;
}

export function supabaseChavePublica(): string {
  const chave =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!chave) throw new Error("Falta NEXT_PUBLIC_SUPABASE_ANON_KEY no ambiente.");
  return chave;
}

/**
 * O cookie da sessão fica fora do alcance do JavaScript da página: o app não
 * tem cliente Supabase no navegador, então ninguém ali precisa ler o token.
 */
export const COOKIE_DA_SESSAO = { httpOnly: true };
