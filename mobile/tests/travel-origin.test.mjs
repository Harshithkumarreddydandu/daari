import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTravelOrigin } from '../src/travel-origin.mjs';

test('resolveTravelOrigin keeps configured build origin even when SafetyCloud is cleared or customized', () => {
  assert.equal(resolveTravelOrigin('https://daari-cloud.onrender.com/', ''), 'https://daari-cloud.onrender.com');
  assert.equal(
    resolveTravelOrigin('https://daari-cloud.onrender.com', 'https://private-safety.example'),
    'https://daari-cloud.onrender.com',
  );
  assert.equal(resolveTravelOrigin('', 'https://private-safety.example'), 'https://private-safety.example');
  assert.equal(resolveTravelOrigin('', ''), '');
  assert.throws(() => resolveTravelOrigin('http://insecure.example', ''), /HTTPS/);
});
