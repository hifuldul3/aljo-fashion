import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isStrongPassword } from '../src/lib/password-policy';

describe('password policy', () => {
  it('requires 12 to 128 characters with mixed case, a number, and a symbol', () => {
    assert.equal(isStrongPassword('LongSafePassword9!'), true);
    assert.equal(isStrongPassword('short9!A'), false);
    assert.equal(isStrongPassword('longpasswordwithoutnumber!'), false);
    assert.equal(isStrongPassword('LongPasswordWithoutSymbol9'), false);
    assert.equal(isStrongPassword('longpassword9!'), false);
    assert.equal(isStrongPassword('A'.repeat(129) + 'a9!'), false);
    assert.equal(isStrongPassword(null), false);
  });
});
