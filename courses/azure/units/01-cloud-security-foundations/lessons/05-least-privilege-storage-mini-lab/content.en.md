# Mini-Lab: Least-Privilege Storage + Managed Identity in Bicep

## 1. Why This Matters on a Real Team

Even if you enforce TLS 1.2 and block public blobs, leaving **Storage Account Shared Keys** enabled (`allowSharedKeyAccess: true`) leaves a master backdoor wide open: anyone with `listKeys` permission can bypass Entra ID RBAC completely and read or delete every blob using a static account key. Real cloud security teams combine **three layers in Bicep**—disabling Shared Keys, declaring a **User-Assigned Managed Identity**, and attaching a **resource-scoped data-plane `roleAssignment`**—so your app has zero static secrets and strictly read-only access to one Storage Account.

---

## 2. Concept & Architecture Walkthrough

### How the Three Bicep Resources Wire Together

```text
+-------------------------------------------------------+
| appIdentity                                           |
| Microsoft.ManagedIdentity/userAssignedIdentities      |
| exports -> appIdentity.properties.principalId         |
+---------------------------+---------------------------+
                            |
                            | principalId + principalType: 'ServicePrincipal'
                            v
+-------------------------------------------------------+
| storageReaderAssignment                               |
| Microsoft.Authorization/roleAssignments@2022-04-01    |
|  - scope: storage   (narrowed to THIS Storage ONLY!)  |
|  - name:  guid(storage.id, appIdentity.id, roleId)    |
|  - role:  Storage Blob Data Reader                    |
|           (2a2b9908-6ea1-4ae2-8e65-a410df84e7d1)      |
+---------------------------+---------------------------+
                            |
                            | Grants Entra ID data-plane blob reads ONLY
                            v
+-------------------------------------------------------+
| storage (stsecurearchive01)                           |
|  - Standard_ZRS | TLS1_2 | HTTPS only | No public     |
|  - allowSharedKeyAccess: false  <-- Static keys OFF!  |
+-------------------------------------------------------+
```

### New Bicep Features You Need for RBAC Templates

Building on `param`, `var`, and `resource` from Lessons `03b` and `04`, production RBAC templates introduce five essential Bicep primitives:

1. **`allowSharedKeyAccess: false`**: Disables static Storage Account access keys and key-signed SAS tokens, forcing **100% Entra ID authentication**.
2. **`scope: storage` (Extension Resources)**: Without `scope:`, a `roleAssignment` attaches to the **entire Resource Group**! Adding `scope: storage` binds the permission strictly to that single Storage Account resource.
3. **`guid(storage.id, appIdentity.id, roleId)`**: Azure requires every `roleAssignment` name to be a GUID. `guid(...)` hashes the scope + identity + role ID deterministically so re-running Bicep is idempotent instead of failing with `RoleAssignmentExists`.
4. **`subscriptionResourceId('Microsoft.Authorization/roleDefinitions', roleId)`**: Builds the full ARM resource ID path for an Azure built-in role GUID.
5. **`principalType: 'ServicePrincipal'`**: Explicitly tells ARM the `principalId` belongs to a Managed Identity / Service Principal, preventing Entra ID replication race conditions during fresh deploys.

### Bonus Production Pattern: The `existing` Keyword

When your Bicep module wires RBAC onto a Storage Account or built-in role that was **already created elsewhere**, use the **`existing`** keyword so Bicep references it without re-creating it:

```bicep
// Reference an already-deployed Storage Account or built-in Role Definition:
resource existingStorage 'Microsoft.Storage/storageAccounts@2023-05-01' existing = {
  name: 'stsharedprod01'
}

resource blobReaderRole 'Microsoft.Authorization/roleDefinitions@2022-04-01' existing = {
  scope: subscription()
  name: '2a2b9908-6ea1-4ae2-8e65-a410df84e7d1' // Storage Blob Data Reader
}
```

### Built-In Role GUIDs to Know

| Built-In Role | Role Definition GUID | Plane & Verdict for App Blob Reads |
|---|---|---|
| **Contributor** | `b24988ac-6180-42a0-ab88-20f7382dd24c` | Control Plane — **Wrong!** Can delete infra, cannot read blobs via Entra ID |
| **Storage Blob Data Reader** | `2a2b9908-6ea1-4ae2-8e65-a410df84e7d1` | Data Plane — **Correct!** Read-only blob access, zero management rights |

---

## 3. Senior Watch-Out (Production Gotcha)

> **Missing `scope:` Silently Grants Permissions Across the Whole Resource Group**
> Omitting `scope: storage` on a `roleAssignment` does **not** cause a Bicep compile error—Azure silently deploys it at the **Resource Group** scope! Always set `scope:` explicitly and seed `guid()` with `storage.id`.
>
> ```bicep
> // ❌ Avoid: RG-wide Contributor + Shared Keys left enabled
> resource badAssignment 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
>   name: guid(resourceGroup().id, appIdentity.id, contributorRoleId)
>   properties: {
>     roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', contributorRoleId)
>     principalId: appIdentity.properties.principalId
>     principalType: 'ServicePrincipal'
>   }
> }
>
> // ✅ Prefer: Storage-scoped Storage Blob Data Reader + allowSharedKeyAccess: false
> resource storageReaderAssignment 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
>   name: guid(storage.id, appIdentity.id, blobDataReaderRoleId)
>   scope: storage
>   properties: {
>     roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', blobDataReaderRoleId)
>     principalId: appIdentity.properties.principalId
>     principalType: 'ServicePrincipal'
>   }
> }
> ```

---

## 4. Guided Tour of the Starter Workspace (`main.bicep`)

Inspect `main.bicep` in the right-hand editor—it already declares `appIdentity` (`Microsoft.ManagedIdentity/userAssignedIdentities`), `storage` (`stsecurearchive01`), and `storageReaderAssignment`, but contains **3 intentional security bugs**:
1. `storage.properties.allowSharedKeyAccess` is still `true`, leaving static account keys enabled.
2. `contributorRoleId` assigns **Contributor** (`b24988ac-6180-42a0-ab88-20f7382dd24c`) instead of **Storage Blob Data Reader** (`2a2b9908-6ea1-4ae2-8e65-a410df84e7d1`).
3. `storageReaderAssignment` omits `scope: storage` and seeds `guid(...)` with `resourceGroup().id` instead of `storage.id`.

---

## 5. Your Guided Mission (`main.bicep`)

Fix all three security bugs in `main.bicep` to pass the offline `az bicep build` + 5 security assertions:

1. In the `storage` resource, change `allowSharedKeyAccess: true` to **`allowSharedKeyAccess: false`**.
2. Replace `var contributorRoleId = 'b24988ac-6180-42a0-ab88-20f7382dd24c'` completely with **`var blobDataReaderRoleId = '2a2b9908-6ea1-4ae2-8e65-a410df84e7d1'`** (make sure the old Contributor GUID is removed from the file completely!).
3. On `storageReaderAssignment`, add **`scope: storage`**, update `name` to **`guid(storage.id, appIdentity.id, blobDataReaderRoleId)`**, and pass `blobDataReaderRoleId` into `subscriptionResourceId(...)`.
4. Keep `principalId: appIdentity.properties.principalId` and `principalType: 'ServicePrincipal'`.
5. Click **Run Bicep Checks** to validate your least-privilege Bicep template!
