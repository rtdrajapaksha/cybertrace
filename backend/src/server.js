// Starts the API locally: npm run dev
const app = require('./app');
const env = require('./config/env');
const { log } = require('./utils/logger');

app.listen(env.port, () => log('info', `CyberTrace API listening on http://localhost:${env.port}`));
