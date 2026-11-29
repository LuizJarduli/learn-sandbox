# Service Bus vs Event Grid vs Event Hubs

Uma das decisões mais cobradas em `AZ-204` / `AZ-305` é escolher a mensageria certa:

| Serviço | Papel Semântico | Capacidade Chave |
|---|---|---|
| **Service Bus** | **Mensagens / Comandos** | Pull com broker, Sessions FIFO, Dead-Letter Queue, detecção de duplicidade |
| **Event Grid** | **Eventos Discretos** | Pub/sub serverless push, eventos nativos do Azure (`BlobCreated`), filtros |
| **Event Hubs** | **Telemetria / Streams** | Log particionado append-only (compatível com Kafka), milhões de eventos/s, replay por offset |

Escolha o serviço correto para os três cenários.
