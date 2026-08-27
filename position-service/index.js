const express = require('express');

const PORT = process.env.PORT || 4000;

const positions = {};      // { SYMBOL: netQuantity }
const seenEventIds = new Set();

function applyEvent(event) {
  const { event_id, symbol, transaction_type, quantity } = event;

  if (seenEventIds.has(event_id)) {
    console.log(`[DUPLICATE] Ignored duplicate event_id=${event_id}`);
    return false;
  }

  seenEventIds.add(event_id);

  if (!(symbol in positions)) {
    positions[symbol] = 0;
  }

  if (transaction_type === 'BUY') {
    positions[symbol] += quantity;
  } else if (transaction_type === 'SELL') {
    positions[symbol] -= quantity;
  }

  console.log(`[ACCEPTED] ${event_id} ${transaction_type} ${quantity} ${symbol} -> new position: ${positions[symbol]}`);
  return true;
}

function getPositions() {
  return { ...positions };
}

const app = express();
app.use(express.json());

app.post('/events', (req, res) => {
  const event = req.body;

  if (!event || !event.event_id || !event.symbol || !event.transaction_type || event.quantity == null) {
    console.error('[REJECTED] Malformed event payload:', event);
    return res.status(400).json({ error: 'Malformed event payload' });
  }

  const applied = applyEvent(event);
  return res.status(200).json({ applied });
});

app.get('/position', (req, res) => {
  res.status(200).json(getPositions());
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Position Service listening on port ${PORT}`);
  });
}

module.exports = { app, applyEvent, getPositions };