require('dotenv').config();

const express = require('express');
const cors = require('cors');
const swaggerUi = require('swagger-ui-express');
const swaggerJsdoc = require('swagger-jsdoc');

require('./src/models/associations');

const app = express();

app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());

//swagger
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Transit Backend API',
      version: '1.0.0',
      description: 'API documentation for the Transit Card Management System'
    },
    servers: [{ url: 'http://localhost:5000/api' }],
    tags: [
      { name: 'Users & Cards', description: 'User and card management' },
      { name: 'Transactions', description: 'Transaction history and filters' },
      { name: 'Lines', description: 'Transit lines management' },
      { name: 'Dashboard', description: 'Dashboard stats and analytics' },
      { name: 'Distributor', description: 'Card distributor machine endpoints' },
      { name: 'RFID', description: 'RFID card verification at stations' },
      { name: 'Reports', description: 'User reports from the mobile app' }
    ]
  },
  apis: ['./src/routes/*.js']
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

//rts
app.use('/api/users', require('./src/routes/users'));
app.use('/api/transactions', require('./src/routes/transactions'));
app.use('/api/lines', require('./src/routes/lines'));
app.use('/api/dashboard', require('./src/routes/dashboard'));
app.use('/api/distributor', require('./src/routes/distributor'));
app.use('/api/rfid', require('./src/routes/rfid'));
app.use('/api/reports', require('./src/routes/reports'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'transit backend is running' });
});

//err
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'internal server error' });
});

//srvr
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});