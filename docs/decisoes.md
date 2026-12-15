# Decisões e o que ficou de fora

## Decisões

**O cálculo é uma função pura, separada das telas.** `cotar(catálogo, entrada)` fica em `src/lib/motor/` e não conhece banco nem tela. É a mesma função nos testes, na simulação da tela de cotar, na gravação da cotação e na tela de Conferência. Assim, o número que o vendedor vê é o mesmo que foi testado.

**Dinheiro é sempre centavo inteiro.** Não há número quebrado em nenhuma conta. Percentuais (participação em % da FIPE, cupom) usam divisão inteira com arredondamento de meio centavo para cima, como o playbook pede.

**Nada de preço no código.** Regionais, bases, planos, composição, adicionais, tabelas e faixas vêm do banco. O `dados.json` é só a carga inicial. A tela de Conferência existe para provar isso: ela recalcula os casos de referência com o que está no banco naquele momento.

**A cotação gerada é um retrato.** Ao gerar, o sistema grava tudo o que foi calculado (planos, serviços, adicionais, valores, tabela usada, vendedor) num registro que não muda. Mudar a tabela depois não altera cotações antigas. Uma trava no banco impede alterar ou apagar cotação, inclusive para o administrador.

**Quem calcula e grava é o servidor.** A tela envia só as escolhas (plano, adicionais, cupom, adesão, data). O servidor recalcula tudo e grava. Não há como gravar uma cotação com preço inventado.

**Veículo fora da tabela também vira cotação.** Fica registrada com o motivo (modelo fora da lista, ano não coberto, acima do teto, sem faixa), sem proposta. O vendedor e o administrador veem que aquele veículo já foi consultado.

**Data da cotação pode ser passada, não futura.** O padrão é hoje. Permitir uma data anterior foi necessário para reproduzir o caso de conferência que usa a tabela antiga do Sudeste, e é útil para refazer uma cotação com a tabela do dia em que foi prometida.

**A mensalidade não é editável.** Só muda por adicional e cupom. A adesão pode ser combinada por plano, e nunca fica negativa.

**Proposta pública por link com código aleatório.** O link tem um código de 32 caracteres sorteado pelo banco. A página lê a cotação por uma função que só devolve o retrato daquele código e registra cada abertura, para o vendedor saber que o cliente viu.

**Regras do funil.** Gerar a cotação leva a negociação para "Cotação"; enviar a proposta leva para "Em negociação". "Venda" exige cotação com plano escolhido. "Perdida" exige motivo.

**Base da negociação.** O vendedor cota sempre pela base dele. O administrador pode escolher a base, o que permite reproduzir qualquer caso de conferência.

**Consulta FIPE.** A busca de marca, modelo, ano e valor usa uma API pública da tabela FIPE, chamada pelo servidor e guardada em cache por 24 horas. Se ela falhar, o vendedor digita os dados à mão, e o valor sempre pode ser corrigido.

**Sem cadastro aberto.** Todo usuário nasce desativado; só o administrador cria e ativa. Um cadastro feito direto na API do Supabase não enxerga nada.

**Marca.** Criei a marca "Baluarte Proteção Veicular" (nome, símbolo, cores e tipografia) e apliquei no sistema e na proposta.

## O que ficou de fora

- **Importar lista de veículos pela tela.** As listas (cerca de 16 mil versões e famílias, somando as seis) entram pelo `npm run seed`. Na Configuração elas são só consulta, como o enunciado permite.
- **Proposta em PDF gerado pelo servidor.** A proposta é uma página, com versão para impressão; para PDF, o cliente usa "Salvar como PDF" do navegador.
- **"Esqueci minha senha" por e-mail.** O administrador redefine a senha na tela de Usuários.
- **Envio automático de mensagem.** O botão abre o WhatsApp com a mensagem e o link prontos; quem envia é o vendedor.
- **Histórico de alterações da Configuração.** O sistema não registra quem mudou qual preço e quando. As cotações já geradas guardam os valores usados.
- **Testes automáticos das telas.** O motor tem testes automáticos. As telas foram testadas no navegador, no computador e em tamanho de celular, com um roteiro, mas esse roteiro não está no repositório.
- **Paginação.** O funil carrega as 300 negociações mais recentes e o histórico, as 200 cotações mais recentes. Para o volume do teste sobra; em produção precisaria de paginação e busca.
