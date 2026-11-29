# Service Bus vs Event Grid vs Event Hubs

One of the highest-leverage architecture skills in Azure (`AZ-204` / `AZ-305`) is picking the right async backbone:

| Service | Semantic Role | Key Capability |
|---|---|---|
| **Service Bus** | **Messages / Commands** | Brokered pull, FIFO Sessions, Dead-Letter Queue, duplicate detection, transactional workflows |
| **Event Grid** | **Discrete Events** | Serverless push pub/sub, native Azure resource events (`BlobCreated`), filtered routing |
| **Event Hubs** | **Telemetry / Streams** | Partitioned append-only log (Kafka protocol), millions of events/sec, consumer-offset replay |

Pick the right messaging service for the three workloads.
