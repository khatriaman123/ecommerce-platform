import assert from 'node:assert/strict';
import test from 'node:test';
import { validateApiBaseUrl } from '../src/services/validateApiBaseUrl.js';

test('production API URL requires a public HTTPS origin without credentials', () => {
  assert.doesNotThrow(
    () => validateApiBaseUrl('https://api.example.com/api'),
  );
  assert.throws(() => validateApiBaseUrl(''), /must be set/);
  assert.throws(
    () => validateApiBaseUrl('http://api.example.com/api'),
    /public HTTPS/,
  );
  assert.throws(
    () => validateApiBaseUrl('https://localhost:5000/api'),
    /public HTTPS/,
  );
  assert.throws(
    () => validateApiBaseUrl('https://user:pass@api.example.com/api'),
    /without credentials/,
  );
});
