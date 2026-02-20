const express = require('express');
const router  = express.Router();
const {
  getAllTransactions,
  exportTransactions
} = require('../controllers/transactionController');

router.get('/',getAllTransactions);
router.get('/export',exportTransactions);

module.exports = router;