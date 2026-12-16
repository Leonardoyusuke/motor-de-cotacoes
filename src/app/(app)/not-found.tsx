import Link from "next/link";
import { Vazio } from "@/components/ui";

/** Negociação, cotação, plano ou tabela que não existe (ou não é de quem está logado). */
export default function NaoEncontrado() {
  return (
    <Vazio titulo="Não encontramos o que você procura.">
      <p>O endereço pode estar errado, ou o cadastro foi apagado ou é de outra pessoa.</p>
      <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
        <Link href="/negociacoes" className="btn-primario">
          Ver o funil
        </Link>
        <Link href="/" className="btn-secundario">
          Ir pro início
        </Link>
      </div>
    </Vazio>
  );
}
