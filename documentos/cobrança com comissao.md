
# Modelo de Cobrança e Split de Pagamento — Análise para Sócios

## 1. O Problema que Precisamos Resolver

Nosso app conecta marcenarias que vendem sobras de insumos a marcenarias interessadas. Cobramos **5% de comissão** sobre o valor da negociação. A dúvida central é: **como cobrar essa comissão de forma segura, automática e sem risco jurídico/fiscal?**

## 2. As Duas Abordagens Descartadas

| Abordagem | Por que não recomendamos |
| :--- | :--- |
| **PIX privado do vendedor + boleto posterior da comissão** | Risco altíssimo de compliance (parece "coleta de fundos sem licença"). Se o vendedor não pagar a comissão, só resta cobrança judicial. Fluxo 100% manual. |
| **Conta própria da plataforma recebe tudo e repassa depois** | Exige adiantar dinheiro, gera risco de fluxo de caixa e questionamento sobre "fundo comum". Conciliação manual complicada. Risco fiscal: valores que passam pela conta podem ser tributados como receita nossa. |

## 3. A Solução Recomendada: Split de Pagamento (dividir na origem)

O comprador paga uma única vez. No momento da transação, o provedor de pagamentos **divide automaticamente**: 5% para nossa plataforma e 95% para a marcenaria vendedora. O dinheiro nunca passa pela nossa conta.

**Vantagens:**
- **Segurança e compliance**: liquidado por provedor licenciado, sem risco de "fundo comum".
- **Automação total**: sem repasse manual, sem boleto de comissão.
- **Fiscal claro**: nossa comissão é receita de serviço; os 95% são receita de venda do vendedor. Sem tributação dupla.

## 4. Como Funciona no Mercado Pago

### 4.1 Contas necessárias
- **Nossa plataforma**: conta de vendedor com certificação KYC 6 para criar a aplicação e receber os 5%.
- **Cada marcenaria vendedora**: conta ativa própria no Mercado Pago para receber os 95%. O valor é liquidado direto na conta dela.

### 4.2 Vinculação via OAuth
1. No nosso site/APP, o marceneiro clica em "Vincular conta do Mercado Pago".
2. Ele é redirecionado para autorizar e faz login na conta dele.
3. Obtemos um **access_token** exclusivo daquele vendedor.
4. Usamos esse token para processar o pagamento e fazer o split em nome dele.

**⚠️ Atenção**: o token vale **6 meses**. Após isso, o vendedor precisa autorizar de novo, senão os repasses param. Precisamos de lembretes de renovação no sistema.

### 4.3 Custos (o split em si é gratuito; pagamos só a taxa de processamento)

| Meio de pagamento | Prazo de recebimento | Taxa |
| :--- | :--- | :--- |
| **PIX** | Imediato | **0,99%** |
| **Boleto** | Até 3 dias úteis | **R$ 3,49/transação** |
| **Cartão de crédito** | Imediato | 4,98% |
| **Cartão de crédito** | 14 dias | 4,49% |
| **Cartão de crédito** | 30 dias | 2,95% ~ 3,99% |

### 4.4 Exemplo prático (PIX, venda de R$ 100)
1. Comprador paga R$ 100 via PIX.
2. Mercado Pago deduz a taxa: R$ 100 × 0,99% = **R$ 0,99**.
3. Restam R$ 99,01.
4. Nossa comissão de 5%: **R$ 5,00**.
5. Marcenaria vendedora recebe: 100 − 0,99 − 5,00 = **R$ 94,01**.

### 4.5 Pontos de atenção
- **Estorno**: no split 1:1, se precisarmos estornar tudo e o vendedor não tiver saldo, nossa plataforma arca primeiro com a parte do reembolso.
- **Compatibilidade**: o split só funciona com Checkout Pro, Checkout Transparente e Checkout Bricks.

## 5. Outras Opções Além do Mercado Pago

### Asaas
- **Como funciona**: split via API, com criação de "subconta" para cada vendedor.
- **Pontos fortes**: modelo de subcontas muito claro para conciliação financeira; bom para PIX e boleto; empresa brasileira.
- **Pontos fracos**: split é funcionalidade exclusiva de API (não configurável no painel); exige criar subconta para cada vendedor, o que adiciona etapas de onboarding.

### Pagar.me
- **Como funciona**: conceito de `recipient` para gerenciar vendedores, com saques automáticos.
- **Pontos fortes**: muito forte em cartão de crédito e antifraude; adequado para marketplaces.
- **Pontos fracos**: desde 2024 o KYC para vendedores ficou mais rigoroso (exige CNPJ, documentos do responsável etc.), aumentando o atrito no cadastro.

### Stripe
- **Como funciona**: split via `application_fee`.
- **Pontos fortes**: excelente para operação internacional; documentação de altíssima qualidade.
- **Pontos fracos**: aprovação para PIX no Brasil é restrita (basicamente por convite); menos flexível que as soluções locais para o mercado brasileiro.

## 6. Por que o Mercado Pago se Sobressai

1. **Custo mais baixo no PIX**: 0,99% é uma das taxas mais competitivas do mercado — e PIX tende a ser o meio principal no nosso público (marcenarias).
2. **Split sem taxa adicional**: o split em si é gratuito; pagamos apenas a taxa normal de processamento.
3. **Ecossistema maduro e completo**: suporta PIX, boleto e cartão em um só lugar, com solução de split consolidada e amplamente documentada.
4. **Onboarding mais leve**: o vendedor só precisa ter conta no Mercado Pago e autorizar via OAuth — sem criar subconta nem enviar documentação extra para a nossa plataforma (diferente do Asaas e Pagar.me).
5. **Liquidação imediata no PIX**: o vendedor recebe rápido, o que é um argumento de venda forte para atrair marcenarias.
6. **Marca conhecida**: a confiança do vendedor no Mercado Pago reduz a resistência ao cadastro.

**Ressalva honesta**: o Mercado Pago não é imbatível em todos os cenários. Se no futuro nosso volume migrar para cartão de crédito com necessidade forte de antifraude, o Pagar.me pode ser mais interessante; se precisarmos de conciliação financeira muito granular, o Asaas pode ganhar. Mas, para o estágio atual (PIX como meio principal, onboarding leve, custo baixo), o Mercado Pago é a escolha mais equilibrada.

---

**Sugestão de próximos passos**: validar com os sócios o volume esperado de transações via PIX vs. cartão, e então criar a conta de vendedor da plataforma no Mercado Pago para iniciar a integração em ambiente de testes (sandbox).
