const express = require('express');
const router  = express.Router();
const { dispenseCard, getCardInfo, rechargeCard } = require('../controllers/distributorController');

router.post('/dispense', dispenseCard);
router.get('/card/:uid', getCardInfo);
router.post('/recharge', rechargeCard);

module.exports = router;