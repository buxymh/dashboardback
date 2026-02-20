const { Line, Station, Device, ActivityLog } = require('../models/associations');
const sequelize = require('../config/db');

// GET /api/lines
const getAllLines = async (req, res) => {
  try {
    const lines = await Line.findAll({
      include: [{
        model: Station,
        as: 'stations',
        attributes: ['station_id', 'name']
      }],
      order: [
        ['line_id', 'ASC'],
        [{ model: Station, as: 'stations' }, 'station_id', 'ASC']
      ]
    });

    res.json(lines);
  } catch (err) {
    console.error('getAllLines error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// POST /api/lines
const createLine = async (req, res) => {
  const t = await sequelize.transaction();

  try {
    const { name, type, stations } = req.body;

    if (!name || !type) {
      return res.status(400).json({ error: 'name and type are required' });
    }

    const line = await Line.create({ name, type }, { transaction: t });

    if (stations && stations.length > 0) {
      for (const stationName of stations) {
        await Station.create({
          line_id: line.line_id,
          name:    stationName
        }, { transaction: t });
      }
    }

    await t.commit();

    await ActivityLog.create({
      action: `Line "${name}" (${type}) created with ${stations?.length || 0} stations`
    });

    const createdLine = await Line.findByPk(line.line_id, {
      include: [{ model: Station, as: 'stations' }]
    });

    res.status(201).json(createdLine);
  } catch (err) {
    await t.rollback();
    console.error('createLine error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

// DELETE /api/lines/:id
const deleteLine = async (req, res) => {
  try {
    const { id } = req.params;

    const line = await Line.findByPk(id);

    if (!line) {
      return res.status(404).json({ error: 'Line not found' });
    }

    const lineName = line.name;

    await line.destroy();

    await ActivityLog.create({
      action: `Line "${lineName}" was deleted`
    });

    res.json({ message: 'Line deleted successfully' });
  } catch (err) {
    console.error('deleteLine error:', err.message);
    res.status(500).json({ error: 'Server error' });
  }
};

module.exports = {
  getAllLines,
  createLine,
  deleteLine
};