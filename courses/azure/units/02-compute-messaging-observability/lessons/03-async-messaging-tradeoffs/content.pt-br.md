# Service Bus vs Event Grid vs Event Hubs

## 1. Por Que Isso Importa em um Time Real

Escolher o broker assíncrono errado não é uma simples troca de SDK — essa decisão define os modos de falha, as garantias de entrega e a fatura mensal do sistema no Azure. Colocar comandos financeiros como `ChargePayment` em um roteador leve de eventos faz você perder ordenação FIFO por pedido, detecção de duplicidade e reprocessamento transacional via Dead-Letter Queue. Já empurrar 200.000 leituras/segundo de sensores IoT em uma fila transacional estoura limites de throttling e explode o custo. Arquitetos sênior separam o tráfego assíncrono em três categorias antes de escolher o serviço: **Comandos (trabalho a executar)**, **Eventos Discretos (fatos que aconteceram)** e **Streams de Eventos (logs contínuos de altíssima vazão)**.

## 2. Conceito, Arquitetura e Trade-Offs na Prática

Veja como as mensagens fluem de formas bem diferentes nos três principais serviços de mensageria do Azure:

```text
1) COMANDOS / TRANSAÇÕES (Pull + Peek-Lock + Sessions FIFO + DLQ)
   API de Pedidos ──► [ Service Bus Queue / Topic ] ──► Worker de Pagamento
                        • SessionId = OrderId (FIFO)     • Complete / Abandon
                        • Detecção de duplicidade        • Dead-Letter Queue (DLQ)

2) EVENTOS DISCRETOS (Push Serverless + Filtros de Tópico)
   Blob Storage ──► [ Event Grid System Topic ] ══push══► Azure Function de NF-e
   (BlobCreated)      • Filtro por sufixo/tipo             • Zero polling

3) STREAMS DE TELEMETRIA (Log Particionado + Replay por Múltiplos Consumidores)
   50k Sensores IoT ──► [ Event Hubs (Partições, retenção 7d) ]
                          ├── Consumer Group A (Stream Analytics, offset #98120)
                          └── Consumer Group B (Archiver Data Lake, offset #44010)
```

### Matriz de Decisão: Service Bus vs Event Grid vs Event Hubs

| Critério | Azure Service Bus | Azure Event Grid | Azure Event Hubs |
|---|---|---|---|
| **Papel principal** | **Comandos** corporativos e fluxos transacionais | **Eventos discretos** reativos (notificações de mudança de estado) | **Streaming de eventos** de alta vazão e IoT (compatível com Kafka) |
| **Modelo de entrega** | **Pull** (consumidores concorrentes com Peek-Lock) | **Push** (HTTP/webhook, Functions, Service Bus, Storage Queue) | **Pull particionado** (cada consumidor controla seu próprio offset) |
| **Ordenação** | **FIFO** estrito via **Sessions** (`SessionId`, ex.: `OrderId`) | Melhor esforço (não serve para fluxos estritamente ordenados) | Ordenado **dentro de cada partição** pela partition key |
| **Replay e retenção** | Mensagem removida no `Complete`; falhas vão para a **DLQ** | Janela curta de retry (até 24h) + dead-letter opcional em Blob | **Replay por offset** durante toda a janela de retenção (1–90 dias) |
| **Detecção de duplicidade** | Nativa (janela por `MessageId` no Standard/Premium) | Consumidor precisa ser idempotente | Consumidor trata deduplicação / checkpoint |
| **Perfil de vazão** | Milhares de mensagens críticas/segundo | Milhões de notificações leves/segundo | **Milhões de eventos/segundo** (ingestão particionada) |

### Três Recursos que Você Precisa Dominar

