const request = require('supertest');
const { app, applyEvent } = require('./index');

describe('POST /events and GET /position', () => {
  test('BUY and SELL update positions correctly', async () => {
    await request(app).post('/events').send({
      event_id: 'evt-100', symbol: 'RELIANCE', transaction_type: 'BUY', quantity: 90
    });
    await request(app).post('/events').send({
      event_id: 'evt-101', symbol: 'TCS', transaction_type: 'SELL', quantity: 75
    });

    const res = await request(app).get('/position');
    expect(res.body.RELIANCE).toBe(90);
    expect(res.body.TCS).toBe(-75);
  });

  test('duplicate event_id is ignored', async () => {
    await request(app).post('/events').send({
      event_id: 'evt-200', symbol: 'INFY', transaction_type: 'BUY', quantity: 30
    });
    await request(app).post('/events').send({
      event_id: 'evt-200', symbol: 'INFY', transaction_type: 'BUY', quantity: 999
    });

    const res = await request(app).get('/position');
    expect(res.body.INFY).toBe(30); // second one ignored
  });

  test('malformed event is rejected with 400', async () => {
    const res = await request(app).post('/events').send({ symbol: 'TCS' }); // missing fields
    expect(res.status).toBe(400);
  });

  test('zero net position is valid and returned', async () => {
    await request(app).post('/events').send({
      event_id: 'evt-300', symbol: 'ITC', transaction_type: 'BUY', quantity: 10
    });
    await request(app).post('/events').send({
      event_id: 'evt-301', symbol: 'ITC', transaction_type: 'SELL', quantity: 10
    });

    const res = await request(app).get('/position');
    expect(res.body.ITC).toBe(0);
  });

  test('multiple symbols tracked independently', async () => {
    await request(app).post('/events').send({
      event_id: 'evt-400', symbol: 'HDFCBANK', transaction_type: 'BUY', quantity: 60
    });
    await request(app).post('/events').send({
      event_id: 'evt-401', symbol: 'ICICIBANK', transaction_type: 'SELL', quantity: 45
    });

    const res = await request(app).get('/position');
    expect(res.body.HDFCBANK).toBe(60);
    expect(res.body.ICICIBANK).toBe(-45);
  });
});