const User        = require('./User');
const Card        = require('./Card');
const Transaction = require('./Transaction');
const Line        = require('./Line');
const Station     = require('./Station');
const ActivityLog = require('./ActivityLog');
const Admin       = require('./Admin');

User.hasMany(Card, { 
  foreignKey: 'user_id',
  as: 'cards'   
});
Card.belongsTo(User, { 
  foreignKey: 'user_id',
  as: 'user'
});

Line.hasMany(Station, { 
  foreignKey: 'line_id',
  as: 'stations'    
});
Station.belongsTo(Line, { 
  foreignKey: 'line_id',
  as: 'line'
});

Admin.hasMany(ActivityLog, { 
  foreignKey: 'admin_id',
  as: 'logs'
});
ActivityLog.belongsTo(Admin, { 
  foreignKey: 'admin_id',
  as: 'admin'
});

Card.hasMany(Transaction, {
  foreignKey: 'card_uid',
  sourceKey:  'card_uid',
  as: 'transactions'
});
Transaction.belongsTo(Card, {
  foreignKey: 'card_uid',
  targetKey:  'card_uid',
  as: 'card'
});

module.exports = {
  User,
  Card,
  Transaction,
  Line,
  Station,
  ActivityLog,
  Admin
};