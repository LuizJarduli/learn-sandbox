@allowed(['dev', 'prod'])
param environmentName string = 'dev'
param location string = resourceGroup().location

var storageName = 'st${environmentName}learn01'

resource storage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: storageName
  location: location
  sku: {
    name: 'Standard_LRS'
  }
  kind: 'StorageV2'
}

output storageId string = storage.id
