const express = require('express');
const router  = express.Router();
const { getalltransac } = require('../controllers/transactionController');

router.get('/',getalltransac);

module.exports = router;
