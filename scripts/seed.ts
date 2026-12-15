/* eslint-disable @typescript-eslint/no-explicit-any */
// O dados.json é lido como veio, sem tipo: por isso os "any" deste arquivo.
/**
 * Carrega o dados/dados.json no banco e cria os usuários de teste.
 *
 *   npm run seed
 *
 * Usa a chave de serviço (SUPABASE_SERVICE_ROLE_KEY) do .env.local. Pode rodar de
 * novo: as tabelas de configuração são regravadas a partir do arquivo, e as
 * negociações e cotações já gravadas não são tocadas.
 */
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { normalizar } from "../src/lib/motor/normalizar";

for (const arquivo of [".env.local", ".env"]) {
  if (existsSync(arquivo)) process.loadEnvFile(arquivo);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const chaveDeServico = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !chaveDeServico) {
  console.error(
    "Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local (veja o .env.example).",
  );
  process.exit(1);
}

const supabase = createClient(url, chaveDeServico, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const dados: any = JSON.parse(readFileSync(join(process.cwd(), "dados", "dados.json"), "utf8"));

async function gravar(tabela: string, linhas: Record<string, unknown>[], conflito?: string) {
  for (let i = 0; i < linhas.length; i += 500) {
    const lote = linhas.slice(i, i + 500);
    const consulta = conflito
      ? supabase.from(tabela).upsert(lote, { onConflict: conflito })
      : supabase.from(tabela).insert(lote);
    const { error } = await consulta;
    if (error) throw new Error(`${tabela}: ${error.message}`);
  }
  console.log(`  ${tabela}: ${linhas.length}`);
}

async function limpar(tabela: string, coluna: string) {
  const { error } = await supabase.from(tabela).delete().not(coluna, "is", null);
  if (error) throw new Error(`limpar ${tabela}: ${error.message}`);
}

async function carregarConfiguracao() {
  console.log("Configuração");

  await gravar(
    "regionais",
    dados.regionais.map((r: any) => ({ id: r.id, nome: r.nome })),
    "id",
  );
  await limpar("regionais_ufs", "uf");
  await gravar(
    "regionais_ufs",
    dados.regionais.flatMap((r: any) => r.ufs.map((uf: string) => ({ uf, regional_id: r.id }))),
  );

  await gravar(
    "bases",
    dados.bases.map((b: any) => ({ id: b.id, nome: b.nome, publico: b.publico })),
    "id",
  );
  await limpar("bases_regionais", "base_id");
  await gravar(
    "bases_regionais",
    dados.bases.flatMap((b: any) =>
      b.regionais.map((regional_id: string) => ({ base_id: b.id, regional_id })),
    ),
  );

  await gravar("categorias", dados.categorias, "id");
  await gravar(
    "servicos",
    dados.servicos.map((s: any) => ({
      id: s.id,
      nome: s.nome,
      tipo: s.tipo,
      descricao: s.descricao ?? null,
    })),
    "id",
  );
  await gravar("adicionais", dados.adicionais, "id");

  await gravar(
    "planos",
    dados.planos.map((p: any) => ({
      id: p.id,
      nome: p.nome,
      descricao: p.descricao,
      tipo_veiculo: p.tipo_veiculo,
      ordem: p.ordem,
    })),
    "id",
  );
  await limpar("planos_regionais", "plano_id");
  await limpar("planos_servicos", "plano_id");
  await limpar("planos_adicionais", "plano_id");
  await gravar(
    "planos_regionais",
    dados.planos.flatMap((p: any) =>
      p.regionais.map((regional_id: string) => ({ plano_id: p.id, regional_id })),
    ),
  );
  await gravar(
    "planos_servicos",
    dados.planos.flatMap((p: any) =>
      Object.entries(p.composicao).flatMap(([regional_id, c]: [string, any]) =>
        c.servicos.map((s: any, ordem: number) => ({
          plano_id: p.id,
          regional_id,
          servico_id: s.servico,
          detalhe: s.detalhe ?? null,
          ordem,
        })),
      ),
    ),
  );
  await gravar(
    "planos_adicionais",
    dados.planos.flatMap((p: any) =>
      Object.entries(p.composicao).flatMap(([regional_id, c]: [string, any]) =>
        c.adicionais.map((a: any, ordem: number) => ({
          plano_id: p.id,
          regional_id,
          adicional_id: a.adicional,
          preco_centavos: a.preco_centavos,
          ordem,
        })),
      ),
    ),
  );

  await gravar(
    "listas_de_veiculos",
    Object.keys(dados.listas_de_veiculos).map((id) => ({ id })),
    "id",
  );
  await limpar("veiculos_da_lista", "id");
  await gravar(
    "veiculos_da_lista",
    Object.entries(dados.listas_de_veiculos).flatMap(([lista_id, lista]: [string, any]) =>
      Object.entries(lista).flatMap(([categoria_id, marcas]: [string, any]) =>
        marcas.map((m: any) => ({
          lista_id,
          categoria_id,
          marca: m.marca,
          marca_norm: normalizar(m.marca),
          ano_minimo: m.ano_minimo,
          familias: m.familias,
          versoes: m.versoes,
        })),
      ),
    ),
  );

  await gravar(
    "tabelas",
    dados.tabelas.map((t: any) => ({
      id: t.id,
      regional_id: t.regional,
      nome: t.nome,
      vigente_de: t.vigente_de,
      vigente_ate: t.vigente_ate,
      adesao_padrao_centavos: t.adesao_padrao_centavos,
      lista_de_veiculos: t.lista_de_veiculos,
    })),
    "id",
  );
  await limpar("faixas", "id");
  await gravar(
    "faixas",
    dados.tabelas.flatMap((t: any) =>
      t.faixas.map((f: any) => ({
        tabela_id: t.id,
        categoria_id: f.categoria,
        fipe_de_centavos: f.fipe_de_centavos,
        fipe_ate_centavos: f.fipe_ate_centavos,
        adesao_centavos: f.adesao_centavos,
        participacao_tipo: f.participacao.tipo,
        participacao_centavos: f.participacao.tipo === "fixa" ? f.participacao.centavos : null,
        participacao_bps: f.participacao.tipo === "percentual" ? f.participacao.bps : null,
        cobra_rastreador: f.cobra_rastreador,
        mensalidades: f.mensalidades,
      })),
    ),
  );

  await gravar(
    "casos_de_conferencia",
    dados.casos_de_conferencia.casos.map((c: any) => ({
      id: c.id,
      titulo: c.titulo,
      regras: c.regras,
      entrada: c.entrada,
      esperado: c.esperado,
    })),
    "id",
  );
}

interface UsuarioDeTeste {
  email: string;
  senha: string;
  nome: string;
  perfil: "admin" | "vendedor";
  whatsapp: string;
}

async function criarUsuario(u: UsuarioDeTeste) {
  const { data: lista, error: erroLista } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  if (erroLista) throw new Error(`usuários: ${erroLista.message}`);
  let id = lista.users.find((x) => x.email === u.email)?.id;

  if (id) {
    const { error } = await supabase.auth.admin.updateUserById(id, { password: u.senha });
    if (error) throw new Error(`${u.email}: ${error.message}`);
  } else {
    const { data, error } = await supabase.auth.admin.createUser({
      email: u.email,
      password: u.senha,
      email_confirm: true,
      user_metadata: { nome: u.nome },
    });
    if (error) throw new Error(`${u.email}: ${error.message}`);
    id = data.user.id;
  }

  const { error } = await supabase.from("perfis").upsert({
    id,
    nome: u.nome,
    email: u.email,
    whatsapp: u.whatsapp,
    perfil: u.perfil,
    base_id: "ligados-internos",
    ativo: true,
  });
  if (error) throw new Error(`perfil de ${u.email}: ${error.message}`);
  console.log(`  ${u.perfil.padEnd(8)} ${u.email}  senha: ${u.senha}`);
}

async function criarUsuarios() {
  console.log("Usuários de teste");
  const senha = (variavel: string) =>
    process.env[variavel] || `${randomBytes(6).toString("base64url")}9a`;

  await criarUsuario({
    email: process.env.SEED_ADMIN_EMAIL || "admin@baluarte.example",
    senha: senha("SEED_ADMIN_SENHA"),
    nome: "Ana Administradora",
    perfil: "admin",
    whatsapp: "11988880001",
  });
  await criarUsuario({
    email: process.env.SEED_VENDEDOR_EMAIL || "vendedor@baluarte.example",
    senha: senha("SEED_VENDEDOR_SENHA"),
    nome: "Vítor Vendedor",
    perfil: "vendedor",
    whatsapp: "11988880002",
  });
}

async function main() {
  await carregarConfiguracao();
  if (process.argv.includes("--sem-usuarios")) return;
  await criarUsuarios();
}

main().then(
  () => console.log("Pronto."),
  (e) => {
    console.error(e.message ?? e);
    process.exit(1);
  },
);
