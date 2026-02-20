const express = require('express');
const router  = express.Router();
const {
  getAllUsers,
  getUserById,
  addCard,
  topUpCard,
  blockCard,
  deleteCard
} = require('../controllers/userController');

router.get('/',getAllUsers);
router.get('/:id',getUserById);
router.post('/card',addCard);
router.post('/topup',topUpCard);
router.put('/card/:uid/block',blockCard);
router.delete('/card/:uid',deleteCard);

module.exports = router;