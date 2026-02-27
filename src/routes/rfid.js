const express = require('express');
const router  = express.Router();
const { verifyCard } = require('../controllers/rfidController');

router.post('/verify', verifyCard);

module.exports = router;