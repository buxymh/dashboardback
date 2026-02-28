const { Card, Station, Line, Transaction, ActivityLog } = require('../models/associations');

const verifycard = async (req, res) => {
  try {
    const { card_uid, station_id, device_uid } = req.body;

    //validate req
    if (!card_uid || !station_id || !device_uid) {
      return res.status(400).json({
        authorized: false,
        reason: 'missing_fields',
        message: 'card_uid, station_id and device_uid are required'
      });
    }

    console.log("RFID scan");
    console.log(`Card: ${card_uid}`);
    console.log(`Station: ${station_id}`);
    console.log(`Device: ${device_uid}`);
    console.log(`Time: ${new Date().toLocaleString()}`);

    //find card
    const card = await Card.findOne({ where: { card_uid } });

    if (!card) {
      console.log('Result: DENIED — card not found');
      return res.json({
        authorized: false,
        reason: 'card_not_found',
        message: 'Card not found in system',
        timestamp: new Date().toISOString()
      });
    }

    //check status
    if (card.status === 'blocked') {
      console.log('Result: DENIED — card blocked');
      return res.json({
        authorized: false,
        reason: 'card_blocked',
        message: 'card is blocked',
        timestamp:  new Date().toISOString()
      });
    }

    if (card.status === 'inactive') {
      console.log('Result: DENIED — card inactive');
      return res.json({
        authorized: false,
        reason: 'card_inactive',
        message: 'card not activated!',
        timestamp: new Date().toISOString()
      });
    }

    //find station
    const currentStation = await Station.findByPk(station_id);

    if (!currentStation) {
      return res.status(404).json({
        authorized: false,
        reason: 'station_not_found',
        message: 'station not found',
        timestamp: new Date().toISOString()
      });
    }

    //find line
    const line = await Line.findByPk(currentStation.line_id);

    if (!line) {
      return res.status(404).json({
        authorized: false,
        reason: 'line_not_found',
        message: 'line not found',
        timestamp:  new Date().toISOString()
      });
    }

    const cardJSON = JSON.parse(JSON.stringify(card));
    const lineJSON = JSON.parse(JSON.stringify(line));
    const stationJSON = JSON.parse(JSON.stringify(currentStation));

    const fareType = lineJSON.fare_type;
    const baseFare = parseFloat(lineJSON.base_fare);
    const maxFare = parseFloat(lineJSON.max_fare);
    const pricePerKm = parseFloat(lineJSON.price_per_km);
    const balance = isNaN(parseFloat(cardJSON.balance)) ? 0 : parseFloat(cardJSON.balance);
    const endDist = parseFloat(stationJSON.distance) || 0;

    console.log(`Line: ${lineJSON.name} (${fareType})`);
    console.log(`Station: ${stationJSON.name} | Distance: ${endDist} km`);
    console.log(`Balance: ${balance} DZD`);

    //fixed fare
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
          reason: 'open_trip_exists',
          message: 'tap out from your previous trip first',
          timestamp: new Date().toISOString()
        });
      }

      if (balance < baseFare) {
        console.log(`Result: DENIED — insufficient balance (${balance} < ${baseFare})`);
        return res.json({
          authorized: false,
          reason: 'insufficient_balance',
          message: 'insufficient balance',
          current_balance: balance,
          required: baseFare,
          timestamp: new Date().toISOString()
        });
      }
      const newBalance = parseFloat((balance - baseFare).toFixed(2));
      await card.update({ balance: newBalance });

      await Transaction.create({
        type: 'ride',
        amount: baseFare,
        card_uid: card_uid,
        device_uid: device_uid,
        station_id: station_id,
        status: 'COMPLETED',
        distance: 0,
        timestamp: new Date()
      });

      await ActivityLog.create({
        action: `Card ${card_uid} used at "${stationJSON.name}" — ${baseFare} DZD (FIXED)`
      });

      console.log(`Result: GRANTED — fare: ${baseFare} DZD | new balance: ${newBalance} DZD`);

      return res.json({
        authorized: true,
        type: 'fixed_ride',
        reason: 'access_granted',
        message: 'access granted',
        card_uid: card_uid,
        fare_deducted: baseFare,
        new_balance: newBalance,
        station: stationJSON.name,
        line: lineJSON.name,
        timestamp: new Date().toISOString()
      });
    }

    //distance fare
    if (fareType === 'DISTANCE') {

      // Check for open trip
      const openTrip = await Transaction.findOne({
        where: { card_uid, status: 'IN PROGRESS' },
        order: [['transaction_id', 'DESC']]
      });

      console.log('Open trip found:', openTrip ? JSON.parse(JSON.stringify(openTrip)) : 'none');

      //tap-out
      if (openTrip) {
        console.log('TAP-OUT detected');

        const openTripJSON = JSON.parse(JSON.stringify(openTrip));

        const startStation = await Station.findByPk(openTripJSON.station_id);
        const startStationJSON = JSON.parse(JSON.stringify(startStation));
        const startDist = parseFloat(startStationJSON.distance) || 0;

        console.log(`Start: ${startStationJSON.name} (${startDist} km)`);
        console.log(`End: ${stationJSON.name} (${endDist} km)`);

        const tripDistance = parseFloat(Math.abs(endDist - startDist).toFixed(2));
        const fareAmount = parseFloat((baseFare + (tripDistance * pricePerKm)).toFixed(2));
        const finalFare = parseFloat(Math.min(fareAmount, maxFare).toFixed(2));
        const refund = parseFloat((maxFare - finalFare).toFixed(2));
        const newBalance = parseFloat((balance + refund).toFixed(2));

        console.log(`Distance: ${tripDistance} km`);
        console.log(`Fare: ${finalFare} DZD`);
        console.log(`Refund: ${refund} DZD`);
        console.log(`Balance: ${balance} → ${newBalance} DZD`);

        await card.update({ balance: newBalance });

        await Transaction.create({
          type: 'ride',
          amount: finalFare,
          card_uid: card_uid,
          device_uid: device_uid,
          station_id: station_id,
          status: 'COMPLETED',
          distance: tripDistance,
          timestamp: new Date()
        });

        await openTrip.update({ status: 'COMPLETED' });

        await ActivityLog.create({
          action: `Card ${card_uid} tapped out at "${stationJSON.name}" — ${tripDistance}km — ${finalFare} DZD — ${refund} DZD refunded`
        });

        console.log('Result: TAP-OUT SUCCESS');

        return res.json({
          authorized: true,
          type: 'tap_out',
          reason: 'access_granted',
          message: 'Tap-out successful',
          card_uid: card_uid,
          start_station: startStationJSON.name,
          end_station: stationJSON.name,
          distance_km: tripDistance,
          fare_charged: finalFare,
          refund: refund,
          new_balance: newBalance,
          timestamp: new Date().toISOString()
        });
      }

      //tap-in
      console.log('TAP-IN detected');

      if (balance < maxFare) {
        console.log(`Result: DENIED — insufficient balance (${balance} < ${maxFare})`);
        return res.json({
          authorized: false,
          reason: 'insufficient_balance',
          message: `Insufficient balance — need at least ${maxFare} DZD to board`,
          current_balance: balance,
          required: maxFare,
          timestamp: new Date().toISOString()
        });
      }
      const newBalance = parseFloat((balance - maxFare).toFixed(2));
      await card.update({ balance: newBalance });

      await Transaction.create({
        type: 'ride',
        amount: maxFare,
        card_uid: card_uid,
        device_uid: device_uid,
        station_id: station_id,
        status: 'IN PROGRESS',
        distance: 0,
        timestamp: new Date()
      });

      await ActivityLog.create({
        action: `Card ${card_uid} tapped in at "${stationJSON.name}" — ${maxFare} DZD held`
      });

      console.log(`Result: TAP-IN SUCCESS — ${maxFare} DZD held | balance: ${newBalance} DZD`);

      return res.json({
        authorized: true,
        type: 'tap_in',
        reason: 'access_granted',
        message: 'Tap-in successful — please tap out at your destination',
        card_uid: card_uid,
        amount_held: maxFare,
        new_balance: newBalance,
        station: stationJSON.name,
        line: lineJSON.name,
        timestamp: new Date().toISOString()
      });
    }

  } catch (err) {
    console.error('verifycard error:', err.message);
    res.status(500).json({
      authorized: false,
      reason: 'server_error',
      message: 'Server error',
      timestamp:  new Date().toISOString()
    });
  }
};

module.exports = { verifycard };



//mb3d zid "CLOSED" f status te3 transaction!!!!!!!!!!!