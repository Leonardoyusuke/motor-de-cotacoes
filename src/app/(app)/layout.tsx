import { Navegacao } from "@/components/navegacao";
import { exigirUsuario } from "@/lib/auth";
import { sair } from "../login/acoes";

export default async function LayoutDoApp({ children }: { children: React.ReactNode }) {
  const { perfil } = await exigirUsuario();
  return (
    <div className="min-h-dvh">
      <Navegacao
        admin={perfil.perfil === "admin"}
        nome={perfil.nome || perfil.email}
        papel={perfil.perfil === "admin" ? "Administrador" : "Vendedor"}
        sair={sair}
      />
      <div className="lg:pl-64">
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
