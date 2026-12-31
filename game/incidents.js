const { createIncidents } = require('../src/incidents.ts')
const api = createIncidents((z) => Trades.all[z].load)
globalThis.Incidents = api
module.exports = api
