const express = require('express');
const router  = express.Router();
const { getallreports } = require('../controllers/reportController');

/**
 * @swagger
 * /reports:
 *   get:
 *     summary: Get all user reports with optional filters
 *     tags: [Reports]
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [LOST_STOLEN, CARD_MALFUNCTION, PAYMENT_ISSUE, SERVICE_QUALITY, OTHER]
 *         example: "PAYMENT_ISSUE"
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [PENDING, RESOLVED, REJECTED]
 *         example: "PENDING"
 *     responses:
 *       200:
 *         description: List of reports
 */
router.get('/', getallreports);

module.exports = router;