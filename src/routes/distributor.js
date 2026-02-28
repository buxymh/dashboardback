const express = require('express');
const router  = express.Router();
const { getcardinfo, rechargecard } = require('../controllers/distributorController');

/**
 * @swagger
 * /distributor/card/{uid}:
 *   get:
 *     summary: Get card info for recharge (called when card is scanned)
 *     tags: [Distributor]
 *     parameters:
 *       - in: path
 *         name: uid
 *         required: true
 *         schema:
 *           type: string
 *         example: "CARD-001"
 *     responses:
 *       200:
 *         description: Card info returned
 *       404:
 *         description: Card not found
 *       403:
 *         description: Card is blocked
 */
router.get('/card/:uid', getcardinfo);

/**
 * @swagger
 * /distributor/recharge:
 *   post:
 *     summary: Recharge a card balance via distributor machine
 *     tags: [Distributor]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [card_uid, amount]
 *             properties:
 *               card_uid:
 *                 type: string
 *                 example: "CARD-001"
 *               amount:
 *                 type: number
 *                 example: 500
 *     responses:
 *       200:
 *         description: Card recharged — if inactive it gets activated
 *       400:
 *         description: Amount below minimum (50 DZD)
 *       404:
 *         description: Card not found
 *       403:
 *         description: Card is blocked
 */
router.post('/recharge', rechargecard);

module.exports = router;
