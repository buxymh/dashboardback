const express = require('express');
const router  = express.Router();
const { getallusers, getuserbyid, addcard, topupcard, blockcard, activatecard, deletecard
} = require('../controllers/userController');

/**
 * @swagger
 * /users:
 *   get:
 *     summary: Get all users with their cards
 *     tags: [Users & Cards]
 *     responses:
 *       200:
 *         description: List of all users
 */
router.get('/', getallusers);

/**
 * @swagger
 * /users/{id}:
 *   get:
 *     summary: Get a user by ID with their cards
 *     tags: [Users & Cards]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         example: 1
 *     responses:
 *       200:
 *         description: User found
 *       404:
 *         description: User not found
 */
router.get('/:id', getuserbyid);

/**
 * @swagger
 * /users/card:
 *   post:
 *     summary: Add a new inactive card
 *     tags: [Users & Cards]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [card_uid]
 *             properties:
 *               card_uid:
 *                 type: string
 *                 example: "CARD-001"
 *               user_id:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       201:
 *         description: Card created
 *       400:
 *         description: Missing card_uid or card already exists
 */
router.post('/card', addcard);

/**
 * @swagger
 * /users/topup:
 *   post:
 *     summary: Top up a card balance (admin)
 *     tags: [Users & Cards]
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
 *         description: Balance updated
 *       404:
 *         description: Card not found
 */
router.post('/topup', topupcard);

/**
 * @swagger
 * /users/card/{uid}/block:
 *   put:
 *     summary: Block a card
 *     tags: [Users & Cards]
 *     parameters:
 *       - in: path
 *         name: uid
 *         required: true
 *         schema:
 *           type: string
 *         example: "CARD-001"
 *     responses:
 *       200:
 *         description: Card blocked
 *       404:
 *         description: Card not found
 */
router.put('/card/:uid/block', blockcard);

/**
 * @swagger
 * /users/card/{uid}/activate:
 *   put:
 *     summary: Activate a card
 *     tags: [Users & Cards]
 *     parameters:
 *       - in: path
 *         name: uid
 *         required: true
 *         schema:
 *           type: string
 *         example: "CARD-001"
 *     responses:
 *       200:
 *         description: Card activated
 *       404:
 *         description: Card not found
 */
router.put('/card/:uid/activate', activatecard);

/**
 * @swagger
 * /users/card/{uid}:
 *   delete:
 *     summary: Delete a card
 *     tags: [Users & Cards]
 *     parameters:
 *       - in: path
 *         name: uid
 *         required: true
 *         schema:
 *           type: string
 *         example: "CARD-001"
 *     responses:
 *       200:
 *         description: Card deleted
 *       404:
 *         description: Card not found
 */
router.delete('/card/:uid', deletecard);

module.exports = router;