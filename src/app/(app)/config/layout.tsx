import { exigirAdmin } from "@/lib/auth";

/** Toda a Configuração é do administrador. Cada página e cada ação conferem de novo. */
export default async function LayoutDaConfiguracao({ children }: { children: React.ReactNode }) {
  await exigirAdmin();
  return <>{children}</>;
}
