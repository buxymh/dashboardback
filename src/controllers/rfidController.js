// src/controllers/rfidController.js
// Handles RFID card verification at stations
// Called by ESP8266 when a card is scanned

const { Card, Station, Line, Transaction, ActivityLog } = require('../models/associations');

const verifyCard = async (req, res) => {
  try {
    const { card_uid, station_id, device_uid } = req.body;

    // ── 1. VALIDATE REQUEST ──────────────────────────
    if (!card_uid || !station_id || !device_uid) {
      return res.status(400).json({
        authorized: false,
        reason:     'missing_fields',
        message:    'card_uid, station_id and device_uid are required'
      });
    }

    console.log(`\n--- RFID Scan ---`);
    console.log(`Card:    ${card_uid}`);
    console.log(`Station: ${station_id}`);
    console.log(`Device:  ${device_uid}`);
    console.log(`Time:    ${new Date().toLocaleString()}`);

    // ── 2. FIND THE CARD ─────────────────────────────
    const card = await Card.findOne({ where: { card_uid } });

    if (!card) {
      console.log('Result: DENIED — card not found');
      return res.json({
        authorized: false,
        reason:     'card_not_found',
        message:    'Card not found in system',
        timestamp:  new Date().toISOString()
      });
    }

    // ── 3. CHECK CARD STATUS ─────────────────────────
    if (card.status === 'blocked') {
      console.log('Result: DENIED — card blocked');
      return res.json({
        authorized: false,
        reason:     'card_blocked',
        message:    'Card is blocked — contact admin',
        timestamp:  new Date().toISOString()
      });
    }

    if (card.status === 'inactive') {
      console.log('Result: DENIED — card inactive');
      return res.json({
        authorized: false,
        reason:     'card_inactive',
        message:    'Card is not activated yet — please recharge first',
        timestamp:  new Date().toISOString()
      });
    }

    // ── 4. FIND STATION AND ITS LINE ─────────────────
    const station = await Station.findByPk(station_id, {
      include: [{
        model: Line,
        as:    'line',
        attributes: ['line_id', 'name', 'type', 'fare_type', 'base_fare']
      }]
    });

    if (!station) {
      console.log('Result: ERROR — station not found');
      return res.status(404).json({
        authorized: false,
        reason:     'station_not_found',
        message:    'Station not found',
        timestamp:  new Date().toISOString()
      });
    }

    if (!station.line) {
      console.log('Result: ERROR — line not found');
      return res.status(404).json({
        authorized: false,
        reason:     'line_not_found',
        message:    'Line not found for this station',
        timestamp:  new Date().toISOString()
      });
    }

    // ── 5. GET FARE ──────────────────────────────────────
    const lineJSON = JSON.parse(JSON.stringify(station.line));
    const cardJSON = JSON.parse(JSON.stringify(card));

    console.log('lineJSON:', lineJSON);
    console.log('cardJSON:', cardJSON);

    const fare           = parseFloat(lineJSON.base_fare);
    const currentBalance = isNaN(parseFloat(cardJSON.balance)) ? 0 : parseFloat(cardJSON.balance);

    console.log(`Line:    ${lineJSON.name} (${lineJSON.type})`);
    console.log(`Fare:    ${fare} DZD`);
    console.log(`Balance: ${currentBalance} DZD`);

    // ── 6. CHECK BALANCE ─────────────────────────────
    if (currentBalance < fare) {
      console.log('Result: DENIED — insufficient balance');
      return res.json({
        authorized:      false,
        reason:          'insufficient_balance',
        message:         'Insufficient balance',
        current_balance: currentBalance,
        required:        fare,
        timestamp:       new Date().toISOString()
      });
    }

    // ── 7. DEDUCT FARE ───────────────────────────────
    const newBalance = currentBalance - fare;
    await card.update({ balance: newBalance });

    // ── 8. RECORD TRANSACTION ────────────────────────
    await Transaction.create({
      type:       'ride',
      amount:     fare,
      card_uid:   card_uid,
      device_uid: device_uid,
      station_id: station_id,
      status:     'COMPLETED',
      timestamp:  new Date()
    });

    // ── 9. LOG ACTIVITY ──────────────────────────────
    await ActivityLog.create({
      action: `Card ${card_uid} used at station "${station.name}" — ${fare} DZD deducted`
    });

    console.log(`Result: GRANTED — new balance: ${newBalance} DZD`);

    // ── 10. RESPOND TO ESP8266 ───────────────────────
    res.json({
      authorized:      true,
      reason:          'access_granted',
      message:         'Access granted',
      card_uid:        card_uid,
      fare_deducted:   fare,
      new_balance:     newBalance,
      station:         station.name,
      line:            station.line.name,
      timestamp:       new Date().toISOString()
    });

  } catch (err) {
    console.error('verifyCard error:', err.message);
    res.status(500).json({
      authorized: false,
      reason:     'server_error',
      message:    'Server error',
      timestamp:  new Date().toISOString()
    });
  }
};

module.exports = { verifyCard };