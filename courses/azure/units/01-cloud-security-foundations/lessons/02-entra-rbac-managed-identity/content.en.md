# Entra ID, RBAC & Managed Identity

## 1. Why This Matters on a Real Team

Static secrets—Storage connection strings, SAS tokens, and database passwords stored in environment variables—are one of the most common sources of both security breaches and 3 AM production outages when someone forgets to rotate an expiring key. Modern Azure engineering eliminates static secrets by giving every cloud workload its own **Microsoft Entra ID** identity (**Managed Identity**) paired with **least-privilege RBAC** scoped strictly to the data it actually needs.

---

## 2. Concept & Architecture Walkthrough

### How Managed Identity Works (Zero Secrets in Config)

When your `.NET` app uses `DefaultAzureCredential` (`Azure.Identity`), it never reads a password from `appsettings.json` or Git. Inside Azure, the SDK talks to a local identity endpoint (IMDS) that automatically mints short-lived OAuth tokens from **Entra ID** and refreshes them before expiry:

```text
+----------------------------------+       1. Request token       +---------------------------+
| Azure Container App (.NET)       | ---------------------------> | Local Managed Identity    |
| new DefaultAzureCredential()     | <--------------------------- | Endpoint (IMDS / Identity)|
+----------------------------------+     4. Short-lived JWT       +-------------+-------------+
                 |                                                              |
                 | 5. HTTPS + Bearer JWT                         2. Authenticate| 3. Issue OAuth
                 v                                                  workload    |    token
+----------------------------------+                              +-------------v-------------+
| Azure Storage Account            | <--- validates RBAC role --- | Microsoft Entra ID        |
| (Storage Blob Data Reader)       |      on data-plane call      | (Identity Provider)       |
+----------------------------------+                              +---------------------------+
```

```csharp
// Zero connection strings, zero SAS keys, zero secret rotation outages!
var credential = new DefaultAzureCredential();
var blobClient = new BlobServiceClient(
    new Uri("https://stordersprod01.blob.core.windows.net"),
    credential);
```

Locally on your laptop, `DefaultAzureCredential` seamlessly falls back to your `az login` session; in Azure, it switches to Managed Identity with **zero code changes**.

### Control Plane vs. Data Plane (The #1 RBAC Distinction)

Azure separates **managing a resource** from **reading/writing the data inside it**:

| Plane | What It Controls | Example Roles | Can Read Blobs via `DefaultAzureCredential`? |
|---|---|---|---|
| **Control Plane** | Creating, scaling, reconfiguring, or deleting Azure resources via ARM | `Owner`, `Contributor`, `Reader` | **No!** (`Contributor` can delete the Storage Account, yet still gets `403` reading a blob via Entra ID!) |
| **Data Plane** | Reading or writing actual application data (blobs, secrets, queue messages) | `Storage Blob Data Reader`, `Storage Blob Data Contributor`, `Key Vault Secrets User`, `Azure Service Bus Data Sender` | **Yes** — with zero permission to modify or delete the Azure resource itself |

> Remember: `Contributor` also **cannot** assign RBAC roles (only `Owner` or `User Access Administrator` can manage role assignments).

### System-Assigned vs. User-Assigned Managed Identity

| Dimension | System-Assigned Managed Identity | User-Assigned Managed Identity (`Microsoft.ManagedIdentity/userAssignedIdentities`) |
|---|---|---|
| **Lifecycle** | Tied 1:1 to a single resource; deleted automatically when that resource is deleted | Independent Azure resource; survives compute recreation |
| **Sharing** | Cannot be shared across multiple apps | Can be attached to **4+ worker microservices** needing identical permissions |
| **IaC / Bicep Wiring** | Compute resource must be created first, which can cause circular RBAC dependencies | Can be created and granted RBAC **before** the Container Apps or VMs even exist |

---

## 3. Senior Watch-Out (Production Gotcha)

> **Assigning `Contributor` at the Resource Group Scope to an App**
> When an app gets `403 AuthorizationPermissionMismatch` reading blobs via Managed Identity, juniors often panic and grant `Contributor` on the Resource Group. That fails twice: it violates least privilege (the app can now delete every resource in the RG!) AND it still does **not** grant Entra ID blob data-plane reads.
>
> ```bash
> # ❌ Avoid: overly broad control-plane role that doesn't even grant Entra blob reads
> az role assignment create --assignee $PRINCIPAL_ID \
>   --role "Contributor" \
>   --scope "/subscriptions/$SUB/resourceGroups/rg-orders-prod"
>
> # ✅ Prefer: exact data-plane role scoped directly to the Storage Account (or container)
> az role assignment create --assignee $PRINCIPAL_ID \
>   --role "Storage Blob Data Reader" \
>   --scope "/subscriptions/$SUB/resourceGroups/rg-orders-prod/providers/Microsoft.Storage/storageAccounts/stordersprod01"
> ```

---

## 4. Guided Tour of the Identity Scenarios

On the right, you have **3 identity and RBAC scenarios** testing the decisions backend and cloud engineers make daily:
1. **Least-Privilege Blob Access:** Picking the exact RBAC role and scope for a Container App reading blobs via `DefaultAzureCredential`.
2. **Choosing the Right Managed Identity Type:** Deciding between System-Assigned and User-Assigned MI for 4 shared worker microservices wired in Bicep.
3. **Why Secretless Auth Works:** Explaining how `DefaultAzureCredential` removes secret-rotation failures in production.

---

## 5. Your Guided Mission

Solve the three scenarios by applying the Entra ID & RBAC principles above:

1. For **Question 1**, separate **Control Plane** (`Contributor`/`Owner`) from **Data Plane** (`Storage Blob Data Reader`) and pick the narrowest scope.
2. For **Question 2**, match the requirement (shared across 4 workers + pre-authorized in Bicep before compute exists) to the right Managed Identity lifecycle model.
3. For **Question 3**, trace the Managed Identity token flow to explain why static keys and rotation outages disappear.
4. Submit your answers and verify each rationale before advancing to Azure networking.