- **Service Bus Sessions e Peek-Lock:** No modo `PeekLock`, o Service Bus oculta temporariamente a mensagem enquanto o worker a processa. `Complete` confirma e remove; uma falha devolve a mensagem para retry; estourar `MaxDeliveryCount` move o item com segurança para a **Dead-Letter Queue (DLQ)** para análise e reprocessamento. Habilitar **Sessions** garante que todas as mensagens com o mesmo `SessionId` (como `OrderId`) sejam processadas em ordem FIFO estrita.
- **Publicadores Nativos do Event Grid:** Serviços como Blob Storage (`Microsoft.Storage.BlobCreated`), Resource Groups e Container Registry publicam nativamente em System Topics do Event Grid. Assinantes recebem notificações push instantâneas com filtros no servidor (ex.: sufixo `.pdf`), eliminando polling.
- **Consumer Groups do Event Hubs:** Diferente de uma fila onde um consumidor apaga a mensagem para os demais, o Event Hubs mantém um log particionado imutável. Múltiplos **Consumer Groups** independentes (analytics em tempo real, arquivamento frio, pipelines de ML) leem e reprocessam o mesmo stream no próprio ritmo.

### Comparação Concreta de Contrato e Payload

Repare como cada broker molda o contrato enviado pelo produtor:

```csharp
// Comando no Service Bus: SessionId (FIFO) + MessageId (detecção de duplicidade)
var msg = new ServiceBusMessage(BinaryData.FromObjectAsJson(new ChargePayment(orderId, amount)))
{
    SessionId = orderId.ToString(),   // FIFO estrito por pedido
    MessageId = $"charge-{orderId}"   // Deduplicado dentro da janela configurada
};
await sender.SendMessageAsync(msg);
```

```json
// Notificação discreta do Event Grid: apenas o ponteiro, NUNCA o PDF inteiro
{
  "eventType": "Microsoft.Storage.BlobCreated",
  "subject": "/blobServices/default/containers/invoices/blobs/2026/inv-9012.pdf",
  "data": { "url": "https://stinvoices.blob.core.windows.net/invoices/2026/inv-9012.pdf" }
}
```

## 3. Atenção de Sênior: Usar Event Grid Como Fila de Comandos

> **Armadilha de Produção:** Um erro comum em arquiteturas serverless é trafegar comandos transacionais críticos (como `ChargePayment` ou `ReserveInventory`) apenas pelo **Event Grid** por parecer mais simples de plugar em uma Azure Function. O Event Grid é um *roteador de notificações*, não uma fila transacional — ele não oferece Sessions FIFO por `OrderId`, detecção nativa de duplicidade nem controle interativo de Peek-Lock com DLQ.
>
> ```text
> ❌ Evite (Tratamento frágil de comandos):
>    Checkout API ──► Event Grid ──► Function ChargePayment
>    (Sem FIFO por OrderId, sem detecção de duplicidade, difícil inspecionar e reenviar falhas)
>
> ✅ Prefira (Fila transacional de comandos):
>    Checkout API ──► Service Bus Queue (Sessions=OrderId, DuplicateDetection, DLQ) ──► Worker
>    (FIFO garantido por pedido, retries seguros com Peek-Lock e replay nativo pela DLQ)
> ```
> *(Dica: combine **Event Grid -> Service Bus** quando quiser capturar um evento nativo como `BlobCreated` via push e enfileirá-lo com controle de vazão e DLQ para workers processarem.)*

## 4. Tour Guiado pelos Cenários

No painel à direita, você vai associar **três cenários reais de mensageria** ao serviço correto do Azure:

1. **Cenário 1 — Comandos `ChargePayment` no E-commerce:** Testa se você escolhe o broker preparado para Sessions FIFO por `OrderId`, detecção de duplicidade e DLQ nativa.
2. **Cenário 2 — Disparo Imediato ao Enviar PDF no Blob Storage:** Testa roteamento reativo via push para acionar uma Azure Function assim que ocorre `BlobCreated`, sem polling.
3. **Cenário 3 — 200.000 Eventos/s de IoT com Replay de 7 Dias:** Testa streaming particionado de altíssima vazão com múltiplos consumidores independentes de analytics.

## 5. Sua Missão Guiada

1. Classifique cada cenário primeiro como **Comando Transacional**, **Evento Discreto de Domínio/Cloud** ou **Stream de Telemetria de Alta Vazão**.
2. Procure as pistas decisivas no enunciado: **Sessions FIFO + DLQ**, **push imediato sem polling** ou **centenas de milhares de eventos/s + replay em janela de dias**.
3. Envie suas respostas nos três cenários e revise as explicações para fixar com precisão a fronteira entre Service Bus, Event Grid e Event Hubs.
