const { validateRow } = require('./index');

describe('validateRow', () => {
  test('valid BUY row is accepted', () => {
    const result = validateRow({ event_id: 'evt-1', symbol: 'RELIANCE', transaction_type: 'BUY', quantity: '90' });
    expect(result.valid).toBe(true);
    expect(result.event).toEqual({ event_id: 'evt-1', symbol: 'RELIANCE', transaction_type: 'BUY', quantity: 90 });
  });

  test('valid SELL row is accepted', () => {
    const result = validateRow({ event_id: 'evt-2', symbol: 'TCS', transaction_type: 'SELL', quantity: '75' });
    expect(result.valid).toBe(true);
  });

  test('blank event_id is rejected', () => {
    const result = validateRow({ event_id: '', symbol: 'TCS', transaction_type: 'BUY', quantity: '10' });
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/event_id/);
  });

  test('blank symbol is rejected', () => {
    const result = validateRow({ event_id: 'evt-3', symbol: '', transaction_type: 'BUY', quantity: '10' });
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/symbol/);
  });

  test('invalid transaction_type is rejected', () => {
    const result = validateRow({ event_id: 'evt-4', symbol: 'TCS', transaction_type: 'HOLD', quantity: '10' });
    expect(result.valid).toBe(false);
    expect(result.reason).toMatch(/transaction_type/);
  });

  test('zero quantity is rejected', () => {
    const result = validateRow({ event_id: 'evt-5', symbol: 'TCS', transaction_type: 'BUY', quantity: '0' });
    expect(result.valid).toBe(false);
  });

  test('negative quantity is rejected', () => {
    const result = validateRow({ event_id: 'evt-6', symbol: 'TCS', transaction_type: 'BUY', quantity: '-5' });
    expect(result.valid).toBe(false);
  });

  test('non-integer quantity is rejected', () => {
    const result = validateRow({ event_id: 'evt-7', symbol: 'TCS', transaction_type: 'BUY', quantity: '12.5' });
    expect(result.valid).toBe(false);
  });

  test('blank quantity is rejected', () => {
    const result = validateRow({ event_id: 'evt-8', symbol: 'TCS', transaction_type: 'BUY', quantity: '' });
    expect(result.valid).toBe(false);
  });

  test('duplicate event_id is rejected on second occurrence', () => {
    const seenIds = new Set();
    const row = { event_id: 'evt-9', symbol: 'TCS', transaction_type: 'BUY', quantity: '10' };

    const first = validateRow(row, seenIds);
    expect(first.valid).toBe(true);

    seenIds.add(first.event.event_id);

    const second = validateRow(row, seenIds);
    expect(second.valid).toBe(false);
    expect(second.reason).toMatch(/Duplicate/);
  });
});