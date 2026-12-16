"use server";

import { redirect } from "next/navigation";
import type { EstadoDaAcao } from "@/lib/auth";
import { criarClienteServidor } from "@/lib/supabase/server";

export async function entrar(_estado: EstadoDaAcao, dados: FormData): Promise<EstadoDaAcao> {
  const email = String(dados.get("email") ?? "").trim();
  const senha = String(dados.get("senha") ?? "");
  if (!email || !senha) return { erro: "Informe o e-mail e a senha." };

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error?.status === 429) {
    return { erro: "Muitas tentativas de login. Aguarde alguns minutos e tente de novo." };
  }
  if (error && (!error.status || error.status >= 500)) {
    return { erro: "Não deu pra falar com o servidor de login. Tente de novo em instantes." };
  }
  if (error || !data.user) return { erro: "E-mail ou senha incorretos." };

  const { data: perfil } = await supabase
    .from("perfis")
    .select("ativo")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!perfil?.ativo) {
    await supabase.auth.signOut();
    return { erro: "Seu acesso está desativado. Fale com o administrador." };
  }
  redirect("/");
}

export async function sair() {
  const supabase = await criarClienteServidor();
  // Só este aparelho. O padrão da biblioteca encerra a sessão em todos, e quem
  // estivesse no meio de uma cotação com o mesmo acesso perderia o que digitou.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
