# Guia de Referência: Service Bus vs Event Grid vs Event Hubs

## 1. Tabela Comparativa dos Serviços de Mensageria

| Critério | Azure Service Bus | Azure Event Grid | Azure Event Hubs |
|---|---|---|---|
| **Categoria** | Broker transacional de mensagens (Queues e Topics) | Roteador serverless de eventos discretos (Pub/Sub) | Log particionado append-only para streaming (compatível Kafka) |
| **Modelo de entrega** | **Pull** (consumidores concorrentes via `PeekLock`) | **Push** (webhooks HTTPS, Functions, Service Bus, Queues) | **Pull particionado** (consumidores controlam checkpoints/offsets) |
| **Tamanho máximo** | 256 KB (`Standard`) / até 100 MB (`Premium`) | 1 MB por evento (envie ponteiros, não blobs inteiros) | 1 MB (`Standard`) / até 20 MB (`Premium`/`Dedicated`) |
| **Ordenação** | **FIFO** estrito via **Sessions** (`SessionId`) | Não garantida | Ordenado **por partição** (via `PartitionKey`) |
| **Retenção e replay** | Apagada no `Complete`; falhas vão para a **DLQ** | Retry de até 24h + dead-letter opcional em Blob | Retenção de **1–90 dias**; **replay por offset** multi-consumidor |
| **Detecção de duplicidade** | Nativa (janela por `MessageId` no Standard/Premium) | Nenhuma (assinantes devem ser idempotentes) | Nenhuma nativa (deduplicação/checkpoint no consumidor) |
| **Teto de vazão** | Milhares de msgs/s (`Premium` escala Messaging Units) | Milhões de eventos/s por tópico | **Milhões de eventos/s** (Throughput/Processing Units) |

## 2. Matriz de SKUs e Recursos

| Serviço | Pegadinhas de Tier | Recursos Críticos |
|---|---|---|
| **Service Bus** | O tier `Basic` tem **apenas Queues** — sem Topics/Subscriptions, sem Sessions e sem Detecção de Duplicidade | `Standard` (capacidade compartilhada, Topics/Sessions/DLQ); `Premium` (VNet/Private Endpoints, CPU/RAM dedicadas, msgs até 100 MB) |
| **Event Grid** | System Topics emitem eventos nativos do Azure (`BlobCreated`); Custom Topics trafegam eventos de domínio | Filtros no servidor (`subjectBeginsWith`, `subjectEndsWith`, `includedEventTypes`) + schema **CloudEvents v1.0** |
| **Event Hubs** | Partições não podem ser reduzidas depois no Standard; máx. leitores simultâneos por Consumer Group = nº de partições | **Consumer Groups** independentes (`$Default`, `analytics`, `archiver`) + **Capture** direto para Blob/ADLS |

## 3. Snippets Prontos para Copiar

### Produtor Service Bus com Session FIFO e Deduplicação (C#)

```csharp
// NuGet: Azure.Messaging.ServiceBus
var sender = serviceBusClient.CreateSender("billing-commands");
var message = new ServiceBusMessage(BinaryData.FromObjectAsJson(command))
{
    SessionId = command.AccountId,                 // Garante FIFO estrito por AccountId
    MessageId = $"invoice-{command.InvoiceId}",    // Deduplicado na janela RequiresDuplicateDetection
    ContentType = "application/json"
};
await sender.SendMessageAsync(message);
```

### Filtro de Assinatura Event Grid Roteando para Service Bus (Bicep)

```bicep
resource blobSub 'Microsoft.EventGrid/systemTopics/eventSubscriptions@2023-12-15-preview' = {
  parent: storageSystemTopic
  name: 'sub-media-transcode'
  properties: {
    destination: {
      endpointType: 'ServiceBusQueue' // Absorve rajadas push com segurança no Service Bus
      properties: { resourceId: transcodeQueue.id }
    }
    filter: {
      includedEventTypes: ['Microsoft.Storage.BlobCreated']
      subjectEndsWith: '.mp4'
    }
  }
}
```

### Lote Particionado no Event Hubs (C#)

```csharp
// NuGet: Azure.Messaging.EventHubs
await using var producer = new EventHubProducerClient(fullyQualifiedNamespace, "telemetry-stream", credential);
using EventDataBatch batch = await producer.CreateBatchAsync(new CreateBatchOptions { PartitionKey = sensorId });
batch.TryAdd(new EventData(BinaryData.FromObjectAsJson(reading)));
await producer.SendAsync(batch);
```

## 4. Armadilhas de Produção e Confiabilidade

- **Expiração de lock em consumidores lentos:** O `LockDuration` padrão é de 1 minuto (máx. 5 min). Se o worker demorar mais sem renovar o lock (`MaxAutoLockRenewalDuration`), outro consumidor processará a mesma mensagem em paralelo.
- **Dead-Letter Queue (DLQ) sem monitoramento:** Mensagens com falha acumulam em `$DeadLetterQueue` em silêncio. Configure alertas no Azure Monitor para `DeadletteredMessages > 0` e tenha rotina de inspeção/replay.
- **Event Grid não é barramento transacional de comandos:** Nunca confie apenas no Event Grid para comandos financeiros ordenados; combine **Event Grid -> Service Bus** para unir captura push com FIFO/DLQ.
- **Partições quentes no Event Hubs:** Usar uma `PartitionKey` de baixa cardinalidade (como `countryCode`) satura uma única partição enquanto outras ficam ociosas. Prefira chaves de alta cardinalidade (`deviceId` ou hash de `tenantId`).
