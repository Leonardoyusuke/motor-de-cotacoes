import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./env";

/**
 * Cliente com a chave de serviço: passa por cima das permissões do banco.
 * Só existe no servidor (o "server-only" quebra o build se for importado no
 * navegador) e só é usado onde não tem outro jeito: gravar a cotação
 * calculada pelo servidor e administrar usuários.
 */
export function criarClienteAdmin() {
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!chave) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY no ambiente do servidor.");
  return createClient(supabaseUrl(), chave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
