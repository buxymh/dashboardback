const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Transaction = sequelize.define('Transaction', {
  transaction_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  type: {
    type: DataTypes.STRING,
    allowNull: false
  },
  amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  timestamp: {
    type: DataTypes.DATE
  },
  card_uid: {
    type: DataTypes.STRING
  },
  device_uid: {
    type: DataTypes.STRING
  }
}, {
  tableName: 'transactions',
  timestamps: false
});

module.exports = Transaction;
