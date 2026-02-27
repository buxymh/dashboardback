const express = require('express');
const router  = express.Router();
const { getallusers, getuserbyid, addcard, topupcard, blockcard, activatecard, deletecard
} = require('../controllers/userController');

router.get('/',getallusers);
router.get('/:id',getuserbyid);
router.post('/card',addcard);
router.post('/topup',topupcard);
router.put('/card/:uid/block',blockcard);
router.put('/card/:uid/activate',activatecard);
router.delete('/card/:uid',deletecard);

module.exports = router;