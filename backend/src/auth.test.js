import assert from 'node:assert/strict'
import test from 'node:test'
import { hashPassword, validateCredentials, verifyPassword } from './services/authService.js'

test('password hashes verify the original password without storing it directly', async () => {
  const password = 'WellNexa-test-password-42'
  const hash = await hashPassword(password)

  assert.notEqual(hash, password)
  assert.match(hash, /^scrypt\$32768\$8\$1\$/)
  assert.equal(await verifyPassword(password, hash), true)
  assert.equal(await verifyPassword('a-different-password', hash), false)
})

test('signup validates name, email, and password length', () => {
  assert.equal(validateCredentials({ name: 'A', email: 'user@example.com', password: 'long-password-123' }, true), 'Enter a name between 2 and 100 characters.')
  assert.equal(validateCredentials({ name: 'WellNexa User', email: 'not-an-email', password: 'long-password-123' }, true), 'Enter a valid email address.')
  assert.equal(validateCredentials({ name: 'WellNexa User', email: 'user@example.com', password: 'short' }, true), 'Password must be between 6 and 128 characters.')
  assert.equal(validateCredentials({ name: 'WellNexa User', email: 'user@example.com', password: 'long-password-123' }, true), '')
})
