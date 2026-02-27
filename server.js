require('dotenv').config();

const express = require('express');
const cors = require('cors');

require('./src/models/associations');

const app = express();

app.use(cors({ origin: 'http://localhost:3000' }));   //!!!!?
app.use(express.json());

app.use('/api/users', require('./src/routes/users'));
app.use('/api/transactions', require('./src/routes/transactions'));
app.use('/api/lines', require('./src/routes/lines'));
app.use('/api/dashboard', require('./src/routes/dashboard'));
app.use('/api/distributor', require('./src/routes/distributor'));
app.use('/api/rfid', require('./src/routes/rfid'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'transit backend is running' });
});

//srvr
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'internal server error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
