param location string = resourceGroup().location

@allowed(['dev', 'prod'])
param environment string = 'dev'
param namespaceName string = 'sb-orders-${environment}'

resource sbNamespace 'Microsoft.ServiceBus/namespaces@2022-10-01-preview' = {
  name: namespaceName
  location: location
  sku: {
    name: environment == 'prod' ? 'Standard' : 'Basic'
  }
  properties: {
    minimumTlsVersion: '1.2'
  }
}

output namespaceId string = sbNamespace.id
