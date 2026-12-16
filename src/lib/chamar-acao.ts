import { unstable_rethrow } from "next/navigation";

export const SEM_CONEXAO =
  "Não deu pra falar com o servidor. Confira a conexão e tente de novo: o que está na tela continua aqui. Se o aviso continuar, recarregue a página.";

/**
 * Chama uma ação do servidor a partir do navegador. Se a chamada falhar (celular
 * sem sinal, servidor fora do ar), devolve um erro pra mostrar na tela em vez de
 * derrubar a página: quem estava preenchendo não perde o que digitou.
 */
export async function chamarAcao<T extends { erro?: string }>(
  chamada: () => Promise<T>,
): Promise<T | { erro: string }> {
  try {
    return await chamada();
  } catch (falha) {
    // O redirecionamento depois de salvar chega aqui como exceção: segue adiante.
    unstable_rethrow(falha);
    return { erro: SEM_CONEXAO };
  }
}
