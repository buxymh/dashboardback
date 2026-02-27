const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Station = sequelize.define('Station', {
  station_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  line_id: {
    type: DataTypes.INTEGER
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false
  },
  distance: {
    type: DataTypes.DECIMAL(8, 2),
    defaultValue: 0.00
  }
}, {
  tableName: 'stations',
  timestamps: false
});

module.exports = Station;