const { User, Card, ActivityLog } = require('../models/associations');

const getAllUsers = async (req, res) => {
  try {
    const cards = await Card.findAll({
      include: [{
        model: User,
        as: 'user',
        required: false 
      }],
      order: [['card_id', 'DESC']]
    });

    const result = cards.map(card => ({
      card_id: card.card_id,
      card_uid: card.card_uid,
      balance: card.balance,
      status: card.status,
      created_at: card.created_at,
      user_id: card.user ? card.user.user_id : 'N/A',
      first_name: card.user ? card.user.first_name : 'Anonymous',
      last_name: card.user ? card.user.last_name  : '',
      email: card.user ? card.user.email : 'N/A',
      phone: card.user ? card.user.phone : 'N/A'
    }));

    res.json(result);
  } catch (err) {
    console.error('getAllUsers error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// GET /api/users/:id
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findByPk(id, {
      include: [{
        model: Card,
        as: 'cards'
      }]
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(user);
  } catch (err) {
    console.error('getUserById error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// POST /api/users/card
const addCard = async (req, res) => {
  try {
    const { card_uid } = req.body;

    if (!card_uid) {
      return res.status(400).json({ error: 'card_uid is required' });
    }

    const card = await Card.create({
      card_uid,
      status:  'inactive',
      balance: 0
    });

    await ActivityLog.create({
      action: `Card ${card_uid} added to system`
    });

    res.status(201).json(card);
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({ error: 'Card UID already exists' });
    }
    console.error('addCard error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// POST /api/users/topup
const topUpCard = async (req, res) => {
  try {
    const { card_uid, amount } = req.body;

    if (!card_uid || !amount || amount <= 0) {
      return res.status(400).json({ error: 'card_uid and a positive amount are required' });
    }

    const card = await Card.findOne({ where: { card_uid } });

    if (!card) {
      return res.status(404).json({ error: 'Card not found' });
    }

    const newBalance = parseFloat(card.balance) + parseFloat(amount);
    await card.update({ balance: newBalance });

    const { Transaction } = require('../models/associations');
    await Transaction.create({
      type: 'top-up',
      amount: amount,
      card_uid: card_uid,
      device_uid: 'admin-dashboard',
      timestamp: new Date()
    });

    await ActivityLog.create({
      action: `Card ${card_uid} topped up — ${amount} DZD added`
    });

    res.json({ message: 'Top-up successful', new_balance: newBalance });
  } catch (err) {
    console.error('topUpCard error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// PUT /api/users/card/:uid/block
const blockCard = async (req, res) => {
  try {
    const { uid } = req.params;

    const card = await Card.findOne({ where: { card_uid: uid } });

    if (!card) {
      return res.status(404).json({ error: 'Card not found' });
    }

    await card.update({ status: 'blocked' });

    await ActivityLog.create({
      action: `Card ${uid} was blocked`
    });

    res.json({ message: 'Card blocked', card });
  } catch (err) {
    console.error('blockCard error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};
// PUT /api/users/card/:uid/activate
const activateCard = async (req, res) => {
  try {
    const { uid } = req.params;

    const card = await Card.findOne({ where: { card_uid: uid } });

    if (!card) {
      return res.status(404).json({ error: 'Card not found' });
    }

    await card.update({ status: 'active' });

    await ActivityLog.create({
      action: `Card ${uid} was activated`
    });

    res.json({ message: 'Card activated', card });
  } catch (err) {
    console.error('activateCard error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// DELETE /api/users/card/:uid
const deleteCard = async (req, res) => {
  try {
    const { uid } = req.params;

    const card = await Card.findOne({ where: { card_uid: uid } });

    if (!card) {
      return res.status(404).json({ error: 'Card not found' });
    }

    await card.destroy();

    await ActivityLog.create({
      action: `Card ${uid} was deleted`
    });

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
  activateCard,
  deleteCard
};
