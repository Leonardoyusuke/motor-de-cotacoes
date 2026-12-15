import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseChavePublica, supabaseUrl } from "@/lib/supabase/env";

/** Rotas que abrem sem login: a entrada e a proposta pública do cliente. */
function rotaPublica(caminho: string) {
  return caminho === "/login" || caminho.startsWith("/p/");
}

/**
 * Renova a sessão a cada pedido e manda pro login quem não está logado.
 * É a primeira barreira; cada página e cada ação conferem de novo, e o banco
 * (RLS) é quem decide de verdade o que cada um vê.
 */
export async function proxy(request: NextRequest) {
  let resposta = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl(), supabaseChavePublica(), {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(lista) {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        resposta = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const caminho = request.nextUrl.pathname;
  if (!user && !rotaPublica(caminho)) {
    if (caminho.startsWith("/api/")) {
      return NextResponse.json({ erro: "Faça login." }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return resposta;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)"],
};
