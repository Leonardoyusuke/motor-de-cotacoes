# Motor de cotações · Baluarte Proteção Veicular

Sistema de cotação de proteção veicular: o vendedor cadastra o cliente e o veículo, compara os planos com os preços reais da tabela, ajusta a negociação, gera uma cotação que não muda mais e envia a proposta por um link público. Cada negociação anda por um funil até a venda.

Feito com **Next.js 16** (App Router), **TypeScript** e **Supabase** (Postgres, Auth e RLS).

- **Sistema no ar:** https://baluarte-cotacoes.vercel.app
- **Manual do vendedor, com telas:** [docs/manual.md](docs/manual.md)
- **Decisões e o que ficou de fora:** [docs/decisoes.md](docs/decisoes.md)
- **Regras do cálculo:** [dados/playbook.md](dados/playbook.md)

## O que o sistema faz

| Parte | O que tem |
| --- | --- |
| Negociação | Cliente e veículo, com busca na tabela FIPE (ou digitação à mão) |
| Cotação | Planos lado a lado, adicionais, cupom de 5/10/15%, adesão combinada, data da cotação |
| Cotação gerada | Número próprio e retrato imutável de tudo o que foi calculado, inclusive quando o veículo fica fora da tabela |
| Proposta | Link público, sem login, com a marca, pensado para o celular e para impressão |
| Funil | Novo lead → Cotação → Em negociação → Venda / Perdida |
| Configuração (só administrador) | Regionais, bases, serviços, adicionais, planos, tabelas de preços, usuários, consulta da lista de veículos e conferência dos casos |

Nenhum preço está no código: tudo o que a cotação usa vem do banco e pode ser alterado na Configuração.

## Como rodar

Você precisa do Node 22 ou mais novo (a biblioteca do Supabase exige) e de um projeto no Supabase.

1. **Instale as dependências**

   ```bash
   npm install
   ```

2. **Crie o banco.** Rode, na ordem, os arquivos de `supabase/migrations/` no SQL Editor do Supabase. Com a CLI ligada ao projeto, `npx supabase db push` faz o mesmo.

3. **Configure as variáveis.** Copie `.env.example` para `.env.local` e preencha com os dados do projeto (Project Settings → API):

   | Variável | Onde é usada |
   | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | navegador e servidor |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | navegador e servidor |
   | `SUPABASE_SERVICE_ROLE_KEY` | **só no servidor**; nunca com o prefixo `NEXT_PUBLIC_` |

4. **Carregue os dados e crie os usuários de teste**

   ```bash
   npm run seed
   ```

   O comando carrega o `dados/dados.json` (regionais, bases, serviços, adicionais, planos, tabelas, faixas, lista de veículos e casos de conferência) e cria um administrador e um vendedor. As senhas vêm de `SEED_ADMIN_SENHA` e `SEED_VENDEDOR_SENHA`; sem elas, o comando sorteia e mostra no terminal.

5. **Confira o cálculo contra o banco**

   ```bash
   npm run conferir
   ```

   Recalcula os 10 casos de conferência usando as tabelas que estão no banco e mostra qualquer diferença.

6. **Suba o sistema**

   ```bash
   npm run dev
   ```

   Abra http://localhost:3000.

Para rodar com o Supabase local (Docker): `npx supabase start` aplica as migrações, e `npx supabase status` mostra a URL e as chaves para o `.env.local`.

### Publicar

O sistema roda em qualquer hospedagem de Next.js. Na Vercel: importe o repositório, cadastre as três variáveis acima em Environment Variables e publique.

No projeto Supabase, depois de aplicar as migrações e rodar o `npm run seed`, desligue o cadastro aberto em Authentication → Sign In / Providers → **Allow new users to sign up**. O login por e-mail continua ligado; quem cria usuário é o administrador, pela tela de Usuários.

## Testes

```bash
npm test          # motor de cálculo: os 10 casos de conferência e cada regra do playbook
npm run typecheck
npm run lint
```

Os testes do motor não dependem de banco: rodam o cálculo direto sobre o `dados/dados.json` e sobre um catálogo pequeno, montado para exercitar uma regra por vez (bordas de faixa, arredondamento de meio centavo, vigência, desempate de modelo, conflito de adicionais, erros de entrada).

Há também testes do que fica em volta do cálculo: a conferência entre o que a tela mostrou e o que o servidor vai gravar, a adesão que varia por plano e o resumo das listas.

## Como está organizado

```
dados/                 dados.json e playbook.md, como vieram no teste
docs/                  manual do vendedor e decisões
scripts/               seed.ts (carga) e conferir.ts (casos contra o banco)
supabase/migrations/   esquema, permissões (RLS) e funções do banco
src/lib/motor/         o cálculo, em TypeScript puro, com os testes
src/lib/               catálogo (banco → motor), formatação, sessão
src/app/(app)/         telas com login: início, negociações, cotações, config
src/app/p/[token]/     proposta pública
src/app/api/fipe/      consulta à tabela FIPE, com cache no servidor
src/components/        cotador, proposta, funil, editores de plano e tabela
```

## Segurança

- Todas as telas exigem login, menos o login e a proposta pública.
- Toda tabela tem RLS. Sem login não se lê nada: a proposta sai de uma função que devolve apenas o retrato da cotação daquele link.
- O vendedor vê só as negociações dele; o administrador vê todas. Só o administrador altera a Configuração, e isso é verificado no banco, não só na tela.
- Não há cadastro aberto: ele fica desligado no Supabase e, mesmo que alguém o religue, o usuário nasce desativado. Só o administrador cria e ativa acessos.
- A cotação é calculada e gravada pelo servidor. O navegador nunca envia preço.
- Uma cotação gerada não pode ser alterada, apagada nem esvaziada, nem pelo administrador: há travas no banco.
- A proposta pública não devolve celular nem e-mail do cliente, nem os identificadores do vendedor e da base.
- O cookie de sessão não é legível por JavaScript (`httpOnly`), e as páginas saem com cabeçalhos que impedem o navegador de adivinhar tipo de arquivo e de vazar o link da proposta para outros sites.
- A chave de serviço do Supabase fica só no servidor. O `.env.local` não vai para o Git.
