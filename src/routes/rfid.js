const express = require('express');
const router  = express.Router();
const { verifycard } = require('../controllers/rfidController');

/**
 * @swagger
 * /rfid/verify:
 *   post:
 *     summary: Verify card at station — handles fixed fare, tap-in and tap-out
 *     tags: [RFID]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [card_uid, station_id, device_uid]
 *             properties:
 *               card_uid:
 *                 type: string
 *                 example: "CARD-100"
 *               station_id:
 *                 type: integer
 *                 example: 2
 *               device_uid:
 *                 type: string
 *                 example: "esp_station_B"
 *     responses:
 *       200:
 *         description: Card verified
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 authorized:
 *                   type: boolean
 *                 type:
 *                   type: string
 *                   enum: [fixed_ride, tap_in, tap_out]
 *                 reason:
 *                   type: string
 *                 fare_deducted:
 *                   type: number
 *                 new_balance:
 *                   type: number
 *                 refund:
 *                   type: number
 *       400:
 *         description: Missing fields
 */
router.post('/verify', verifycard);

module.exports = router;