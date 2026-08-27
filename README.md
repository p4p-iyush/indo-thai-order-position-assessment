# Order Update & Position Maintaining Services

Two independent Node.js services that process a stream of trading order updates
and maintain the net position per symbol.

- **order-service** — reads `order_updates.csv` line by line, validates and
  deduplicates rows, and sends valid events to the Position Service at a
  throttled rate.
- **position-service** — receives events over HTTP, maintains an in-memory net
  position per symbol, and exposes `GET /position`.

## Architecture & Communication Choice

- **Two separate processes** communicating over **plain HTTP (JSON)**.
  HTTP was chosen because it needs no extra infrastructure (no broker to
  install/run), it's simple to test with `curl`/`supertest`, and the task
  explicitly allows it. For this scale (1000+ rows, 50 events/sec) a message
  broker would be unnecessary overhead.
- **Event payload** sent on `POST /events`:
  ```json
  { "event_id": "evt-0001", "symbol": "RELIANCE", "transaction_type": "BUY", "quantity": 90 }
  ```
- **Delivery errors**: if the Position Service is unreachable or returns a
  non-2xx response, the Order Service logs `[SEND FAILED]` or `[SEND ERROR]`
  and moves on to the next row. It does not retry or crash.
- **Delivery limitations**: delivery is at-most-once from the Order Service's
  perspective — there is no retry/queue, so if the Position Service is down
  when an event is sent, that event is lost for the run. Per the assessment
  spec, durable delivery and exactly-once guarantees are out of scope.
- **Idempotency**: both services independently track seen `event_id`s in
  memory (a `Set`). This state resets on restart, which is acceptable per the
  spec.
- **Concurrency safety**: Node.js is single-threaded, so `POST /events` and
  `GET /position` handlers never run in parallel with each other — writes and
  reads to the in-memory `positions` object are naturally serialized.

## Setup

```bash
# Position service
cd position-service
npm init -y
npm i express
npm i -D jest supertest

# Order service
cd ../order-service
npm init -y
```

Place your CSV at `data/order_updates.csv` (relative to the project root).

## Running

Start the Position Service first (it must be up before the Order Service sends events):

```bash
cd position-service
PORT=4000 node index.js
```

In a second terminal, run the Order Service:

```bash
cd order-service
CSV_PATH=../data/order_updates.csv POSITION_SERVICE_URL=http://localhost:4000 THROTTLE_RATE=50 node index.js
```

## Configuration

| Variable | Service | Default | Description |
|---|---|---|---|
| `PORT` | position-service | `4000` | Port the Position Service listens on |
| `CSV_PATH` | order-service | `../data/order_updates.csv` | Path to input CSV |
| `POSITION_SERVICE_URL` | order-service | `http://localhost:4000` | Base URL of the Position Service |
| `THROTTLE_RATE` | order-service | `50` | Max events sent per second |

## Tests

```bash
cd position-service
npm test

cd ../order-service
npm test
```

## Example API Usage

```bash
curl -X POST http://localhost:4000/events \
  -H "Content-Type: application/json" \
  -d '{"event_id":"evt-0001","symbol":"RELIANCE","transaction_type":"BUY","quantity":90}'

curl http://localhost:4000/position
```

Example response:

```json
{ "RELIANCE": 90, "TCS": -75 }
```

## Known Limitations

- No persistence — all state is in memory and resets on restart, as specified.
- No retry logic if a POST from the Order Service to the Position Service fails.
- Throttling uses a simple fixed delay between sends (~20ms at 50/sec), not a
  strict token-bucket algorithm — sufficient per the spec's "sub-millisecond
  timing not required" note.
- CSV parsing is a simple comma split; it does not handle quoted fields
  containing commas (not needed for the given data format).