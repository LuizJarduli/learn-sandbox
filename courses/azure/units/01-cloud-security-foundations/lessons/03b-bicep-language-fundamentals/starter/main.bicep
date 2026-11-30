// TODO 1: Add @allowed(['dev', 'prod']) directly above environmentName
param environmentName string = 'dev'
param location string = resourceGroup().location

// TODO 2: Declare `var storageName = 'st${environmentName}learn01'`

resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  // TODO 3: Replace the hardcoded string with `storageName`
  name: 'sthardcoded01'
  location: location
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
}

// TODO 4: Add `output storageId string = storage.id`
