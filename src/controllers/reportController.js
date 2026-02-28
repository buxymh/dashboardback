const { Report, User } = require('../models/associations');

const getallreports = async (req, res) => {
  try {
    const { type, status } = req.query;

    // Build filter dynamically
    const where = {};
    if (type) where.type = type;
    if (status) where.status = status;

    const reports = await Report.findAll({
      where,
      include: [{
        model: User,
        as: 'user',
        required: false,
        attributes: ['first_name', 'last_name', 'email']
      }],
      order: [['created_at', 'DESC']]
    });

    res.json({
      success: true,
      count:   reports.length,
      reports
    });

  } catch (err) {
    console.error('getallreports error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

module.exports = { getallreports };