import { pool } from '../db.js'

export async function create(tokenHash, profileId, expiresAt) {
  await pool.execute(
    'INSERT INTO sessions (token_hash, profile_id, expires_at) VALUES (?, ?, ?)',
    [tokenHash, profileId, expiresAt],
  )
}

export async function remove(tokenHash) {
  await pool.execute('DELETE FROM sessions WHERE token_hash = ?', [tokenHash])
}

export async function findProfileByToken(tokenHash) {
  const [rows] = await pool.execute(
    `SELECT p.id, p.display_name AS displayName, p.email, p.user_type AS userType
     FROM sessions s
     JOIN profiles p ON p.id = s.profile_id
     WHERE s.token_hash = ? AND s.expires_at > CURRENT_TIMESTAMP`,
    [tokenHash],
  )
  return rows[0] ?? null
}