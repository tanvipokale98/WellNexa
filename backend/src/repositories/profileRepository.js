export async function findByEmail(connectionOrPool, email) {
  const [rows] = await connectionOrPool.execute(
    `SELECT id, display_name AS displayName, email, user_type AS userType, password_hash
     FROM profiles WHERE email = ?`,
    [email],
  )
  return rows[0] ?? null
}

export async function createOrClaim(connection, { name, email, passwordHash, userType }) {
  const [existing] = await connection.execute(
    'SELECT id, password_hash FROM profiles WHERE email = ? FOR UPDATE',
    [email],
  )
  if (existing.length && existing[0].password_hash) {
    return { profileId: existing[0].id, conflict: true }
  }

  let profileId
  if (existing.length) {
    profileId = existing[0].id
    await connection.execute(
      'UPDATE profiles SET display_name = ?, password_hash = ?, user_type = ? WHERE id = ?',
      [name, passwordHash, userType, profileId],
    )
  } else {
    const [inserted] = await connection.execute(
      'INSERT INTO profiles (display_name, email, password_hash, user_type) VALUES (?, ?, ?, ?)',
      [name, email, passwordHash, userType],
    )
    profileId = inserted.insertId
  }

  await connection.execute('INSERT IGNORE INTO preferences (profile_id) VALUES (?)', [profileId])
  return { profileId, conflict: false }
}