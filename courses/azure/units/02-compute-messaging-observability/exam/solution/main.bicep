param location string = resourceGroup().location
param caeId string

resource sbNamespace 'Microsoft.ServiceBus/namespaces@2022-10-01-preview' = {
  name: 'sb-exam-u2-01'
  location: location
  sku: {
    name: 'Standard'
  }
  properties: {
    minimumTlsVersion: '1.2'
    disableLocalAuth: true
  }
}

resource workerApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'ca-orders-worker'
  location: location
  identity: {
    type: 'SystemAssigned'
  }
  properties: {
    managedEnvironmentId: caeId
    template: {
      containers: [
        {
          name: 'worker'
          image: 'mcr.microsoft.com/dotnet/samples:aspnetapp'
          env: [
            {
              name: 'SERVICEBUS_FQDN'
              value: '${sbNamespace.name}.servicebus.windows.net'
            }
          ]
        }
      ]
    }
  }
}
