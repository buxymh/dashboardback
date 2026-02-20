const { User, Card, Transaction, ActivityLog } = require('../models/associations');
const { Op } = require('sequelize');
const sequelize = require('../config/db');

// GET /api/dashboard
const getDashboard = async (req, res) => {
  try {
    const [stats, weekly, growth, activity] = await Promise.all([

      Promise.all([
        User.count(),
        Card.count(),
        Transaction.sum('amount', { where: { type: 'top-up' } }),
        Transaction.count({
          where: {
            type: 'ride',
            timestamp: { [Op.gte]: new Date(Date.now() - 24 * 60 * 60 * 1000) }
            // 24 * 60 * 60 * 1000 = 24 hours in milliseconds
          }
        })
      ]),

      Transaction.findAll({
        attributes: [
          [sequelize.fn('DATE', sequelize.col('timestamp')), 'day'],
          [sequelize.fn('COUNT', sequelize.col('transaction_id')), 'total']
        ],
        where: {
          timestamp: { [Op.gte]: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
        },
        group: [sequelize.fn('DATE', sequelize.col('timestamp'))],
        order: [[sequelize.fn('DATE', sequelize.col('timestamp')), 'ASC']],
        raw: true 
      }),

      User.findAll({
        attributes: [
          [sequelize.fn('TO_CHAR', sequelize.col('created_at'), 'Mon YYYY'), 'month'],
          [sequelize.fn('COUNT', sequelize.col('user_id')), 'new_users']
        ],
        where: {
          created_at: { [Op.gte]: new Date(Date.now() - 6 * 30 * 24 * 60 * 60 * 1000) }
        },
        group: [
          sequelize.fn('TO_CHAR', sequelize.col('created_at'), 'Mon YYYY'),
          sequelize.fn('DATE_TRUNC', 'month', sequelize.col('created_at'))
        ],
        order: [[sequelize.fn('DATE_TRUNC', 'month', sequelize.col('created_at')), 'ASC']],
        raw: true
      }),

      ActivityLog.findAll({
        attributes: ['activity_id', 'action', 'created_at'],
        order: [['created_at', 'DESC']],
        limit: 10
      })
    ]);

    const [totalUsers, totalCards, totalRevenue, liveTraffic] = stats;

    res.json({
      stats: {
        total_users:   totalUsers,
        total_cards:   totalCards,
        total_revenue: totalRevenue || 0,
        live_traffic:  liveTraffic
      },
      weekly:   weekly,
      growth:   growth,
      activity: activity
    });

  } catch (err) {
    console.error('getDashboard error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

module.exports = { getDashboard };