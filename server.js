require('dotenv').config();

const express = require('express');
const cors    = require('cors');
const pool    = require('./src/config/db');

const app = express();

app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'Transit backend is running' });
});

//u&c
app.get('/api/users', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        c.card_id,
        c.card_uid,
        c.balance,
        c.status,
        c.created_at,
        COALESCE(u.user_id::text, 'N/A')    AS user_id,
        COALESCE(u.first_name, 'Anonymous') AS first_name,
        COALESCE(u.last_name, '')           AS last_name,
        COALESCE(u.email, 'N/A')            AS email,
        COALESCE(u.phone, 'N/A')            AS phone
      FROM cards c
      LEFT JOIN users u ON u.user_id = c.user_id
      ORDER BY c.card_id DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('GET /api/users error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`
      SELECT 
        u.user_id,
        u.first_name,
        u.last_name,
        u.email,
        u.phone,
        u.date_of_birth,
        u.created_at,
        c.card_id,
        c.card_uid,
        c.balance,
        c.status AS card_status
      FROM users u
      LEFT JOIN cards c ON c.user_id = u.user_id
      WHERE u.user_id = $1
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error('GET /api/users/:id error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/users/card', async (req, res) => {
  try {
    const { card_uid } = req.body;

    if (!card_uid) {
      return res.status(400).json({ error: 'card_uid is required' });
    }

    const result = await pool.query(`
      INSERT INTO cards (card_uid, status, balance)
      VALUES ($1, 'inactive', 0)
      RETURNING *
    `, [card_uid]);

    await pool.query(
      `INSERT INTO activity_logs (action) VALUES ($1)`,
      [`Card ${card_uid} added to system`]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(400).json({ error: 'Card UID already exists' });
    }
    console.error('POST /api/users/card error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/users/topup', async (req, res) => {
  try {
    const { card_uid, amount } = req.body;

    if (!card_uid || !amount || amount <= 0) {
      return res.status(400).json({ error: 'card_uid and a positive amount are required' });
    }

    const cardResult = await pool.query(
      'SELECT * FROM cards WHERE card_uid = $1', [card_uid]
    );

    if (cardResult.rows.length === 0) {
      return res.status(404).json({ error: 'Card not found' });
    }

    const card = cardResult.rows[0];
    const newBalance = parseFloat(card.balance) + parseFloat(amount);

    await pool.query(
      'UPDATE cards SET balance = $1 WHERE card_uid = $2',
      [newBalance, card_uid]
    );

    await pool.query(`
      INSERT INTO transactions (type, amount, card_uid, device_uid)
      VALUES ('top-up', $1, $2, 'admin-dashboard')
    `, [amount, card_uid]);

    await pool.query(
      `INSERT INTO activity_logs (action) VALUES ($1)`,
      [`Card ${card_uid} topped up — ${amount} DZD added`]
    );

    res.json({ message: 'Top-up successful', new_balance: newBalance });
  } catch (err) {
    console.error('POST /api/users/topup error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

app.put('/api/users/card/:uid/block', async (req, res) => {
  try {
    const { uid } = req.params;

    const result = await pool.query(`
      UPDATE cards 
      SET status = 'blocked' 
      WHERE card_uid = $1 
      RETURNING *
    `, [uid]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Card not found' });
    }

    await pool.query(
      `INSERT INTO activity_logs (action) VALUES ($1)`,
      [`Card ${uid} was blocked`]
    );

    res.json({ message: 'Card blocked', card: result.rows[0] });
  } catch (err) {
    console.error('PUT /api/users/card/:uid/block error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

app.delete('/api/users/card/:uid', async (req, res) => {
  try {
    const { uid } = req.params;

    const result = await pool.query(
      'DELETE FROM cards WHERE card_uid = $1 RETURNING *',
      [uid]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Card not found' });
    }

    await pool.query(
      `INSERT INTO activity_logs (action) VALUES ($1)`,
      [`Card ${uid} was deleted`]
    );

    res.json({ message: 'Card deleted successfully' });
  } catch (err) {
    console.error('DELETE /api/users/card/:uid error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

//tr
app.get('/api/transactions', async (req, res) => {
  try {
    const { start, end, card_uid } = req.query;
    let query = `
      SELECT 
        t.transaction_id,
        t.type,
        t.amount,
        t.timestamp,
        t.card_uid,
        t.device_uid,
        COALESCE(u.first_name || ' ' || u.last_name, 'Anonymous') AS user_name
      FROM transactions t
      LEFT JOIN cards c ON c.card_uid = t.card_uid
      LEFT JOIN users u ON u.user_id = c.user_id
      WHERE 1=1
    `;

    const params = [];
    let count = 1;

    if (start) {
      query += ` AND t.timestamp >= $${count}`;
      params.push(start);
      count++;
    }

    if (end) {
      query += ` AND t.timestamp <= $${count}`;
      params.push(end);
      count++;
    }

    if (card_uid) {
      query += ` AND t.card_uid = $${count}`;
      params.push(card_uid);
      count++;
    }

    query += ` ORDER BY t.timestamp DESC`;

    const result = await pool.query(query, params);
    res.json(result.rows);

  } catch (err) {
    console.error('GET /api/transactions error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

//lines
app.get('/api/lines', async (req, res) => {
  try {
    const linesResult = await pool.query(`
      SELECT line_id, name, type
      FROM lines
      ORDER BY line_id ASC
    `);

    const lines = linesResult.rows;
    for (const line of lines) {
      const stationsResult = await pool.query(`
        SELECT station_id, name
        FROM stations
        WHERE line_id = $1
        ORDER BY station_id ASC
      `, [line.line_id]);
      line.stations = stationsResult.rows;
    }

    res.json(lines);

  } catch (err) {
    console.error('GET /api/lines error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/lines', async (req, res) => {
  const client = await pool.connect();

  try {
    const { name, type, stations } = req.body;

    if (!name || !type) {
      return res.status(400).json({ error: 'name and type are required' });
    }

    await client.query('BEGIN');

    const lineResult = await client.query(`
      INSERT INTO lines (name, type)
      VALUES ($1, $2)
      RETURNING *
    `, [name, type]);

    const line = lineResult.rows[0];

    if (stations && stations.length > 0) {
      for (const stationName of stations) {
        await client.query(`
          INSERT INTO stations (line_id, name)
          VALUES ($1, $2)
        `, [line.line_id, stationName]);
      }
    }

    await client.query('COMMIT');

    await pool.query(
      `INSERT INTO activity_logs (action) VALUES ($1)`,
      [`Line "${name}" (${type}) created with ${stations?.length || 0} stations`]
    );

    res.status(201).json({ 
      ...line, 
      stations: stations || [] 
    });

  } catch (err) {
    await client.query('ROLLBACK');
    console.error('POST /api/lines error:', err.message);
    res.status(500).json({ error: 'Server error' });

  } finally {
    client.release();
  }
});

app.delete('/api/lines/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      'DELETE FROM lines WHERE line_id = $1 RETURNING *',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Line not found' });
    }

    await pool.query(
      `INSERT INTO activity_logs (action) VALUES ($1)`,
      [`Line "${result.rows[0].name}" was deleted`]
    );

    res.json({ message: 'Line deleted successfully' });

  } catch (err) {
    console.error('DELETE /api/lines/:id error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

//hm
/*
app.get('/api/dashboard/stats', async (req, res) => {
  try {
    const [users, cards, revenue, traffic] = await Promise.all([

      pool.query(`SELECT COUNT(*) FROM users`),

      pool.query(`SELECT COUNT(*) FROM cards`),

      pool.query(`
        SELECT COALESCE(SUM(amount), 0) AS total
        FROM transactions
        WHERE type = 'top-up'
      `),

      pool.query(`
        SELECT COUNT(*) FROM transactions
        WHERE type = 'ride' AND timestamp >= NOW() - INTERVAL '24 hours'
      `)
    ]);

    res.json({
      total_users:   parseInt(users.rows[0].count),
      total_cards:   parseInt(cards.rows[0].count),
      total_revenue: parseFloat(revenue.rows[0].total),
      live_traffic:  parseInt(traffic.rows[0].count)
    });

  } catch (err) {
    console.error('GET /api/dashboard/stats error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/dashboard/weekly', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        DATE(timestamp) AS day,
        COUNT(*) AS total
      FROM transactions
      WHERE timestamp >= NOW() - INTERVAL '7 days'
      GROUP BY DATE(timestamp)
      ORDER BY day ASC
    `);

    res.json(result.rows);

  } catch (err) {
    console.error('GET /api/dashboard/weekly error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/dashboard/user-growth', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        TO_CHAR(created_at, 'Mon YYYY') AS month,
        COUNT(*) AS new_users
      FROM users
      WHERE created_at >= NOW() - INTERVAL '6 months'
      GROUP BY 
        TO_CHAR(created_at, 'Mon YYYY'),
        DATE_TRUNC('month', created_at)
      ORDER BY DATE_TRUNC('month', created_at) ASC
    `);

    res.json(result.rows);

  } catch (err) {
    console.error('GET /api/dashboard/user-growth error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/dashboard/activity', async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        activity_id,
        action,
        created_at
      FROM activity_logs
      ORDER BY created_at DESC
      LIMIT 10
    `);

    res.json(result.rows);

  } catch (err) {
    console.error('GET /api/dashboard/activity error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});
*/


app.get('/api/dashboard', async (req, res) => {
  try {
    const [stats, weekly, growth, activity] = await Promise.all([

      pool.query(`
        SELECT
          (SELECT COUNT(*) FROM users)                                    AS total_users,
          (SELECT COUNT(*) FROM cards)                                    AS total_cards,
          (SELECT COALESCE(SUM(amount),0) FROM transactions
           WHERE type = 'top-up')                                         AS total_revenue,
          (SELECT COUNT(*) FROM transactions
           WHERE type = 'ride'
           AND timestamp >= NOW() - INTERVAL '24 hours')                  AS live_traffic
      `),

      pool.query(`
        SELECT DATE(timestamp) AS day, COUNT(*) AS total
        FROM transactions
        WHERE timestamp >= NOW() - INTERVAL '7 days'
        GROUP BY DATE(timestamp)
        ORDER BY day ASC
      `),

      pool.query(`
        SELECT
          TO_CHAR(created_at, 'Mon YYYY') AS month,
          COUNT(*) AS new_users
        FROM users
        WHERE created_at >= NOW() - INTERVAL '6 months'
        GROUP BY
          TO_CHAR(created_at, 'Mon YYYY'),
          DATE_TRUNC('month', created_at)
        ORDER BY DATE_TRUNC('month', created_at) ASC
      `),

      pool.query(`
        SELECT activity_id, action, created_at
        FROM activity_logs
        ORDER BY created_at DESC
        LIMIT 10
      `)
    ]);

    res.json({
      stats:    stats.rows[0],
      weekly:   weekly.rows,
      growth:   growth.rows,
      activity: activity.rows
    });

  } catch (err) {
    console.error('GET /api/dashboard error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
});

//srver
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
