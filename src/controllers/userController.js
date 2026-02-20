const pool = require('../config/db');

const getAllUsers = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        c.card_id,
        c.card_uid,
        c.balance,
        c.status,
        c.created_at,
        COALESCE(u.user_id::text, 'N/A')    AS user_id,
        COALESCE(u.first_name, 'Anonymous') AS first_name,
        COALESCE(u.last_name, '')           AS last_name,
        COALESCE(u.email, 'N/A')            AS email,
        COALESCE(u.phone, 'N/A')            AS phone
      FROM cards c
      LEFT JOIN users u ON u.user_id = c.user_id
      ORDER BY c.card_id DESC
    `);

    res.json(result.rows);

  } catch (err) {
    console.error('getAllUsers error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(`
      SELECT 
        u.user_id,
        u.first_name,
        u.last_name,
        u.email,
        u.phone,
        u.date_of_birth,
        u.created_at,
        c.card_id,
        c.card_uid,
        c.balance,
        c.status AS card_status
      FROM users u
      LEFT JOIN cards c ON c.user_id = u.user_id
      WHERE u.user_id = $1
    `, [id]);
    // $1 is a placeholder — pg replaces it with [id] safely
    // This prevents SQL injection attacks

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(result.rows[0]);

  } catch (err) {
    console.error('getUserById error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// POST /api/users/card
// Adds a new inactive card to the database
// Called when admin clicks "Add Card" button
// Body: { card_uid }
// ─────────────────────────────────────────────
const addCard = async (req, res) => {
  try {
    const { card_uid } = req.body;

    if (!card_uid) {
      return res.status(400).json({ error: 'card_uid is required' });
    }

    const result = await pool.query(`
      INSERT INTO cards (card_uid, status, balance)
      VALUES ($1, 'inactive', 0)
      RETURNING *
    `, [card_uid]);

    await pool.query(`
      INSERT INTO activity_logs (action)
      VALUES ($1)
    `, [`Card ${card_uid} added to system`]);

    res.status(201).json(result.rows[0]);

  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ error: 'Card UID already exists' });
    }
    console.error('addCard error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

const topUpCard = async (req, res) => {
  try {
    const { card_uid, amount } = req.body;

    if (!card_uid || !amount || amount <= 0) {
      return res.status(400).json({ error: 'card_uid and a positive amount are required' });
    }

    // First check the card exists
    const cardResult = await pool.query(
      'SELECT * FROM cards WHERE card_uid = $1', [card_uid]
    );

    if (cardResult.rows.length === 0) {
      return res.status(404).json({ error: 'Card not found' });
    }

    const card = cardResult.rows[0];

    // Add the amount to the existing balance
    const newBalance = parseFloat(card.balance) + parseFloat(amount);

    await pool.query(
      'UPDATE cards SET balance = $1 WHERE card_uid = $2',
      [newBalance, card_uid]
    );

    // Record this as a transaction
    await pool.query(`
      INSERT INTO transactions (type, amount, card_uid, device_uid)
      VALUES ('top-up', $1, $2, 'admin-dashboard')
    `, [amount, card_uid]);

    // Log the activity
    await pool.query(`
      INSERT INTO activity_logs (action)
      VALUES ($1)
    `, [`Card ${card_uid} topped up — ${amount} DZD added`]);

    res.json({ 
      message: 'Top-up successful', 
      new_balance: newBalance 
    });

  } catch (err) {
    console.error('topUpCard error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// PUT /api/users/card/:uid/block
// Blocks a card (status → 'blocked')
// Called when admin clicks the block icon
// ─────────────────────────────────────────────
const blockCard = async (req, res) => {
  try {
    const { uid } = req.params;

    const result = await pool.query(`
      UPDATE cards 
      SET status = 'blocked' 
      WHERE card_uid = $1 
      RETURNING *
    `, [uid]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Card not found' });
    }

    // Log the activity
    await pool.query(`
      INSERT INTO activity_logs (action)
      VALUES ($1)
    `, [`Card ${uid} was blocked`]);

    res.json({ message: 'Card blocked', card: result.rows[0] });

  } catch (err) {
    console.error('blockCard error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// DELETE /api/users/card/:uid
// Permanently deletes a card from the database
// Called when admin clicks the trash icon
// ─────────────────────────────────────────────
const deleteCard = async (req, res) => {
  try {
    const { uid } = req.params;

    const result = await pool.query(
      'DELETE FROM cards WHERE card_uid = $1 RETURNING *',
      [uid]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Card not found' });
    }

    // Log the activity
    await pool.query(`
      INSERT INTO activity_logs (action)
      VALUES ($1)
    `, [`Card ${uid} was deleted`]);

    res.json({ message: 'Card deleted successfully' });

  } catch (err) {
    console.error('deleteCard error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

module.exports = { 
  getAllUsers, 
  getUserById, 
  addCard, 
  topUpCard, 
  blockCard, 
  deleteCard 
};