# The file to be run here is : importevents.js

# Command to run :

`npm i` <br>
`node importevents.js`
# Postgres credentials to be updated in : `config/database.js`

# All CRUD metrics are exposed to : `PORT : 9091`

# Metrics added currentely in code :
- processedEvents
- eventsByType
- eventProcessingTime
- eventsReceived
- eventsOutput
- failureCount
- dbOperationTime
- throughputGauge
- processLatencyGauge
- commitLatencyGauge

