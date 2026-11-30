# Service Bus vs Event Grid vs Event Hubs

## 1. Why This Matters on a Real Team

Choosing the wrong asynchronous broker is not a minor SDK swap—it shapes your system's failure modes, delivery guarantees, and monthly Azure bill. Put financial commands like `ChargePayment` on a lightweight event router and you lose strict per-order FIFO sequencing, duplicate detection, and transactional dead-letter replay. Push 200,000 IoT sensor readings per second into a transactional message queue and you hit throttling limits and ballooning costs. Senior architects separate async traffic into three distinct primitives before picking a service: **Commands (work to execute)**, **Discrete Events (facts that happened)**, and **Event Streams (high-volume append-only logs)**.

## 2. Concept, Architecture & Trade-Off Walkthrough

Visualize how messages flow differently across Azure's three core messaging services:

```text
1) COMMANDS / TRANSACTIONS (Pull + Peek-Lock + FIFO Sessions + DLQ)
   Orders API ──► [ Service Bus Queue / Topic ] ──► Payment Worker
                    • SessionId = OrderId (FIFO)     • Complete / Abandon
                    • Duplicate detection            • Dead-Letter Queue (DLQ)

2) DISCRETE EVENTS (Serverless Push + Topic Filtering)
   Blob Storage ──► [ Event Grid System Topic ] ══push══► Invoice Azure Function
   (BlobCreated)      • Filter by subject/type             • Zero polling

3) TELEMETRY STREAMS (Partitioned Append-Only Log + Multi-Consumer Replay)
   50k IoT Sensors ──► [ Event Hubs (Partitions, 7d retention) ]
                         ├── Consumer Group A (Stream Analytics, offset #98120)
                         └── Consumer Group B (Data Lake Archiver, offset #44010)
```

### Decision Matrix: Service Bus vs Event Grid vs Event Hubs

| Dimension | Azure Service Bus | Azure Event Grid | Azure Event Hubs |
|---|---|---|---|
| **Primary role** | Enterprise **commands** & transactional workflows | Reactive **discrete events** (state-change notifications) | Big-data & IoT **event streaming** (Kafka-compatible) |
| **Delivery model** | **Pull** (competing consumers with Peek-Lock) | **Push** (HTTP/webhook, Functions, Service Bus, Storage Queue) | **Partitioned pull** (consumers track their own offset) |
| **Ordering** | Strict **FIFO** via **Sessions** (`SessionId`, e.g., `OrderId`) | Best-effort (not designed for strict ordered workflows) | Ordered **within each partition** by partition key |
| **Replay & retention** | Message removed once completed; failed items move to **DLQ** | Short retry window (up to 24h) + optional dead-letter blob | **Offset-based replay** across retention window (1–90 days) |
| **Duplicate detection** | Built-in (`MessageId` time window on Standard/Premium) | Consumer must be idempotent | Consumer handles deduplication / checkpointing |
| **Throughput profile** | Thousands of high-value msgs/sec | Millions of lightweight notifications/sec | **Millions of telemetry events/sec** (partitioned ingestion) |

### Three Capabilities You Must Know Cold

- **Service Bus Sessions & Peek-Lock:** When a worker receives a message under `PeekLock`, Service Bus hides it temporarily while the worker processes it. Calling `Complete` removes it; crashing returns it for retry; exceeding `MaxDeliveryCount` moves it safely into the **Dead-Letter Queue (DLQ)** for inspection and replay. Enabling **Sessions** pins all messages sharing a `SessionId` (like `OrderId`) to one consumer at a time for guaranteed FIFO ordering.
- **Event Grid Native Publishers:** Azure services like Blob Storage (`Microsoft.Storage.BlobCreated`), Resource Groups, and Container Registry publish directly to Event Grid System Topics. Subscribers receive instant push invocations with server-side filters (e.g., suffix `.pdf`)—no polling loops required.
- **Event Hubs Consumer Groups:** Unlike a queue where one consumer deletes a message for everyone else, Event Hubs keeps an immutable partitioned log. Multiple independent **Consumer Groups** (real-time fraud alerts, cold archival, ML feature pipelines) read and replay the exact same stream at their own pace.

### Concrete Payload & Delivery Pattern Comparison

Notice how each broker shapes the contract your producer writes:

```csharp
// Service Bus command: explicit SessionId (FIFO) + MessageId (duplicate detection)
var msg = new ServiceBusMessage(BinaryData.FromObjectAsJson(new ChargePayment(orderId, amount)))
{
    SessionId = orderId.ToString(),   // Strict FIFO per order
    MessageId = $"charge-{orderId}"   // Deduplicated within the detection window
};
await sender.SendMessageAsync(msg);
```

```json
// Event Grid discrete notification: tiny pointer, NOT the whole PDF payload
{
  "eventType": "Microsoft.Storage.BlobCreated",
  "subject": "/blobServices/default/containers/invoices/blobs/2026/inv-9012.pdf",
  "data": { "url": "https://stinvoices.blob.core.windows.net/invoices/2026/inv-9012.pdf" }
}
```

## 3. Senior Watch-Out: Treating Event Grid as a Command Queue

> **Production Gotcha:** A frequent mistake in serverless designs is sending critical transactional commands (like `ChargePayment` or `ReserveInventory`) over **Event Grid** alone because it feels simpler to wire into Azure Functions. Event Grid is a *notification router*, not a transactional queue—it does not provide FIFO sessions per `OrderId`, built-in duplicate detection, or interactive Peek-Lock dead-letter management.
>
> ```text
> ❌ Avoid (Fragile command handling):
>    Checkout API ──► Event Grid ──► ChargePayment Function
>    (No FIFO per OrderId, no duplicate detection, hard to inspect/requeue poison messages)
>
> ✅ Prefer (Transactional command queue):
>    Checkout API ──► Service Bus Queue (Sessions=OrderId, DuplicateDetection, DLQ) ──► Worker
>    (Guaranteed per-order FIFO, safe Peek-Lock retries, first-class DLQ replay)
> ```
> *(Tip: Use **Event Grid -> Service Bus** together when you want Event Grid to capture a cloud event like `BlobCreated` and buffer it reliably in Service Bus for controlled worker processing.)*

## 4. Guided Tour of the Scenarios

On the right pane, you will match **three real-world messaging workloads** to the right Azure broker:

1. **Scenario 1 — `ChargePayment` E-Commerce Commands:** Tests whether you identify the broker built for per-`OrderId` FIFO sessions, duplicate detection, and first-class DLQ handling.
2. **Scenario 2 — Instant Blob Storage PDF Trigger:** Tests reactive push routing when an Azure Function needs to fire immediately upon `BlobCreated` without polling.
3. **Scenario 3 — 200,000 Events/Sec IoT Telemetry with 7-Day Replay:** Tests partitioned high-throughput streaming with multiple independent downstream analytics consumers.

## 5. Your Guided Mission

1. Classify each scenario first as a **Transactional Command**, a **Discrete Cloud Event**, or a **High-Throughput Telemetry Stream**.
2. Check the deciding clues in the prompt: **FIFO Sessions + DLQ**, **instant push without polling**, or **hundreds of thousands of events/sec + multi-day replay**.
3. Submit your answers across all three scenarios and read the explanations to cement the Service Bus / Event Grid / Event Hubs boundaries.
