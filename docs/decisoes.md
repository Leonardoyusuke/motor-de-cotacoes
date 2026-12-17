# Decisões e o que ficou de fora

## Decisões

**O cálculo é uma função pura, separada das telas.** `cotar(catálogo, entrada)` fica em `src/lib/motor/` e não conhece banco nem tela. É a mesma função nos testes, na simulação da tela de cotar, na gravação da cotação e na tela de Conferência. Assim, o número que o vendedor vê é o mesmo que foi testado.

**Dinheiro é sempre centavo inteiro.** Não há número quebrado em nenhuma conta. Percentuais (participação em % da FIPE, cupom) usam divisão inteira com arredondamento de meio centavo para cima, como o playbook pede.

**Nada de preço no código.** Regionais, bases, planos, composição, adicionais, tabelas e faixas vêm do banco. O `dados.json` é só a carga inicial. A tela de Conferência existe para provar isso: ela recalcula os casos de referência com o que está no banco naquele momento.

**A cotação gerada é um retrato.** Ao gerar, o sistema grava tudo o que foi calculado (planos, serviços, adicionais, valores, tabela usada, vendedor) num registro que não muda. Mudar a tabela depois não altera cotações antigas. Travas no banco impedem alterar, apagar ou esvaziar cotações, inclusive para o administrador.

**Quem calcula e grava é o servidor.** A tela envia só as escolhas (plano, adicionais, cupom, adesão, data). O servidor recalcula tudo e grava. Não há como gravar uma cotação com preço inventado.

**Só se grava o que o vendedor viu.** Ao gerar, a tela manda junto um resumo dos valores que estava mostrando. Se o recálculo do servidor der outro resultado (o administrador mudou a tabela nesse meio-tempo, por exemplo), a cotação não é gravada: a tela mostra os valores novos e pede para gerar de novo. O mesmo acontece se o botão for tocado enquanto os valores de outra data ainda estão chegando.

**Veículo fora da tabela também vira cotação.** Fica registrada com o motivo (modelo fora da lista, ano não coberto, acima do teto, sem faixa), sem proposta. O vendedor e o administrador veem que aquele veículo já foi consultado.

**A data da cotação pode ser outra que não hoje.** O padrão é hoje. Uma data anterior foi necessária para reproduzir o caso de conferência que usa a tabela antiga do Sudeste, e serve para refazer uma cotação com a tabela do dia em que foi prometida. Uma data futura usa a tabela que vai estar vigente naquele dia, como o playbook define, e a tela avisa quando a data escolhida está no futuro. Na primeira versão a data futura era recusada; a revisão mostrou que isso contrariava a regra de vigência. Com data antiga a proposta pode já nascer vencida (vale 7 dias a partir da data): a tela avisa o vendedor antes e depois de gerar, e a mensagem pronta do WhatsApp deixa de prometer validade.

**Na proposta, o plano escolhido vem primeiro.** No cálculo, na tela de cotar e na cotação gravada os planos seguem a ordem do cadastro, como o playbook define. Na proposta, quando o cliente já escolheu, o plano escolhido aparece em destaque antes da outra opção.

**Entrada com tipo errado é recusada antes das regras.** Se o cálculo recebe um campo com tipo que não é o esperado (tipo de veículo desconhecido, estado que não é texto, adicionais fora de lista), ele devolve `entrada_invalida` em vez de tentar aplicar as regras. Campo vazio ou ausente segue para a regra que trata dele.

**A mensalidade não é editável.** Só muda por adicional e cupom. A adesão pode ser combinada por plano, e nunca fica negativa.

**Proposta pública por link com código aleatório.** O link tem um código de 32 caracteres sorteado pelo banco. A página lê a cotação por uma função que só devolve o retrato daquele código, sem o celular e o e-mail do cliente e sem os identificadores do vendedor e da base, e registra cada abertura, para o vendedor saber que o cliente viu. A prévia que o WhatsApp e outros aplicativos montam ao receber o link não conta como abertura.

**Sair encerra só o aparelho em uso.** Quem usa o mesmo acesso em outro aparelho continua logado e não perde o que está digitando. Desativar um usuário, ao contrário, vale na hora em todos os aparelhos: cada página confere se o acesso continua ativo.

