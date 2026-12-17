# Como cotar

Manual curto para o vendedor. Do cliente novo até a proposta no WhatsApp são seis passos, e dá para fazer tudo pelo celular.

## 1. Entre no sistema

Abra o link do sistema e entre com o seu e-mail e a sua senha. Quem cria o seu acesso é o administrador; não existe cadastro aberto.

![Tela de login](manual/01-login.png)

## 2. Cadastre o cliente e o veículo

No menu, toque em **Nova negociação**.

- **Cliente:** nome e celular com DDD. O e-mail é opcional.
- **Veículo:** escolha o tipo (carro, moto ou caminhão) e o **estado onde circula**. É o estado que define a regional e a tabela de preços.
- **Tabela FIPE:** digite a marca, escolha o modelo e o ano. O valor FIPE vem preenchido. Se a consulta à FIPE estiver fora do ar, toque em **Digitar à mão** e preencha marca, modelo, ano e valor.

Toque em **Salvar e cotar**.

![Nova negociação preenchida](manual/02-nova-negociacao.png)

## 3. Compare os planos

O sistema mostra os planos que o veículo pode ter, lado a lado, com a mensalidade de cada um. Acima deles aparece de onde saiu o preço: regional, tabela, categoria e faixa de valor FIPE.

![Planos lado a lado](manual/03-planos.png)

## 4. Ajuste com o cliente

- **Plano escolhido:** toque em **Cliente escolheu o…**. Se ele ainda não decidiu, deixe sem escolher: a proposta vai com as opções.
- **Adicionais:** marque o que o cliente quer. O valor entra na mensalidade daquele plano na hora.
- **Cupom:** 5%, 10% ou 15%. Vale só para a mensalidade.
- **Adesão combinada:** se você negociou a adesão, digite o valor combinado. A mensalidade não pode ser alterada à mão.
- **Data da cotação:** normalmente é hoje. Mude só se precisar cotar com a tabela de outro dia.

A conta aparece embaixo do preço: valor de tabela, adicionais e cupom.

![Ajustes: plano escolhido, adicional e cupom](manual/04-ajustes.png)

## 5. Gere a cotação

Toque em **Gerar cotação**. Ela ganha um número e **não muda mais**: se a tabela de preços mudar amanhã, essa cotação continua com os valores de hoje. A proposta vale por 7 dias.

Errou alguma coisa? Use **Editar dados** ou **Nova cotação**. A cotação antiga fica no histórico.

![Cotação gerada](manual/05-cotacao-gerada.png)

## 6. Envie a proposta

- **Enviar no WhatsApp** abre a conversa com o cliente, com a mensagem e o link prontos.
- **Copiar link** serve para mandar por outro canal.

O cliente abre o link sem precisar de senha, no celular ou no computador. Você vê na negociação se ele abriu e quantas vezes.

<img src="manual/06-proposta-celular.png" alt="Proposta aberta no celular do cliente" width="320">

## 7. Acompanhe no funil

Em **Funil** ficam as suas negociações por etapa. A etapa anda sozinha quando você gera a cotação (**Cotação**) e quando envia a proposta (**Em negociação**).

Para mudar à mão, arraste o cartão ou use **Mover para…**:

- **Venda:** só com cotação gerada e plano escolhido.
- **Perdida:** o sistema pede o motivo.

![Funil](manual/07-funil.png)

Em **Histórico e propostas** você encontra qualquer cotação já gerada, com o link da proposta.

![Histórico de cotações](manual/08-historico.png)

## Quando o veículo não cota

Às vezes não há plano: o modelo não está na lista, o ano é mais antigo que o coberto ou o valor FIPE passa do teto da categoria. O sistema explica o motivo e você pode **registrar a cotação sem planos**. Ela fica no histórico da negociação, para ninguém cotar o mesmo veículo de novo sem saber. Se o problema era um dado errado, use **Corrigir dados do veículo**.

## Para o administrador

O administrador vê as negociações de todos e tem o menu **Configuração**:

| Tela | O que faz |
| --- | --- |
| Regionais | Regionais e os estados de cada uma |
| Bases | Bases e as regionais que cada uma atende |
| Serviços | Serviços que entram nos planos |
| Adicionais | Nome, preço e quais não podem ser vendidos juntos |
| Planos | Serviços e adicionais de cada plano, por regional |
| Tabelas de preços | Vigência, adesão e valores por faixa de FIPE |
| Lista de veículos | Consulta da lista importada (modelo → categoria) |
| Usuários | Quem entra, com qual perfil e em qual base |
| Conferência | Recalcula os casos de referência com as tabelas atuais |

Para mudar preços, abra a tabela, altere as faixas e salve. Para uma nova vigência, use **Duplicar com nova vigência** na lista de tabelas: a nova tabela nasce com os mesmos valores e, se você deixar marcado, a antiga é encerrada no dia anterior.

![Tabela de preços](manual/09-tabela-de-precos.png)

Depois de mexer em tabela ou plano, a **Conferência** mostra se os casos de referência continuam batendo ao centavo.

![Conferência](manual/10-conferencia.png)
