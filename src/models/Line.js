const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Line = sequelize.define('Line', {
  line_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  type: {
    type: DataTypes.STRING,
    allowNull: false
  },
  fare_type: {
    type: DataTypes.STRING,
    defaultValue: 'FIXED'
  },
  price_per_km: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0.00
  },
  base_fare: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0.00
  },
  max_fare: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0.00
  }
}, {
  tableName: 'lines',
  timestamps: false
});

module.exports = Line;