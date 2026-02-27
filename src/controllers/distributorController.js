const { Card, Transaction, ActivityLog, User } = require('../models/associations');

// POST /api/distributor/dispense
const dispenseCard = async (req, res) => {
  try {
    const { card_uid, amount_paid } = req.body;

    if (!card_uid) {
      return res.status(400).json({ error: 'card_uid is required' });
    }

    // Find the card
    const card = await Card.findOne({ where: { card_uid } });

    if (!card) {
      return res.status(404).json({
        success: false,
        error: 'Card not found in database'
      });
    }

    // Must be inactive to be dispensed
    if (card.status !== 'inactive') {
      return res.status(400).json({
        success: false,
        error: `Card is already ${card.status}`
      });
    }

    // Record the sale
    await Transaction.create({
      type:       'activation',
      amount:     amount_paid || 200,
      card_uid:   card_uid,
      device_uid: 'distributor',
      status:     'COMPLETED',
      timestamp:  new Date()
    });

    await ActivityLog.create({
      action: `Card ${card_uid} sold from distributor — ${amount_paid} DZD paid`
    });

    res.json({
      success:  true,
      message:  'Card sale recorded successfully',
      card_uid: card.card_uid,
      status:   card.status
    });

  } catch (err) {
    console.error('dispenseCard error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// GET /api/distributor/card/:uid
const getCardInfo = async (req, res) => {
  try {
    const { uid } = req.params;

    const card = await Card.findOne({
      where: { card_uid: uid },
      include: [{
        model: User,
        as: 'user',
        required: false,
        attributes: ['first_name', 'last_name']
      }]
    });

    if (!card) {
      return res.status(404).json({
        success: false,
        error: 'Card not found'
      });
    }

    if (card.status === 'blocked') {
      return res.status(403).json({
        success: false,
        error: 'Card is blocked — contact admin'
      });
    }

    res.json({
      success:   true,
      card_uid:  card.card_uid,
      balance:   card.balance,
      status:    card.status,
      user_name: card.user
        ? `${card.user.first_name} ${card.user.last_name}`
        : 'Anonymous'
    });

  } catch (err) {
    console.error('getCardInfo error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// POST /api/distributor/recharge
const rechargeCard = async (req, res) => {
  try {
    const { card_uid, amount } = req.body;

    if (!card_uid || !amount || amount < 50) {
      return res.status(400).json({
        error: 'card_uid and amount (min 50 DZD) are required'
      });
    }

    const card = await Card.findOne({ where: { card_uid } });

    if (!card) {
      return res.status(404).json({ error: 'Card not found' });
    }

    if (card.status === 'blocked') {
      return res.status(403).json({ error: 'Card is blocked — contact admin' });
    }

    const oldBalance     = parseFloat(card.balance);
    const newBalance     = oldBalance + parseFloat(amount);
    const isFirstRecharge = card.status === 'inactive';
    const newStatus      = isFirstRecharge ? 'active' : card.status;

    // Update card
    await card.update({
      balance: newBalance,
      status:  newStatus
    });

    // Record transaction
    await Transaction.create({
      type:       'top-up',
      amount:     amount,
      card_uid:   card_uid,
      device_uid: 'distributor',
      status:     'COMPLETED',
      timestamp:  new Date()
    });

    await ActivityLog.create({
      action: isFirstRecharge
        ? `Card ${card_uid} activated + recharged with ${amount} DZD via distributor`
        : `Card ${card_uid} recharged with ${amount} DZD via distributor`
    });

    res.json({
      success:     true,
      message:     isFirstRecharge ? 'Card activated and recharged!' : 'Recharge successful',
      old_balance: oldBalance,
      added:       parseFloat(amount),
      new_balance: newBalance,
      status:      newStatus
    });

  } catch (err) {
    console.error('rechargeCard error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

module.exports = {
  dispenseCard,
  getCardInfo,
  rechargeCard
};