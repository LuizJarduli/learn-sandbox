param location string = resourceGroup().location
param environment string = 'dev'
param webhookToken string = 'SuperSecret123!'

// Fix: add @allowed(['dev', 'prod']), add @secure() without hardcoded secret, and call ./modules/servicebus.bicep.
output selectedEnv string = environment
output tokenLength int = length(webhookToken)
