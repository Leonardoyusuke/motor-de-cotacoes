import { NextResponse } from "next/server";
import { obterSessao } from "@/lib/auth";

const FIPE = "https://fipe.parallelum.com.br/api/v2";

/** Só os caminhos que o formulário usa: marcas, modelos, anos e o valor. */
const CAMINHO_VALIDO =
  /^(cars|motorcycles|trucks)\/brands(\/\d+\/models(\/\d+\/years(\/[\w-]+)?)?)?$/;

/**
 * Ponte pra API pública da FIPE. Passa pelo servidor pra guardar as respostas
 * em cache (a API tem limite de pedidos) e pra só atender quem está logado.
 */
export async function GET(_pedido: Request, ctx: RouteContext<"/api/fipe/[...caminho]">) {
  const { perfil } = await obterSessao();
  if (!perfil) return NextResponse.json({ erro: "Faça login." }, { status: 401 });

  const { caminho } = await ctx.params;
  const rota = caminho.join("/");
  if (!CAMINHO_VALIDO.test(rota)) {
    return NextResponse.json({ erro: "Consulta inválida." }, { status: 400 });
  }

  try {
    const resposta = await fetch(`${FIPE}/${rota}`, {
      headers: { accept: "application/json" },
      next: { revalidate: 60 * 60 * 24 },
      signal: AbortSignal.timeout(8000),
    });
    if (resposta.status === 429) {
      return NextResponse.json(
        { erro: "A FIPE recusou por excesso de pedidos. Digite os dados à mão." },
        { status: 429 },
      );
    }
    if (!resposta.ok) {
      return NextResponse.json(
        { erro: "A FIPE não achou esse veículo. Digite os dados à mão." },
        { status: 502 },
      );
    }
    // A tabela FIPE muda uma vez por mês: o navegador de quem está logado pode
    // guardar a resposta e não pedir a mesma lista de marcas a cada veículo.
    return NextResponse.json(await resposta.json(), {
      headers: { "Cache-Control": "private, max-age=3600" },
    });
  } catch {
    return NextResponse.json(
      { erro: "A FIPE não respondeu. Digite os dados à mão." },
      { status: 504 },
    );
  }
}
