import mysql from 'mysql2/promise'

const config = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
}
const database = process.env.DB_NAME || 'wellnexa'

export const pool = mysql.createPool({
  ...config,
  database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: 'Z',
})

// TIMESTAMP columns are converted using MySQL's session timezone. Keep every
// pooled connection in UTC so database values and JavaScript Date objects refer
// to the same instant, regardless of the machine running MySQL.
pool.on('connection', (connection) => {
  connection.query("SET SESSION time_zone = '+00:00'")
})

export async function initializeDatabase() {
  if (!/^[a-zA-Z0-9_]+$/.test(database)) {
    throw new Error('DB_NAME may contain only letters, numbers, and underscores.')
  }

  const bootstrap = await mysql.createConnection(config)
  await bootstrap.query(
    `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`,
  )
  await bootstrap.end()

  const connection = await pool.getConnection()

  try {
    await connection.query(`
      CREATE TABLE IF NOT EXISTS profiles (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        display_name VARCHAR(100) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NULL,
        user_type VARCHAR(50) NOT NULL DEFAULT 'Student',
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `)
    await connection.query(`
      CREATE TABLE IF NOT EXISTS preferences (
        profile_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
        face BOOLEAN NOT NULL DEFAULT FALSE,
        voice BOOLEAN NOT NULL DEFAULT FALSE,
        text BOOLEAN NOT NULL DEFAULT TRUE,
        context BOOLEAN NOT NULL DEFAULT TRUE,
        updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_preferences_profile FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
      )
    `)
    await connection.query(`
      CREATE TABLE IF NOT EXISTS assessments (
        id CHAR(36) NOT NULL PRIMARY KEY,
        profile_id BIGINT UNSIGNED NOT NULL,
        stress_score TINYINT UNSIGNED NOT NULL,
        stress_level VARCHAR(20) NOT NULL,
        primary_emotion VARCHAR(50) NOT NULL,
        secondary_emotion VARCHAR(50) NOT NULL,
        reflection TEXT NOT NULL,
        context JSON NOT NULL,
        emotions JSON NOT NULL,
        text_indicators JSON NOT NULL,
        contributions JSON NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_assessments_profile_created (profile_id, created_at),
        CONSTRAINT fk_assessments_profile FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
      )
    `)
    const [assessmentColumns] = await connection.query('SHOW COLUMNS FROM assessments')
    const optionalAnalysisColumns = [
      ['face_analysis', 'AFTER contributions'],
      ['text_analysis', 'AFTER face_analysis'],
      ['voice_analysis', 'AFTER text_analysis'],
      ['ai_report', 'AFTER voice_analysis'],
    ]
    for (const [column, position] of optionalAnalysisColumns) {
      if (!assessmentColumns.some((existing) => existing.Field === column)) {
        await connection.query(`ALTER TABLE assessments ADD COLUMN ${column} JSON NULL ${position}`)
        assessmentColumns.push({ Field: column })
      }
    }
    await migrateProfileSchema(connection)
    await connection.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        token_hash CHAR(64) NOT NULL PRIMARY KEY,
        profile_id BIGINT UNSIGNED NOT NULL,
        expires_at DATETIME NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_sessions_profile (profile_id),
        INDEX idx_sessions_expiry (expires_at),
        CONSTRAINT fk_sessions_profile FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
      )
    `)
    const [sessionKeys] = await connection.execute(
      `SELECT CONSTRAINT_NAME
       FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
       WHERE CONSTRAINT_SCHEMA = DATABASE()
         AND TABLE_NAME = 'sessions'
         AND REFERENCED_TABLE_NAME = 'profiles'
         AND REFERENCED_COLUMN_NAME = 'id'`,
    )
    if (!sessionKeys.length) {
      // Only clean legacy orphaned/expired rows when repairing a missing
      // foreign key. Expiration is enforced during authentication, so a full
      // cleanup on every startup is unnecessary and can block behind an open
      // user transaction.
      await connection.query(`
        DELETE s FROM sessions s
        LEFT JOIN profiles p ON p.id = s.profile_id
        WHERE p.id IS NULL OR s.expires_at <= CURRENT_TIMESTAMP
      `)
      await connection.query(
        'ALTER TABLE sessions ADD CONSTRAINT fk_sessions_profile FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE',
      )
    }
  } finally {
    connection.release()
  }
}

async function migrateProfileSchema(connection) {
  const columnTypes = {}
  for (const [table, columnName] of [
    ['profiles', 'id'],
    ['preferences', 'profile_id'],
    ['assessments', 'profile_id'],
  ]) {
    const [columns] = await connection.query(`SHOW COLUMNS FROM \`${table}\``)
    columnTypes[`${table}.${columnName}`] = columns
      .find((column) => column.Field === columnName)?.Type?.toLowerCase()
  }

  const targetType = 'bigint unsigned'
  const profileIdNeedsMigration = columnTypes['profiles.id'] !== targetType
  const preferenceIdNeedsMigration = columnTypes['preferences.profile_id'] !== targetType
  const assessmentIdNeedsMigration = columnTypes['assessments.profile_id'] !== targetType
  const tablesNeedingForeignKeyDrop = new Set([
    ...(profileIdNeedsMigration || preferenceIdNeedsMigration ? ['preferences'] : []),
    ...(profileIdNeedsMigration || assessmentIdNeedsMigration ? ['assessments'] : []),
  ])

  const [foreignKeys] = await connection.execute(
    `SELECT TABLE_NAME, CONSTRAINT_NAME
     FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
     WHERE CONSTRAINT_SCHEMA = DATABASE()
       AND TABLE_NAME IN ('preferences', 'assessments')
       AND REFERENCED_TABLE_NAME = 'profiles'
       AND REFERENCED_COLUMN_NAME = 'id'`,
  )

  for (const foreignKey of foreignKeys.filter((key) => tablesNeedingForeignKeyDrop.has(key.TABLE_NAME))) {
    const table = foreignKey.TABLE_NAME.replaceAll('`', '``')
    const name = foreignKey.CONSTRAINT_NAME.replaceAll('`', '``')
    await connection.query(`ALTER TABLE \`${table}\` DROP FOREIGN KEY \`${name}\``)
  }

  const [profileColumns] = await connection.query('SHOW COLUMNS FROM profiles')
  if (!profileColumns.some((column) => column.Field === 'password_hash')) {
    await connection.query('ALTER TABLE profiles ADD COLUMN password_hash VARCHAR(255) NULL AFTER email')
  }
  if (profileIdNeedsMigration) {
    await connection.query('ALTER TABLE profiles MODIFY id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT')
  }
  if (preferenceIdNeedsMigration) {
    await connection.query('ALTER TABLE preferences MODIFY profile_id BIGINT UNSIGNED NOT NULL')
  }
  if (assessmentIdNeedsMigration) {
    await connection.query('ALTER TABLE assessments MODIFY profile_id BIGINT UNSIGNED NOT NULL')
  }

  const [emailIndexes] = await connection.execute(
    `SELECT INDEX_NAME
     FROM INFORMATION_SCHEMA.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'profiles' AND COLUMN_NAME = 'email' AND NON_UNIQUE = 0`,
  )
  if (!emailIndexes.length) {
    await connection.query('ALTER TABLE profiles ADD UNIQUE KEY uq_profiles_email (email)')
  }

  const [remainingKeys] = await connection.execute(
    `SELECT TABLE_NAME
     FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
     WHERE CONSTRAINT_SCHEMA = DATABASE()
       AND REFERENCED_TABLE_NAME = 'profiles'
       AND REFERENCED_COLUMN_NAME = 'id'`,
  )
  const keyedTables = new Set(remainingKeys.map((row) => row.TABLE_NAME))
  if (!keyedTables.has('preferences')) {
    await connection.query(
      'ALTER TABLE preferences ADD CONSTRAINT fk_preferences_profile FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE',
    )
  }
  if (!keyedTables.has('assessments')) {
    await connection.query(
      'ALTER TABLE assessments ADD CONSTRAINT fk_assessments_profile FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE',
    )
  }
}
