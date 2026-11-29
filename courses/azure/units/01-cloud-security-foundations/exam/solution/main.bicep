param location string = resourceGroup().location

resource secureStorage 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: 'stexamfoundations01'
  location: location
  kind: 'StorageV2'
  sku: {
    name: 'Standard_ZRS'
  }
  properties: {
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
    publicNetworkAccess: 'Disabled'
  }
}
