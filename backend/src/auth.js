import { promisify } from 'node:util'
import { createHash, randomBytes, scrypt as nodeScrypt, timingSafeEqual } from 'node:crypto'
import { pool } from './db.js'

const scrypt = promisify(nodeScrypt)
const sessionCookieName = 'wellnexa_session'
const sessionDurationMs = 7 * 24 * 60 * 60 * 1000
const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/api',
}

export function normalizeEmail(value) {
  return value.trim().toLowerCase()
}

export function validateCredentials({ name, email, password }, requireName = false) {
  if (requireName && (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100)) {
    return 'Enter a name between 2 and 100 characters.'
  }
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return 'Enter a valid email address.'
  }
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    return 'Password must be between 12 and 128 characters.'
  }
  return ''
}

export async function hashPassword(password) {
  const salt = randomBytes(16)
  const key = await scrypt(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  })
  return `scrypt$32768$8$1$${salt.toString('base64url')}$${key.toString('base64url')}`
}

export async function verifyPassword(password, storedHash) {
  const [, cost, blockSize, parallelization, encodedSalt, encodedKey] = storedHash.split('$')
  if (cost !== '32768' || blockSize !== '8' || parallelization !== '1') return false

  const salt = Buffer.from(encodedSalt, 'base64url')
  const expected = Buffer.from(encodedKey, 'base64url')
  const actual = await scrypt(password, salt, expected.length, {
    N: Number(cost),
    r: Number(blockSize),
    p: Number(parallelization),
    maxmem: 64 * 1024 * 1024,
  })
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

const hashSessionToken = (token) => createHash('sha256').update(token).digest('hex')

export async function createSession(profileId, response) {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + sessionDurationMs)
  await pool.execute(
    'INSERT INTO sessions (token_hash, profile_id, expires_at) VALUES (?, ?, ?)',
    [hashSessionToken(token), profileId, expiresAt],
  )
  response.cookie(sessionCookieName, token, {
    ...cookieOptions,
    maxAge: sessionDurationMs,
  })
}

export async function destroySession(request, response) {
  const token = request.cookies?.[sessionCookieName]
  if (token) {
    await pool.execute('DELETE FROM sessions WHERE token_hash = ?', [hashSessionToken(token)])
  }
  response.clearCookie(sessionCookieName, cookieOptions)
}

export async function requireAuth(request, response, next) {
  const token = request.cookies?.[sessionCookieName]
  if (!token) return response.status(401).json({ error: 'Please log in to continue.' })

  try {
    const [rows] = await pool.execute(
      `SELECT p.id, p.display_name AS displayName, p.email, p.user_type AS userType
       FROM sessions s
       JOIN profiles p ON p.id = s.profile_id
       WHERE s.token_hash = ? AND s.expires_at > CURRENT_TIMESTAMP`,
      [hashSessionToken(token)],
    )
    if (!rows.length) return response.status(401).json({ error: 'Your session has expired. Please log in again.' })
    request.user = rows[0]
    next()
  } catch (error) {
    next(error)
  }
}

export function publicProfile(profile) {
  return {
    id: profile.id,
    displayName: profile.displayName,
    email: profile.email,
    userType: profile.userType,
  }
}