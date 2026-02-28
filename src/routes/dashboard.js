const express = require('express');
const router  = express.Router();
const { getdashboard } = require('../controllers/dashboardController');

/**
 * @swagger
 * /dashboard:
 *   get:
 *     summary: Get dashboard stats, weekly data, growth and recent activity
 *     tags: [Dashboard]
 *     responses:
 *       200:
 *         description: Dashboard data
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 stats:
 *                   type: object
 *                   properties:
 *                     total_users:
 *                       type: integer
 *                     total_cards:
 *                       type: integer
 *                     active_cards:
 *                       type: integer
 *                     total_transactions:
 *                       type: integer
 *                     total_revenue:
 *                       type: number
 *                 weekly:
 *                   type: array
 *                 growth:
 *                   type: object
 *                 activity:
 *                   type: array
 */
router.get('/', getdashboard);

module.exports = router;