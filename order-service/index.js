const fs = require('fs');
const readline = require('readline');

// ---- Config ----
const CSV_PATH = process.env.CSV_PATH || '../data/order_updates.csv';
const POSITION_SERVICE_URL = process.env.POSITION_SERVICE_URL || 'http://localhost:4000';
const EVENTS_PER_SECOND = Number(process.env.THROTTLE_RATE) || 50;
const DELAY_MS = 1000 / EVENTS_PER_SECOND;

const seenEventIds = new Set();

// ---- Validation ----
function validateRow(row, seenIds = seenEventIds) {
  const { event_id, symbol, transaction_type, quantity } = row;

  if (!event_id || event_id.trim() === '') {
    return { valid: false, reason: 'Blank event_id' };
  }
  if (!symbol || symbol.trim() === '') {
    return { valid: false, reason: 'Blank symbol' };
  }
  if (transaction_type !== 'BUY' && transaction_type !== 'SELL') {
    return { valid: false, reason: `Invalid transaction_type: ${transaction_type}` };
  }

  const qty = Number(quantity);
  if (
    quantity === undefined ||
    quantity === null ||
    quantity.toString().trim() === '' ||
    !Number.isInteger(qty) ||
    qty <= 0
  ) {
    return { valid: false, reason: `Invalid quantity: ${quantity}` };
  }

  if (seenIds.has(event_id)) {
    return { valid: false, reason: `Duplicate event_id: ${event_id}` };
  }

  return {
    valid: true,
    event: { event_id, symbol, transaction_type, quantity: qty }
  };
}

// ---- Send one event to Position Service ----
async function sendEvent(event) {
  try {
    const res = await fetch(`${POSITION_SERVICE_URL}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(event)
    });
    if (!res.ok) {
      console.error(`[SEND FAILED] ${event.event_id} - HTTP ${res.status}`);
      return;
    }
    console.log(`[SENT] ${event.event_id} ${event.transaction_type} ${event.quantity} ${event.symbol}`);
  } catch (err) {
    console.error(`[SEND ERROR] ${event.event_id} - ${err.message}`);
  }
}

// ---- Sleep helper for throttling ----
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ---- Main: read CSV line by line, validate, throttle-send ----
async function processFile(filePath) {
  const fileStream = fs.createReadStream(filePath);
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  let headers = null;

  for await (const line of rl) {
    if (line.trim() === '') continue;

    const columns = line.split(',').map(c => c.trim());

    if (!headers) {
      headers = columns;
      continue;
    }

    const row = {};
    headers.forEach((h, i) => { row[h] = columns[i]; });

    const result = validateRow(row, seenEventIds);

    if (!result.valid) {
      console.warn(`[REJECTED] ${JSON.stringify(row)} - Reason: ${result.reason}`);
      continue;
    }

    seenEventIds.add(result.event.event_id);
    console.log(`[ACCEPTED] ${result.event.event_id}`);

    await sendEvent(result.event);
    await sleep(DELAY_MS);
  }

  console.log('[DONE] Input processing complete.');
}

if (require.main === module) {
  processFile(CSV_PATH).catch(err => {
    console.error('[FATAL] Failed to process file:', err.message);
  });
}

module.exports = { validateRow, processFile };