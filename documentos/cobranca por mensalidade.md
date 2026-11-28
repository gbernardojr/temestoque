**Conclusão: mudar para "apenas mensalidade, sem comissão, sem envolvimento com pagamentos e entregas" parece simples, mas na verdade apresenta riscos extremamente elevados.** Para o seu negócio de marcenaria B2B, fazer isso transforma o aplicativo de "infraestrutura de transações" em uma "vitrine de classificados", mas você ainda precisa arcar com os custos de aquisição de usuários e operação. Mais crucial ainda: uma vez que surgirem disputas entre comprador e vendedor (produto não entregue, qualidade inconsistente), a proteção jurídica que você tinha como "plataforma intermediária" desaparecerá, podendo até mesmo ser responsabilizado solidariamente por ter "negado responsabilidade" .

### 💰 Por que "apenas mensalidade" é muito arriscado?

**1. A lógica de lucro não se sustenta (especialmente no início)**
Você está fazendo um marketplace vertical B2B de nicho. O número de marcenarias que pode cobrar é limitado. Se cobrar apenas uma mensalidade fixa (por exemplo, 99 reais/mês), no início com poucos usuários, a receita pode não ser suficiente nem para pagar o servidor. O modelo de comissão é "só ganha quando há transação", o que é mais fácil de aceitar para os usuários e mais sustentável para você no início .

**2. O risco jurídico aumenta drasticamente (o ponto mais fatal)**
A jurisprudência brasileira (STJ) é muito clara sobre a responsabilidade de plataformas:
*   **Cenário A (você faz split, cobra comissão, intermedeia o pagamento)**: Você é "intermediário", assume responsabilidade solidária pela transação, mas também tem controle sobre o fluxo de fundos, e em caso de disputa pode congelar o pagamento para proteger o comprador .
*   **Cenário B (você só cobra mensalidade, não intermedeia o pagamento, deixa comprador e vendedor negociarem por conta própria)**: Se o comprador for enganado (transferir dinheiro via Pix e o vendedor não entregar), e você **não tomou medidas efetivas de advertência ou bloqueio** no chat ou no fluxo de transação, os tribunais podem considerar que você "falhou no dever de cuidado" ou até mesmo que você "lucrou com a intermediação" (mesmo sendo mensalidade), responsabilizando-o solidariamente .
*   **Única saída**: Você precisa provar que é apenas uma "vitrine de classificados", que **bloqueou ativamente** todas as informações de contato e transferências externas, que a transação ocorreu completamente fora da plataforma, e que você não tem controle sobre o fluxo de fundos. Mas assim, por que os usuários pagariam mensalidade? Eles só podem usar a plataforma para navegar e depois negociar no WhatsApp—o valor da sua plataforma é reduzido a zero.

**3. O modelo de mensalidade já foi comprovado como tendo barreiras de entrada extremamente altas**
A plataforma de delivery brasileira "Pigz" adota o modelo de mensalidade (79 a 399 reais), mas eles já possuem uma base local pesada e recursos de operação offline. Para o seu aplicativo vertical de nicho B2B, convencer uma marcenaria a pagar mensalidade antes de ver resultados é muito mais difícil do que "só cobrar quando houver transação" .

### ⚖️ Comparação dos dois modelos

| Dimensão | Modelo de comissão + split (recomendado) | Apenas mensalidade + não envolvimento com transações |
| :--- | :--- | :--- |
| **Fonte de receita** | Só ganha dinheiro quando há transação, fácil de convencer usuários | Receita fixa, mas aquisição de usuários extremamente difícil |
| **Custo técnico** | Precisa integrar API de split (Mercado Pago, etc.) | Não precisa integrar pagamentos, custo de desenvolvimento baixo |
| **Risco jurídico** | Médio (como intermediário você tem responsabilidade, mas tem meios de controle) | **Alto** (se golpes "por fora" acontecerem na sua plataforma, você pode ser processado junto) |
| **Controle sobre o comportamento do usuário** | Forte (fluxo de fundos passa pela plataforma, pode congelar em disputas) | Fraco (usuários trocam contato e fogem, você não tem como controlar) |
| **Valor para o usuário** | Resolve confiança + pagamento + disputas, alto valor | Apenas informações, usuários podem encontrar no grupo de WhatsApp |

### 💡 Minha sugestão para você

**Não abandone a comissão. Mas você pode fazer um design "híbrido leve":**
1.  **Cobrança obrigatória de comissão sobre transações (5%)**: Este é o seu modelo de negócio principal, use split do Mercado Pago para automatizar, sem necessidade de operação manual.
2.  **Mensalidade como opção para "reduzir comissão" (opcional)**: Por exemplo, se a marcenaria pagar 49 reais/mês, a comissão cai para 3%. Isso atrai aqueles vendedores de alto volume, e mantém baixa a barreira de entrada para vendedores de baixo volume .
3.  **Envolva-se com pagamentos e entregas, mas não faça demais**: O pagamento deve ser feito através da sua plataforma (split), a entrega você pode apenas fornecer "recomendações de logística" ou "modelo de contrato", mas o fluxo de fundos você deve controlar.

**Se você insistir em considerar "apenas mensalidade"**, você deve pelo menos fazer o seguinte para reduzir riscos:
*   Na página de chat e transação, exibir **avisos vermelhos em destaque**: "Não transfira dinheiro por fora, a plataforma não se responsabiliza por disputas fora da plataforma".
*   No chat, **bloquear ativamente** o envio de palavras-chave como "Pix", "WhatsApp", "telefone".
*   Fazer verificação KYC completa de comprador e vendedor (CNPJ, endereço), garantir que ambos são empresas reais, para que em caso de disputa você possa fornecer "identidade real" como defesa.

Caso contrário, aquele "mensalidade" que você cobra pode não ser suficiente para pagar o advogado em uma ação judicial.
