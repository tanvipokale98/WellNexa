CREATE DATABASE IF NOT EXISTS wellnexa
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE wellnexa;

CREATE TABLE IF NOT EXISTS profiles (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  display_name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NULL,
  user_type VARCHAR(50) NOT NULL DEFAULT 'Student',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS preferences (
  profile_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  face BOOLEAN NOT NULL DEFAULT FALSE,
  voice BOOLEAN NOT NULL DEFAULT FALSE,
  text BOOLEAN NOT NULL DEFAULT TRUE,
  context BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_preferences_profile FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);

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
  face_analysis JSON NULL,
  text_analysis JSON NULL,
  voice_analysis JSON NULL,
  ai_report JSON NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_assessments_profile_created (profile_id, created_at),
  CONSTRAINT fk_assessments_profile FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  profile_id BIGINT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sessions_profile (profile_id),
  INDEX idx_sessions_expiry (expires_at),
  CONSTRAINT fk_sessions_profile FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE
);
