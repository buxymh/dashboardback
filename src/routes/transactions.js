const express = require('express');
const router  = express.Router();
const { getalltransac } = require('../controllers/transactionController');

/**
 * @swagger
 * /transactions:
 *   get:
 *     summary: Get all transactions with optional filters
 *     tags: [Transactions]
 *     parameters:
 *       - in: query
 *         name: card_uid
 *         schema:
 *           type: string
 *         example: "CARD-001"
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [ride, top-up, activation]
 *         example: "ride"
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [COMPLETED, IN PROGRESS]
 *         example: "COMPLETED"
 *       - in: query
 *         name: from
 *         schema:
 *           type: string
 *         example: "2026-01-01"
 *       - in: query
 *         name: to
 *         schema:
 *           type: string
 *         example: "2026-12-31"
 *     responses:
 *       200:
 *         description: List of transactions
 */
router.get('/', getalltransac);

module.exports = router;