**A busca do histórico junta cliente, marca, modelo e placa.** O banco monta um texto só com os quatro, em minúsculas e sem acento, e cada palavra digitada precisa aparecer nele: "joao", "peugeot 208" e a placa com ou sem traço funcionam. Só dígitos procura o número da cotação; com três ou mais, também modelo e placa.

**Regras do funil.** Gerar a cotação leva a negociação para "Cotação"; enviar a proposta leva para "Em negociação". "Venda" exige cotação com plano escolhido. "Perdida" exige motivo.

**Base da negociação.** O vendedor cota sempre pela base dele. O administrador pode escolher a base, o que permite reproduzir qualquer caso de conferência.

**Consulta FIPE.** A busca de marca, modelo, ano e valor usa uma API pública da tabela FIPE, chamada pelo servidor e guardada em cache por 24 horas. Se ela falhar, o vendedor digita os dados à mão, e o valor sempre pode ser corrigido.

**Todo usuário ativo tem WhatsApp.** Criar um usuário ou mantê-lo ativo exige o número, porque é por ele que o cliente fala com o vendedor na proposta. No celular do cliente e no do usuário o sistema guarda só DDD e número: o 55 do país e o 0 na frente do DDD, comuns em número colado, saem na entrada. Número de 12 ou 13 dígitos começando por 55 é lido como código do país; por isso, num número de DDD 55 já completo, um dígito a mais muda a leitura em vez de ser ignorado.

**Sem cadastro aberto.** O cadastro fica desligado no Supabase. Como segunda barreira, todo usuário nasce desativado e só o administrador ativa: um cadastro feito direto na API do Supabase não enxergaria nada.

**Marca.** Criei a marca "Baluarte Proteção Veicular" (nome, símbolo, cores e tipografia) e apliquei no sistema e na proposta.

## O que ficou de fora

- **Importar lista de veículos pela tela.** As listas (cerca de 16 mil versões e famílias, somando as seis) entram pelo `npm run seed`. Na Configuração elas são só consulta, como o enunciado permite.
- **Proposta em PDF gerado pelo servidor.** A proposta é uma página, com versão para impressão; para PDF, o cliente usa "Salvar como PDF" do navegador.
- **"Esqueci minha senha" por e-mail.** O administrador redefine a senha na tela de Usuários.
- **Envio automático de mensagem.** O botão abre o WhatsApp com a mensagem e o link prontos; quem envia é o vendedor.
- **Histórico de alterações da Configuração.** O sistema não registra quem mudou qual preço e quando. As cotações já geradas guardam os valores usados.
- **Testes automáticos das telas.** O motor tem testes automáticos. As telas foram testadas no navegador, no computador e em tamanho de celular, com um roteiro, mas esse roteiro não está no repositório.
- **Paginação.** O funil carrega todas as negociações em aberto (até mil) e as 200 fechadas mais recentes; o histórico, as 200 cotações mais recentes. Para o volume do teste sobra; em produção precisaria de paginação.

## Limites conhecidos

Apareceram nas revisões e ficaram como estão, de propósito:

- **O vendedor pode alterar as próprias negociações direto no banco.** As telas validam os dados (celular, etapa, motivo da perda), mas quem chamar a API do Supabase com o próprio login consegue gravar nas linhas dele sem passar por essa validação. Ele não alcança dados de outro vendedor, nem preços, nem cotações geradas. Fechar isso pede mover todas as gravações para funções no banco.
- **Um número de cotação pode ser pulado.** O número vem de uma sequência do banco; se a gravação falhar depois de pegar o número, ele não é reaproveitado. A numeração continua única e crescente.
- **O código da tabela de preços guarda a data com que ela foi criada.** Se o início da vigência for mudado depois, não dá para criar outra tabela da mesma regional com a data antiga; a tela explica e pede para criar com outra data e ajustar o início no editor.
- **Sessão encerrada com a tela de cotar aberta.** Se o acesso for desativado ou a sessão cair com essa tela aberta, o próximo ajuste mostra um aviso de conexão que pede para recarregar a página; ao recarregar, o sistema leva ao login. Nada é gravado nesse meio-tempo.
- **Cabeçalho da tela de cotar depois de "os valores mudaram".** Os planos e o resumo passam a mostrar os valores novos na hora; os dados do veículo no topo da tela só se atualizam quando a página é recarregada.
- **Bloqueio de tentativas de login.** O limite é o do próprio Supabase Auth. O sistema mostra uma mensagem clara quando ele é atingido, mas não tem contagem própria por usuário.
