const express = require('express');
const router  = express.Router();
const { getalllines, createline, deleteline } = require('../controllers/lineController');

/**
 * @swagger
 * /lines:
 *   get:
 *     summary: Get all lines with their stations
 *     tags: [Lines]
 *     responses:
 *       200:
 *         description: List of all lines
 */
router.get('/', getalllines);

/**
 * @swagger
 * /lines:
 *   post:
 *     summary: Create a new line with stations
 *     tags: [Lines]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, type, fare_type, base_fare, max_fare]
 *             properties:
 *               name:
 *                 type: string
 *                 example: "T2"
 *               type:
 *                 type: string
 *                 example: "Tramway"
 *               fare_type:
 *                 type: string
 *                 enum: [FIXED, DISTANCE]
 *                 example: "FIXED"
 *               base_fare:
 *                 type: number
 *                 example: 30
 *               max_fare:
 *                 type: number
 *                 example: 30
 *               price_per_km:
 *                 type: number
 *                 example: 0
 *               stations:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     name:
 *                       type: string
 *                       example: "Station X"
 *                     distance:
 *                       type: number
 *                       example: 0
 *     responses:
 *       201:
 *         description: Line created
 *       400:
 *         description: Missing required fields
 */
router.post('/', createline);

/**
 * @swagger
 * /lines/{id}:
 *   delete:
 *     summary: Delete a line and its stations
 *     tags: [Lines]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         example: 1
 *     responses:
 *       200:
 *         description: Line deleted
 *       404:
 *         description: Line not found
 */
router.delete('/:id', deleteline);

module.exports = router;
