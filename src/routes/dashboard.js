const express = require('express');
const router  = express.Router();
const { getdashboard } = require('../controllers/dashboardController');

router.get('/', getdashboard);

module.exports = router;
