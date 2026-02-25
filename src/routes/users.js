const express = require('express');
const router  = express.Router();
const { getAllUsers, getUserById, addCard, topUpCard, blockCard, activateCard, deleteCard
} = require('../controllers/userController');

router.get('/',getAllUsers);
router.get('/:id',getUserById);
router.post('/card',addCard);
router.post('/topup',topUpCard);
router.put('/card/:uid/block',blockCard);
router.put('/card/:uid/activate',activateCard);
router.delete('/card/:uid',deleteCard);

module.exports = router;