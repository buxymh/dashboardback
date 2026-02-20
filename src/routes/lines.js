const express = require('express');
const router  = express.Router();
const {
  getAllLines,
  createLine,
  deleteLine,
} = require('../controllers/lineController');

router.get('/',getAllLines);
router.post('/',createLine);
router.delete('/:id',deleteLine);


module.exports = router;
