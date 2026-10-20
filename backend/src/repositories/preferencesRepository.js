import { pool } from '../db.js'

const preferenceFields = ['face', 'voice', 'text', 'context']

export async function findByProfileId(profileId) {
  const [rows] = await pool.execute(
    'SELECT face, voice, text, context FROM preferences WHERE profile_id = ?',
    [profileId],
  )
  return Object.fromEntries(preferenceFields.map((field) => [field, Boolean(rows[0]?.[field])]))
}

export async function updateByProfileId(profileId, preferences) {
  await pool.execute(
    'UPDATE preferences SET face = ?, voice = ?, text = ?, context = ? WHERE profile_id = ?',
    [...preferenceFields.map((field) => preferences[field]), profileId],
  )
}

export async function isEnabled(profileId, signal) {
  const [rows] = await pool.execute(
    `SELECT ${signal} AS enabled FROM preferences WHERE profile_id = ?`,
    [profileId],
  )
  return Boolean(rows[0]?.enabled)
}