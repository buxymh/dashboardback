const { Sequelize } = require('sequelize');

const sequelize = new Sequelize(process.env.DATABASE_URL, {
  dialect: 'postgres',
  dialectOptions: {
    ssl: {
      require: true,
      rejectUnauthorized: false
    }
  },
  logging: false 
});

const testConnection = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Connected to Supabase via Sequelize');
  } catch (err) {
    console.error('❌ Connection error:', err.message);
  }
};

testConnection();

module.exports = sequelize;