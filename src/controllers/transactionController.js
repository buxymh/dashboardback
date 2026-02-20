const { Transaction, Card, User } = require('../models/associations');
const { Op } = require('sequelize');

// GET /api/transactions
const getAllTransactions = async (req, res) => {
  try {
    const { start, end, card_uid } = req.query;

    const where = {};

    if (card_uid) {
      where.card_uid = card_uid;
    }

    if (start && end) {
      where.timestamp = {
        [Op.between]: [new Date(start), new Date(end)]
      };
    } else if (start) {
      where.timestamp = {
        [Op.gte]: new Date(start) 
      };
    } else if (end) {
      where.timestamp = {
        [Op.lte]: new Date(end)
      };
    }

    const transactions = await Transaction.findAll({
      where,
      include: [{
        model: Card,
        as: 'card',  
        required: false,
        include: [{
          model: User,
          as: 'user',
          required: false,
          attributes: ['first_name', 'last_name']
        }]
      }],
      order: [['timestamp', 'DESC']]
    });

    const result = transactions.map(t => ({
      transaction_id: t.transaction_id,
      type: t.type,
      amount: t.amount,
      timestamp: t.timestamp,
      card_uid: t.card_uid,
      device_uid: t.device_uid,
      user_name: t.card?.user? `${t.card.user.first_name} ${t.card.user.last_name}`: 'Anonymous'
    }));

    res.json(result);
  } catch (err) {
    console.error('getAllTransactions error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// GET /api/transactions/export
const exportTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.findAll({
      include: [{
        model: Card,
        as: 'card',
        required: false,
        include: [{
          model: User,
          as: 'user',
          required: false,
          attributes: ['first_name', 'last_name']
        }]
      }],
      order: [['timestamp', 'DESC']]
    });

    const header = 'Transaction ID,Type,Amount,Date & Time,Card UID,Device UID,User';

    const rows = transactions.map(t => {
      const userName = t.card?.user? `${t.card.user.first_name} ${t.card.user.last_name}`: 'Anonymous';
      return `${t.transaction_id},${t.type},${t.amount},${t.timestamp},${t.card_uid},${t.device_uid},"${userName}"`;
    });

    const csv = [header, ...rows].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=transactions.csv');
    res.send(csv);
  } catch (err) {
    console.error('exportTransactions error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

module.exports = {
  getAllTransactions,
  exportTransactions
};
