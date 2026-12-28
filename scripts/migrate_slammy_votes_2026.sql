CREATE TABLE IF NOT EXISTS slammy_votes_2026 (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  interpreter_id INT DEFAULT NULL,
  voter_name VARCHAR(120) NOT NULL,
  wrestler_id INT NOT NULL,
  pj_name VARCHAR(120) NOT NULL,
  email VARCHAR(191) NOT NULL,
  ip_address VARCHAR(64) NOT NULL,
  user_agent VARCHAR(255) DEFAULT NULL,
  superstar_vote VARCHAR(191) NOT NULL,
  tag_team_vote VARCHAR(191) NOT NULL,
  match_vote VARCHAR(191) NOT NULL,
  rivalry_vote VARCHAR(191) NOT NULL,
  rookie_vote VARCHAR(191) NOT NULL,
  omg_vote VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_slammy2026_email (email),
  UNIQUE KEY uq_slammy2026_ip (ip_address),
  KEY idx_slammy2026_interpreter (interpreter_id),
  KEY idx_slammy2026_wrestler (wrestler_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

-- Recommended least-privilege grants for the web runtime DB user:
-- GRANT SELECT ON `<db_name>`.* TO '<web_user>'@'%';
-- GRANT INSERT ON `<db_name>`.slammy_votes_2026 TO '<web_user>'@'%';
