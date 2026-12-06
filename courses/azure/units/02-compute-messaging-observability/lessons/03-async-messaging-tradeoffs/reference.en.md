# Reference Digest: Service Bus vs Event Grid vs Event Hubs

## 1. Messaging Services Comparison Table

| Dimension | Azure Service Bus | Azure Event Grid | Azure Event Hubs |
|---|---|---|---|
| **Category** | Transactional message broker (Queues & Topics) | Serverless discrete event router (Pub/Sub) | Partitioned append-only streaming log (Kafka-compatible) |
| **Delivery model** | **Pull** (competing consumers via `PeekLock`) | **Push** (HTTPS webhooks, Functions, Service Bus, Queues) | **Partitioned pull** (consumers track checkpoints/offsets) |
| **Max payload size** | 256 KB (`Standard`) / up to 100 MB (`Premium`) | 1 MB per event (send pointers, not blobs) | 1 MB (`Standard`) / up to 20 MB (`Premium`/`Dedicated`) |
| **Ordering** | Strict **FIFO** via **Sessions** (`SessionId`) | Not guaranteed | Ordered **per partition** (via `PartitionKey`) |
| **Retention & replay** | Deleted on `Complete`; poison items move to **DLQ** | Up to 24h retry + optional Blob dead-letter | **1–90 days** retention; multi-consumer **offset replay** |
| **Duplicate detection** | Built-in (`MessageId` window on Standard/Premium) | None (subscribers must be idempotent) | None built-in (consumer checkpoint/dedupe) |
| **Scale ceiling** | Thousands of msgs/sec (`Premium` scales Messaging Units) | Millions of events/sec per topic | **Millions of events/sec** (Throughput/Processing Units) |

## 2. SKU & Feature Matrix

| Service | Tier Gotchas | Critical Features to Know |
|---|---|---|
| **Service Bus** | `Basic` has **Queues only**—no Topics/Subscriptions, no Sessions, and no Duplicate Detection | `Standard` (shared capacity, Topics/Sessions/DLQ); `Premium` (VNet/Private Endpoints, predictable CPU/memory, 100 MB messages) |
| **Event Grid** | System Topics emit native Azure events (`BlobCreated`); Custom Topics carry app domain events | Server-side filters (`subjectBeginsWith`, `subjectEndsWith`, `includedEventTypes`) + **CloudEvents v1.0** schema |
| **Event Hubs** | Partitions cannot be shrunk after creation (Standard); max concurrent readers per Consumer Group = partition count | Independent **Consumer Groups** (`$Default`, `analytics`, `archiver`) + **Capture** directly to Blob/ADLS |

## 3. Copy-Pasteable Integration Snippets

### Service Bus Session + Duplicate-Detection Producer (C#)

```csharp
// NuGet: Azure.Messaging.ServiceBus
var sender = serviceBusClient.CreateSender("billing-commands");
var message = new ServiceBusMessage(BinaryData.FromObjectAsJson(command))
{
    SessionId = command.AccountId,                 // Enforces strict FIFO per AccountId
    MessageId = $"invoice-{command.InvoiceId}",    // Deduplicated within RequiresDuplicateDetection window
    ContentType = "application/json"
};
await sender.SendMessageAsync(message);
```

### Event Grid Subscription Filter (Bicep)

```bicep
resource blobSub 'Microsoft.EventGrid/systemTopics/eventSubscriptions@2023-12-15-preview' = {
  parent: storageSystemTopic
  name: 'sub-media-transcode'
  properties: {
    destination: {
      endpointType: 'ServiceBusQueue' // Buffer bursty push events safely into Service Bus
      properties: { resourceId: transcodeQueue.id }
    }
    filter: {
      includedEventTypes: ['Microsoft.Storage.BlobCreated']
      subjectEndsWith: '.mp4'
    }
  }
}
```

### Event Hubs Partitioned Telemetry Batch (C#)

```csharp
// NuGet: Azure.Messaging.EventHubs
await using var producer = new EventHubProducerClient(fullyQualifiedNamespace, "telemetry-stream", credential);
using EventDataBatch batch = await producer.CreateBatchAsync(new CreateBatchOptions { PartitionKey = sensorId });
batch.TryAdd(new EventData(BinaryData.FromObjectAsJson(reading)));
await producer.SendAsync(batch);
```

## 4. Production & Reliability Gotchas

- **Lock expiration on slow Service Bus consumers:** Default `LockDuration` is 1 minute (max 5 min). If a worker takes longer without calling `RenewMessageLockAsync` (or SDK `MaxAutoLockRenewalDuration`), another consumer receives the same message concurrently.
- **Unmonitored Dead-Letter Queues (DLQ):** Poison messages sit in `$DeadLetterQueue` silently until alerted. Configure Azure Monitor alerts on `DeadletteredMessages > 0` and build a replay runbook.
- **Event Grid is not a durable command bus:** Never rely on Event Grid alone for ordered financial commands; pair **Event Grid -> Service Bus** when you want push capture plus FIFO/DLQ backpressure.
- **Event Hubs hot partitions:** Picking a low-cardinality `PartitionKey` (like `countryCode`) throttles a single partition while others sit idle. Use high-cardinality keys (`deviceId` or `tenantId` hash) and right-size partitions upfront.
