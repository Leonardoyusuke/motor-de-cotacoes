import { cache } from "react";
import { redirect } from "next/navigation";
import { criarClienteServidor } from "./supabase/server";

export interface Perfil {
  id: string;
  nome: string;
  email: string;
  whatsapp: string | null;
  perfil: "admin" | "vendedor";
  base_id: string | null;
  ativo: boolean;
}

/** Quem está logado, com o perfil. Uma consulta só por pedido. */
export const obterSessao = cache(async () => {
  const supabase = await criarClienteServidor();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, perfil: null as Perfil | null };

  const { data } = await supabase
    .from("perfis")
    .select("id, nome, email, whatsapp, perfil, base_id, ativo")
    .eq("id", user.id)
    .maybeSingle();
  const perfil = data && data.ativo ? (data as Perfil) : null;
  return { supabase, perfil };
});

/** Exige usuário logado e ativo; senão, manda pro login. */
export async function exigirUsuario() {
  const { supabase, perfil } = await obterSessao();
  if (!perfil) redirect("/login?motivo=sessao");
  return { supabase, perfil };
}

/** Exige administrador; o vendedor volta pro início. */
export async function exigirAdmin() {
  const sessao = await exigirUsuario();
  if (sessao.perfil.perfil !== "admin") redirect("/?aviso=restrito");
  return sessao;
}

/** Resultado padrão das ações de formulário. */
export interface EstadoDaAcao {
  erro?: string;
  ok?: string;
}
