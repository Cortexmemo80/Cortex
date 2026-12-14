-- JARVIS hesap veritabani (MySQL 5.7+ / MariaDB 10.3+)
CREATE TABLE IF NOT EXISTS users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(190) NOT NULL UNIQUE,
  name          VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  recovery_hash VARCHAR(255) NULL,          -- 'Sifremi unuttum' kurtarma kodu (ozet)
  reset_hash    VARCHAR(255) NULL,          -- e-postaya giden 6 haneli kod (ozet)
  reset_expires INT UNSIGNED NULL,
  reset_sent    INT UNSIGNED NULL,
  reset_tries   TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Oturum anahtarlari: veritabaninda yalnizca SHA-256 ozeti tutulur
CREATE TABLE IF NOT EXISTS auth_tokens (
  token_hash CHAR(64) PRIMARY KEY,
  user_id    INT UNSIGNED NOT NULL,
  device     VARCHAR(120) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_used  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Senkronize edilen veriler: hafiza, ayarlar, bagli hesaplar ...
CREATE TABLE IF NOT EXISTS user_data (
  user_id    INT UNSIGNED NOT NULL,
  data_key   VARCHAR(64) NOT NULL,
  data_json  MEDIUMTEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, data_key),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Basit kaba kuvvet korumasi
CREATE TABLE IF NOT EXISTS login_attempts (
  ip         VARCHAR(45) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (ip, created_at)
) ENGINE=InnoDB;
