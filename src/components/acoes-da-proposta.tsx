"use client";

import { useState, useTransition } from "react";
import { registrarEnvio } from "@/app/(app)/negociacoes/acoes";
import { chamarAcao } from "@/lib/chamar-acao";

/**
 * Enviar a proposta: abre o WhatsApp do cliente com a mensagem pronta e
 * registra o envio na negociação. Também copia o link.
 */
export function AcoesDaProposta({
  cotacaoId,
  link,
  whatsapp,
  compacto = false,
}: {
  cotacaoId: string;
  link: string;
  whatsapp: string;
  compacto?: boolean;
}) {
  const [copiado, setCopiado] = useState(false);
  const [, iniciar] = useTransition();
  const tamanho = compacto ? "btn-pequeno" : "";

  async function copiar() {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // Sem acesso à área de transferência, o link aparece pra copiar à mão;
      // aí não dá pra saber se foi copiado, então o botão não diz que foi.
      window.prompt("Copie o link da proposta:", link);
      return;
    }
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2500);
  }

  return (
    <div className="flex flex-wrap gap-2">
      <a
        href={whatsapp}
        target="_blank"
        rel="noopener noreferrer"
        className={`btn-ambar ${tamanho}`}
        onClick={() => {
          iniciar(async () => {
            // Sem conexão o envio não fica registrado, mas o WhatsApp abre do mesmo jeito.
            await chamarAcao(() => registrarEnvio(cotacaoId));
          });
        }}
      >
        Enviar no WhatsApp
      </a>
      <a href={link} target="_blank" rel="noopener noreferrer" className={`btn-secundario ${tamanho}`}>
        Abrir proposta
      </a>
      <button type="button" className={`btn-secundario ${tamanho}`} onClick={copiar}>
        {copiado ? "Link copiado ✓" : "Copiar link"}
      </button>
    </div>
  );
}
