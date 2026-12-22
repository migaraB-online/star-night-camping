import { describe, expect, it } from 'vitest';
import { stockKey } from './contracts.js';

describe('stockKey', () => {
  it('gives renting and buying the same item one key', () => {
    expect(stockKey({ type: 'EQUIPMENT_RENTAL', id: 'tent-1' })).toBe(
      stockKey({ type: 'EQUIPMENT_SALE', id: 'tent-1' }),
    );
  });

  it('keeps other items and types apart', () => {
    const keys = [
      stockKey({ type: 'EQUIPMENT_RENTAL', id: '1' }),
      stockKey({ type: 'EQUIPMENT_RENTAL', id: '2' }),
      stockKey({ type: 'PACKAGE', id: '1' }),
    ];
    expect(new Set(keys).size).toBe(3);
  });
});
