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
  }
}, {
  tableName: 'lines',
  timestamps: false
});

module.exports = Line;