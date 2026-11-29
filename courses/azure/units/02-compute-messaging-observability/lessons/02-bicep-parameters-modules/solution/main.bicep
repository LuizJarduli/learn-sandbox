param location string = resourceGroup().location

@allowed(['dev', 'prod'])
param environment string = 'dev'

@secure()
param webhookToken string

module messaging './modules/servicebus.bicep' = {
  name: 'deploy-servicebus-${environment}'
  params: {
    location: location
    environment: environment
    namespaceName: 'sb-orders-${environment}'
  }
}

output selectedEnv string = environment
output serviceBusId string = messaging.outputs.namespaceId
output hasToken bool = !empty(webhookToken)
