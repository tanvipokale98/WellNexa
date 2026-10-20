import { promisify } from 'node:util'
import { createHash, randomBytes, scrypt as nodeScrypt, timingSafeEqual } from 'node:crypto'
import { pool } from '../db.js'
import * as profileRepository from '../repositories/profileRepository.js'
import * as sessionRepository from '../repositories/sessionRepository.js'

const scrypt = promisify(nodeScrypt)
export const sessionCookieName = 'wellnexa_session'
export const sessionDurationMs = 7 * 24 * 60 * 60 * 1000
export const sessionCookieOptions = {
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
  if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
    return 'Password must be between 6 and 128 characters.'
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

export async function createAccount({ name, email, password, userType = 'Student' }) {
  const connection = await pool.getConnection()
  try {
    const passwordHash = await hashPassword(password)
    await connection.beginTransaction()
    const result = await profileRepository.createOrClaim(connection, {
      name: name.trim(),
      email: normalizeEmail(email),
      passwordHash,
      userType,
    })
    if (result.conflict) {
      await connection.rollback()
      return null
    }

    const sessionToken = randomBytes(32).toString('base64url')
    const expiresAt = new Date(Date.now() + sessionDurationMs)
    await connection.execute(
      'INSERT INTO sessions (token_hash, profile_id, expires_at) VALUES (?, ?, ?)',
      [hashSessionToken(sessionToken), result.profileId, expiresAt],
    )
    await connection.commit()
    return {
      id: result.profileId,
      displayName: name.trim(),
      email: normalizeEmail(email),
      userType,
      sessionToken,
    }
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}

export async function findAccountByEmail(email) {
  return profileRepository.findByEmail(pool, normalizeEmail(email))
}

export async function createSession(profileId) {
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + sessionDurationMs)
  await sessionRepository.create(hashSessionToken(token), profileId, expiresAt)
  return token
}

export async function destroySession(token) {
  if (token) await sessionRepository.remove(hashSessionToken(token))
}

export async function findSessionProfile(token) {
  return token ? sessionRepository.findProfileByToken(hashSessionToken(token)) : null
}

export function publicProfile(profile) {
  return {
    id: profile.id,
    displayName: profile.displayName,
    email: profile.email,
    userType: profile.userType,
  }
}
