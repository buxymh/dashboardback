const express = require('express');
const router  = express.Router();
const { getalllines, createline, deleteline, } = require('../controllers/lineController');

router.get('/',getalllines);
router.post('/',createline);
router.delete('/:id',deleteline);

module.exports = router;
