/**
 * Roda os casos de conferência contra as tabelas que estão no banco.
 *
 *   npm run conferir
 *
 * É a mesma conferência da tela Configuração → Conferência, pelo terminal.
 */
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { carregarCatalogo } from "../src/lib/catalogo";
import { compararComEsperado } from "../src/lib/conferencia";
import { cotar } from "../src/lib/motor/cotar";

for (const arquivo of [".env.local", ".env"]) {
  if (existsSync(arquivo)) process.loadEnvFile(arquivo);
}

async function main() {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false } },
  );
  const { data: casos, error } = await supabase
    .from("casos_de_conferencia")
    .select("*")
    .order("id");
  if (error) throw new Error(error.message);

  let falhas = 0;
  for (const caso of casos ?? []) {
    const catalogo = await carregarCatalogo(supabase, caso.entrada.marca);
    const divergencias = compararComEsperado(cotar(catalogo, caso.entrada), caso.esperado);
    if (divergencias.length) falhas++;
    console.log(`${divergencias.length ? "✗" : "✓"} ${caso.id} — ${caso.titulo}`);
    for (const d of divergencias) {
      console.log(`    ${d.campo}: esperado ${JSON.stringify(d.esperado)}, veio ${JSON.stringify(d.obtido)}`);
    }
  }
  console.log(`${(casos ?? []).length - falhas} de ${(casos ?? []).length} casos batem.`);
  if (falhas) process.exit(1);
}

main().catch((e) => {
  console.error(e.message ?? e);
  process.exit(1);
});
