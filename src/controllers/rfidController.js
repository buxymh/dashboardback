// src/controllers/rfidController.js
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

    // ── 2. FIND CARD ─────────────────────────────────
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
        message:    'Card not activated — please recharge first',
        timestamp:  new Date().toISOString()
      });
    }

    // ── 4. FIND CURRENT STATION ──────────────────────
    const currentStation = await Station.findByPk(station_id);

    if (!currentStation) {
      return res.status(404).json({
        authorized: false,
        reason:     'station_not_found',
        message:    'Station not found',
        timestamp:  new Date().toISOString()
      });
    }

    // ── 5. FIND LINE ─────────────────────────────────
    const line = await Line.findByPk(currentStation.line_id);

    if (!line) {
      return res.status(404).json({
        authorized: false,
        reason:     'line_not_found',
        message:    'Line not found for this station',
        timestamp:  new Date().toISOString()
      });
    }

    // ── 6. PARSE VALUES ──────────────────────────────
    const cardJSON    = JSON.parse(JSON.stringify(card));
    const lineJSON    = JSON.parse(JSON.stringify(line));
    const stationJSON = JSON.parse(JSON.stringify(currentStation));

    const fareType   = lineJSON.fare_type;
    const baseFare   = parseFloat(lineJSON.base_fare);
    const maxFare    = parseFloat(lineJSON.max_fare);
    const pricePerKm = parseFloat(lineJSON.price_per_km);
    const balance    = isNaN(parseFloat(cardJSON.balance)) ? 0 : parseFloat(cardJSON.balance);
    const endDist    = parseFloat(stationJSON.distance) || 0;

    console.log(`Line:    ${lineJSON.name} (${fareType})`);
    console.log(`Station: ${stationJSON.name} | Distance: ${endDist} km`);
    console.log(`Balance: ${balance} DZD`);

    // ════════════════════════════════════════════════
    // FIXED FARE
    // ════════════════════════════════════════════════
    if (fareType === 'FIXED') {

      // Check if card has an open trip — deny boarding
      const openTrip = await Transaction.findOne({
        where: { card_uid, status: 'IN PROGRESS' },
        order: [['transaction_id', 'DESC']]
      });

      if (openTrip) {
        console.log('Result: DENIED — open trip exists on distance line');
        return res.json({
          authorized: false,
          reason:     'open_trip_exists',
          message:    'Please tap out from your previous trip first',
          timestamp:  new Date().toISOString()
        });
      }

      // Check balance
      if (balance < baseFare) {
        console.log(`Result: DENIED — insufficient balance (${balance} < ${baseFare})`);
        return res.json({
          authorized:      false,
          reason:          'insufficient_balance',
          message:         'Insufficient balance',
          current_balance: balance,
          required:        baseFare,
          timestamp:       new Date().toISOString()
        });
      }

      // Deduct fare
      const newBalance = parseFloat((balance - baseFare).toFixed(2));
      await card.update({ balance: newBalance });

      // Create COMPLETED transaction
      await Transaction.create({
        type:       'ride',
        amount:     baseFare,
        card_uid:   card_uid,
        device_uid: device_uid,
        station_id: station_id,
        status:     'COMPLETED',
        distance:   0,
        timestamp:  new Date()
      });

      await ActivityLog.create({
        action: `Card ${card_uid} used at "${stationJSON.name}" — ${baseFare} DZD (FIXED)`
      });

      console.log(`Result: GRANTED — fare: ${baseFare} DZD | new balance: ${newBalance} DZD`);

      return res.json({
        authorized:    true,
        type:          'fixed_ride',
        reason:        'access_granted',
        message:       'Access granted',
        card_uid:      card_uid,
        fare_deducted: baseFare,
        new_balance:   newBalance,
        station:       stationJSON.name,
        line:          lineJSON.name,
        timestamp:     new Date().toISOString()
      });
    }

    // ════════════════════════════════════════════════
    // DISTANCE FARE
    // ════════════════════════════════════════════════
    if (fareType === 'DISTANCE') {

      // Check for open trip
      const openTrip = await Transaction.findOne({
        where: { card_uid, status: 'IN PROGRESS' },
        order: [['transaction_id', 'DESC']]
      });

      console.log('Open trip found:', openTrip ? JSON.parse(JSON.stringify(openTrip)) : 'none');

      // ── TAP-OUT ───────────────────────────────────
      if (openTrip) {
        console.log('TAP-OUT detected');

        const openTripJSON = JSON.parse(JSON.stringify(openTrip));

        // Get start station
        const startStation     = await Station.findByPk(openTripJSON.station_id);
        const startStationJSON = JSON.parse(JSON.stringify(startStation));
        const startDist        = parseFloat(startStationJSON.distance) || 0;

        console.log(`Start: ${startStationJSON.name} (${startDist} km)`);
        console.log(`End:   ${stationJSON.name} (${endDist} km)`);

        // Calculate trip
        const tripDistance = parseFloat(Math.abs(endDist - startDist).toFixed(2));
        const fareAmount   = parseFloat((baseFare + (tripDistance * pricePerKm)).toFixed(2));
        const finalFare    = parseFloat(Math.min(fareAmount, maxFare).toFixed(2));
        const refund       = parseFloat((maxFare - finalFare).toFixed(2));
        const newBalance   = parseFloat((balance + refund).toFixed(2));

        console.log(`Distance: ${tripDistance} km`);
        console.log(`Fare:     ${finalFare} DZD`);
        console.log(`Refund:   ${refund} DZD`);
        console.log(`Balance:  ${balance} → ${newBalance} DZD`);

        // Refund to card
        await card.update({ balance: newBalance });

        // Create new COMPLETED transaction for tap-out
        await Transaction.create({
          type:       'ride',
          amount:     finalFare,
          card_uid:   card_uid,
          device_uid: device_uid,
          station_id: station_id,
          status:     'COMPLETED',
          distance:   tripDistance,
          timestamp:  new Date()
        });

        await openTrip.update({ status: 'COMPLETED' });

        await ActivityLog.create({
          action: `Card ${card_uid} tapped out at "${stationJSON.name}" — ${tripDistance}km — ${finalFare} DZD — ${refund} DZD refunded`
        });

        console.log('Result: TAP-OUT SUCCESS');

        return res.json({
          authorized:    true,
          type:          'tap_out',
          reason:        'access_granted',
          message:       'Tap-out successful',
          card_uid:      card_uid,
          start_station: startStationJSON.name,
          end_station:   stationJSON.name,
          distance_km:   tripDistance,
          fare_charged:  finalFare,
          refund:        refund,
          new_balance:   newBalance,
          timestamp:     new Date().toISOString()
        });
      }

      // ── TAP-IN ────────────────────────────────────
      console.log('TAP-IN detected');

      // Check balance >= max_fare
      if (balance < maxFare) {
        console.log(`Result: DENIED — insufficient balance (${balance} < ${maxFare})`);
        return res.json({
          authorized:      false,
          reason:          'insufficient_balance',
          message:         `Insufficient balance — need at least ${maxFare} DZD to board`,
          current_balance: balance,
          required:        maxFare,
          timestamp:       new Date().toISOString()
        });
      }

      // Deduct max_fare
      const newBalance = parseFloat((balance - maxFare).toFixed(2));
      await card.update({ balance: newBalance });

      // Create IN PROGRESS transaction
      await Transaction.create({
        type:       'ride',
        amount:     maxFare,
        card_uid:   card_uid,
        device_uid: device_uid,
        station_id: station_id,
        status:     'IN PROGRESS',
        distance:   0,
        timestamp:  new Date()
      });

      await ActivityLog.create({
        action: `Card ${card_uid} tapped in at "${stationJSON.name}" — ${maxFare} DZD held`
      });

      console.log(`Result: TAP-IN SUCCESS — ${maxFare} DZD held | balance: ${newBalance} DZD`);

      return res.json({
        authorized:   true,
        type:         'tap_in',
        reason:       'access_granted',
        message:      'Tap-in successful — please tap out at your destination',
        card_uid:     card_uid,
        amount_held:  maxFare,
        new_balance:  newBalance,
        station:      stationJSON.name,
        line:         lineJSON.name,
        timestamp:    new Date().toISOString()
      });
    }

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