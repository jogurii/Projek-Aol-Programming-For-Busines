CREATE DATABASE IF NOT EXISTS `campusevent_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `campusevent_db`;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP PROCEDURE IF EXISTS `sp_promote_waitlist`;
DROP PROCEDURE IF EXISTS `sp_register_event`;
DROP PROCEDURE IF EXISTS `sp_cancel_registration`;
DROP VIEW IF EXISTS `v_category_report`;
DROP VIEW IF EXISTS `v_admin_stats`;
DROP VIEW IF EXISTS `v_events_summary`;
DROP TABLE IF EXISTS `activity_log`;
DROP TABLE IF EXISTS `registrations`;
DROP TABLE IF EXISTS `events`;
DROP TABLE IF EXISTS `categories`;
DROP TABLE IF EXISTS `users`;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE `users` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nim`           VARCHAR(20)  NOT NULL,
  `name`          VARCHAR(100) NOT NULL,
  `email`         VARCHAR(120) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role`          ENUM('student', 'organizer', 'admin') NOT NULL DEFAULT 'student',
  `failed_logins` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `locked_until`  DATETIME NULL,
  `created_at`    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_nim` (`nim`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `categories` (
  `id`          TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`        VARCHAR(50) NOT NULL,
  `icon`        VARCHAR(16) NOT NULL,
  `cover_class` VARCHAR(40) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_categories_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `events` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title`       VARCHAR(100) NOT NULL,
  `category_id` TINYINT UNSIGNED NOT NULL,
  `organizer`   VARCHAR(100) NOT NULL,
  `event_date`  DATE NOT NULL,
  `event_time`  TIME NOT NULL,
  `location`    VARCHAR(120) NOT NULL,
  `capacity`    INT UNSIGNED NOT NULL DEFAULT 50 CHECK (`capacity` BETWEEN 1 AND 1000),
  `fee`         ENUM('Gratis', 'Berbayar') NOT NULL DEFAULT 'Gratis',
  `description` TEXT NOT NULL,
  `created_by`  INT UNSIGNED NULL,
  `created_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_events_category` (`category_id`),
  KEY `idx_events_date` (`event_date`),
  KEY `idx_events_created_by` (`created_by`),
  CONSTRAINT `fk_events_category`
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT `fk_events_user`
    FOREIGN KEY (`created_by`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `registrations` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`       INT UNSIGNED NOT NULL,
  `event_id`      INT UNSIGNED NOT NULL,
  `status`        ENUM('registered', 'waitlisted') NOT NULL DEFAULT 'registered',
  `registered_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `attended_at`   DATETIME NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_registrations_user_event` (`user_id`, `event_id`),
  KEY `idx_registrations_event_status` (`event_id`, `status`),
  CONSTRAINT `fk_registrations_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT `fk_registrations_event`
    FOREIGN KEY (`event_id`) REFERENCES `events` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `activity_log` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `actor_id`    INT UNSIGNED NULL,
  `action`      VARCHAR(30) NOT NULL,
  `description` VARCHAR(255) NOT NULL,
  `created_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_activity_created` (`created_at`),
  CONSTRAINT `fk_activity_actor`
    FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE VIEW `v_events_summary` AS
SELECT
  e.id,
  e.title,
  c.name        AS category,
  c.icon        AS category_icon,
  c.cover_class AS cover_class,
  e.organizer,
  e.event_date  AS `date`,
  DATE_FORMAT(e.event_time, '%H:%i') AS `time`,
  e.location,
  e.capacity,
  e.fee,
  e.description,
  e.created_by,
  e.created_at,
  COALESCE(SUM(r.status = 'registered'), 0) AS registered_count,
  COALESCE(SUM(r.status = 'waitlisted'), 0) AS waitlist_count,
  COUNT(r.attended_at)                      AS attended_count,
  GREATEST(CAST(e.capacity AS SIGNED) - COALESCE(SUM(r.status = 'registered'), 0), 0) AS remaining_quota,
  (e.event_date < CURDATE())                AS is_past
FROM `events` e
INNER JOIN `categories` c ON c.id = e.category_id
LEFT JOIN `registrations` r ON r.event_id = e.id
GROUP BY
  e.id, e.title, c.name, c.icon, c.cover_class,
  e.organizer, e.event_date, e.event_time, e.location,
  e.capacity, e.fee, e.description, e.created_by, e.created_at;

CREATE VIEW `v_admin_stats` AS
SELECT
  (SELECT COUNT(*) FROM `users`)                                    AS total_users,
  (SELECT COUNT(*) FROM `users` WHERE `role` = 'student')           AS total_students,
  (SELECT COUNT(*) FROM `users` WHERE `role` = 'organizer')         AS total_organizers,
  (SELECT COUNT(*) FROM `users` WHERE `role` = 'admin')             AS total_admins,
  (SELECT COUNT(*) FROM `events`)                                   AS total_events,
  (SELECT COUNT(*) FROM `events` WHERE `event_date` >= CURDATE())   AS upcoming_events,
  (SELECT COUNT(*) FROM `registrations` WHERE `status` = 'registered') AS total_registrations,
  (SELECT COUNT(*) FROM `registrations` WHERE `status` = 'waitlisted') AS total_waitlisted,
  (SELECT COUNT(*) FROM `registrations` WHERE `attended_at` IS NOT NULL) AS total_attended;

CREATE VIEW `v_category_report` AS
SELECT
  c.name                                AS category,
  c.icon                                AS icon,
  COUNT(v.id)                           AS total_events,
  COALESCE(SUM(v.capacity), 0)          AS total_capacity,
  COALESCE(SUM(v.registered_count), 0)  AS total_registered,
  COALESCE(SUM(v.waitlist_count), 0)    AS total_waitlisted,
  COALESCE(SUM(v.attended_count), 0)    AS total_attended,
  ROUND(COALESCE(SUM(v.registered_count) / NULLIF(SUM(v.capacity), 0) * 100, 0), 1) AS fill_rate
FROM `categories` c
LEFT JOIN `v_events_summary` v ON v.category = c.name
GROUP BY c.id, c.name, c.icon;

DELIMITER $$

CREATE PROCEDURE `sp_promote_waitlist`(IN p_event_id INT UNSIGNED)
BEGIN
  DECLARE v_free INT DEFAULT 0;

  SELECT CAST(e.capacity AS SIGNED)
         - (SELECT COUNT(*) FROM `registrations` r WHERE r.`event_id` = e.`id` AND r.`status` = 'registered')
    INTO v_free
  FROM `events` e
  WHERE e.`id` = p_event_id;

  IF v_free > 0 THEN
    UPDATE `registrations`
       SET `status` = 'registered'
     WHERE `event_id` = p_event_id AND `status` = 'waitlisted'
     ORDER BY `registered_at`, `id`
     LIMIT v_free;
  END IF;
END$$

CREATE PROCEDURE `sp_register_event`(
  IN  p_user_id  INT UNSIGNED,
  IN  p_event_id INT UNSIGNED,
  OUT p_status   VARCHAR(20)
)
BEGIN
  DECLARE v_found INT DEFAULT 0;

  SELECT COUNT(*) INTO v_found FROM `events` WHERE `id` = p_event_id FOR UPDATE;
  IF v_found = 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Event tidak ditemukan.';
  END IF;

  IF EXISTS (SELECT 1 FROM `registrations` WHERE `user_id` = p_user_id AND `event_id` = p_event_id) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Kamu sudah terdaftar di event ini.';
  END IF;

  INSERT INTO `registrations` (`user_id`, `event_id`) VALUES (p_user_id, p_event_id);

  SELECT `status` INTO p_status
  FROM `registrations`
  WHERE `user_id` = p_user_id AND `event_id` = p_event_id;
END$$

CREATE PROCEDURE `sp_cancel_registration`(IN p_user_id INT UNSIGNED, IN p_event_id INT UNSIGNED)
BEGIN
  DECLARE v_status VARCHAR(20) DEFAULT NULL;

  SELECT `id` INTO @sp_lock FROM `events` WHERE `id` = p_event_id FOR UPDATE;

  SELECT `status` INTO v_status
  FROM `registrations`
  WHERE `user_id` = p_user_id AND `event_id` = p_event_id;

  IF v_status IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Pendaftaran tidak ditemukan.';
  END IF;

  DELETE FROM `registrations` WHERE `user_id` = p_user_id AND `event_id` = p_event_id;

  IF v_status = 'registered' THEN
    CALL sp_promote_waitlist(p_event_id);
  END IF;
END$$

CREATE TRIGGER `trg_registrations_before_insert`
BEFORE INSERT ON `registrations`
FOR EACH ROW
BEGIN
  DECLARE v_capacity INT;
  DECLARE v_date DATE;
  DECLARE v_taken INT;

  SELECT `capacity`, `event_date` INTO v_capacity, v_date
  FROM `events` WHERE `id` = NEW.`event_id`;

  IF v_date < CURDATE() THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Event ini sudah lewat, pendaftaran ditutup.';
  END IF;

  SELECT COUNT(*) INTO v_taken
  FROM `registrations`
  WHERE `event_id` = NEW.`event_id` AND `status` = 'registered';

  SET NEW.`status` = IF(v_taken >= v_capacity, 'waitlisted', 'registered');
  SET NEW.`attended_at` = NULL;
END$$

CREATE TRIGGER `trg_registrations_after_insert`
AFTER INSERT ON `registrations`
FOR EACH ROW
BEGIN
  INSERT INTO `activity_log` (`actor_id`, `action`, `description`)
  SELECT @app_user_id,
         IF(NEW.`status` = 'waitlisted', 'waitlist', 'register'),
         CONCAT(u.`name`, IF(NEW.`status` = 'waitlisted', ' masuk daftar tunggu ', ' mendaftar ke '), '"', e.`title`, '"')
  FROM `users` u, `events` e
  WHERE u.`id` = NEW.`user_id` AND e.`id` = NEW.`event_id`;
END$$

CREATE TRIGGER `trg_registrations_after_update`
AFTER UPDATE ON `registrations`
FOR EACH ROW
BEGIN
  IF OLD.`status` = 'waitlisted' AND NEW.`status` = 'registered' THEN
    INSERT INTO `activity_log` (`actor_id`, `action`, `description`)
    SELECT @app_user_id, 'promote', CONCAT(u.`name`, ' naik dari daftar tunggu ke peserta "', e.`title`, '"')
    FROM `users` u, `events` e
    WHERE u.`id` = NEW.`user_id` AND e.`id` = NEW.`event_id`;
  END IF;

  IF NOT (OLD.`attended_at` <=> NEW.`attended_at`) THEN
    INSERT INTO `activity_log` (`actor_id`, `action`, `description`)
    SELECT @app_user_id, 'attendance',
           CONCAT(u.`name`, IF(NEW.`attended_at` IS NULL, ' batal ditandai hadir di "', ' ditandai hadir di "'), e.`title`, '"')
    FROM `users` u, `events` e
    WHERE u.`id` = NEW.`user_id` AND e.`id` = NEW.`event_id`;
  END IF;
END$$

CREATE TRIGGER `trg_registrations_after_delete`
AFTER DELETE ON `registrations`
FOR EACH ROW
BEGIN
  INSERT INTO `activity_log` (`actor_id`, `action`, `description`)
  SELECT @app_user_id, 'cancel', CONCAT(u.`name`, ' membatalkan pendaftaran "', e.`title`, '"')
  FROM `users` u, `events` e
  WHERE u.`id` = OLD.`user_id` AND e.`id` = OLD.`event_id`;
END$$

CREATE TRIGGER `trg_events_after_insert`
AFTER INSERT ON `events`
FOR EACH ROW
BEGIN
  INSERT INTO `activity_log` (`actor_id`, `action`, `description`)
  VALUES (@app_user_id, 'event_create', CONCAT('Event "', NEW.`title`, '" dibuat'));
END$$

CREATE TRIGGER `trg_events_before_update`
BEFORE UPDATE ON `events`
FOR EACH ROW
BEGIN
  DECLARE v_taken INT;
  SELECT COUNT(*) INTO v_taken
  FROM `registrations`
  WHERE `event_id` = NEW.`id` AND `status` = 'registered';
  IF NEW.`capacity` < v_taken THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Kuota tidak boleh lebih kecil dari jumlah peserta yang sudah terdaftar.';
  END IF;
END$$

CREATE TRIGGER `trg_events_after_update`
AFTER UPDATE ON `events`
FOR EACH ROW
BEGIN
  INSERT INTO `activity_log` (`actor_id`, `action`, `description`)
  VALUES (@app_user_id, 'event_update', CONCAT('Event "', NEW.`title`, '" diperbarui'));
  IF NEW.`capacity` > OLD.`capacity` THEN
    CALL sp_promote_waitlist(NEW.`id`);
  END IF;
END$$

CREATE TRIGGER `trg_events_after_delete`
AFTER DELETE ON `events`
FOR EACH ROW
BEGIN
  INSERT INTO `activity_log` (`actor_id`, `action`, `description`)
  VALUES (@app_user_id, 'event_delete', CONCAT('Event "', OLD.`title`, '" dihapus'));
END$$

CREATE TRIGGER `trg_users_after_update`
AFTER UPDATE ON `users`
FOR EACH ROW
BEGIN
  IF OLD.`role` <> NEW.`role` THEN
    INSERT INTO `activity_log` (`actor_id`, `action`, `description`)
    VALUES (@app_user_id, 'role_change', CONCAT('Role ', NEW.`name`, ' diubah dari ', OLD.`role`, ' menjadi ', NEW.`role`));
  END IF;
END$$

DELIMITER ;

INSERT INTO `users` (`nim`, `name`, `email`, `password_hash`, `role`) VALUES
('2702000001', 'Mahasiswa BINUS',     'mahasiswa@binus.ac.id', '$2y$10$KC3Drdppl4NfJTVPw6VXdOQpXiMgvz4ZGk46WQ8CKcvvu5ZsZjbYK', 'student'),
('D0001',      'Dosen Penyelenggara', 'dosen@binus.ac.id',     '$2y$10$zuycAxyj0mOUrHm/g3get.ZPSlooqeBY1gvTbiuPUPcmN1Vp1aA6a', 'organizer'),
('A0001',      'Administrator',       'admin@binus.ac.id',     '$2y$10$ndfaKvqzcVnt8Vr96DsWFuFuJqIRHiH6Twt/sy5MvwcjmOrVI6A4i', 'admin'),
('2702000002', 'Andi Pratama',        'andi.pratama@binus.ac.id',  '$2y$10$KC3Drdppl4NfJTVPw6VXdOQpXiMgvz4ZGk46WQ8CKcvvu5ZsZjbYK', 'student'),
('2702000003', 'Siti Rahmawati',      'siti.rahmawati@binus.ac.id', '$2y$10$KC3Drdppl4NfJTVPw6VXdOQpXiMgvz4ZGk46WQ8CKcvvu5ZsZjbYK', 'student'),
('2702000004', 'Kevin Wijaya',        'kevin.wijaya@binus.ac.id',  '$2y$10$KC3Drdppl4NfJTVPw6VXdOQpXiMgvz4ZGk46WQ8CKcvvu5ZsZjbYK', 'student'),
('2702000005', 'Putri Lestari',       'putri.lestari@binus.ac.id', '$2y$10$KC3Drdppl4NfJTVPw6VXdOQpXiMgvz4ZGk46WQ8CKcvvu5ZsZjbYK', 'student'),
('2702000006', 'Rizky Hidayat',       'rizky.hidayat@binus.ac.id', '$2y$10$KC3Drdppl4NfJTVPw6VXdOQpXiMgvz4ZGk46WQ8CKcvvu5ZsZjbYK', 'student'),
('2702000007', 'Nadia Simanjuntak',   'nadia.s@binus.ac.id',       '$2y$10$KC3Drdppl4NfJTVPw6VXdOQpXiMgvz4ZGk46WQ8CKcvvu5ZsZjbYK', 'student');

INSERT INTO `categories` (`name`, `icon`, `cover_class`) VALUES
('Seminar',    '🎤', 'cover-seminar'),
('Workshop',   '✍️', 'cover-workshop'),
('Kompetisi',  '🏆', 'cover-competition'),
('Organisasi', '🌱', 'cover-organization');

INSERT INTO `events`
  (`title`, `category_id`, `organizer`, `event_date`, `event_time`, `location`, `capacity`, `fee`, `description`, `created_by`)
VALUES
  ('Business Innovation Talk 2026', 1, 'BINUS Business Club',
   DATE_ADD(CURDATE(), INTERVAL 1 DAY), '13:00:00', 'Auditorium Kampus', 120, 'Gratis',
   'Diskusi inspiratif tentang inovasi bisnis, strategi membangun ide, dan peluang startup bersama praktisi. Cocok untuk mahasiswa yang tertarik pada dunia bisnis dan entrepreneurship.', 2),
  ('UI/UX Design: From Idea to Prototype', 2, 'BINUS Design Society',
   DATE_ADD(CURDATE(), INTERVAL 3 DAY), '10:00:00', 'Lab Komputer 2', 35, 'Gratis',
   'Workshop hands-on untuk memahami dasar user experience, membuat wireframe, dan menyusun prototype aplikasi. Peserta disarankan membawa laptop.', 2),
  ('Git & GitHub untuk Pemula', 2, 'BINUS Computer Club',
   DATE_ADD(CURDATE(), INTERVAL 4 DAY), '15:00:00', 'Lab Komputer 3', 3, 'Gratis',
   'Kelas kecil untuk belajar version control: commit, branch, merge, dan pull request. Kuota sangat terbatas, peserta berikutnya otomatis masuk daftar tunggu.', 2),
  ('Startup Pitch Challenge', 3, 'Entrepreneurship Club',
   DATE_ADD(CURDATE(), INTERVAL 6 DAY), '09:00:00', 'Ruang Seminar 501', 50, 'Gratis',
   'Tantang dirimu untuk mempresentasikan ide bisnis di hadapan juri. Bangun kemampuan pitching, business model, dan kerja tim.', 2),
  ('Volunteer Day: Campus Care', 4, 'Student Community',
   DATE_ADD(CURDATE(), INTERVAL 7 DAY), '08:30:00', 'Titik kumpul Lobby', 60, 'Gratis',
   'Aksi bersama untuk menciptakan lingkungan kampus yang lebih nyaman. Terbuka untuk semua mahasiswa yang ingin berkontribusi dan bertemu teman baru.', 2),
  ('Personal Branding for Students', 1, 'Career Development',
   DATE_ADD(CURDATE(), INTERVAL 11 DAY), '14:00:00', 'Ruang 302', 80, 'Berbayar',
   'Pelajari cara membangun personal branding, menyusun profil profesional, dan menyiapkan diri untuk kesempatan magang maupun karier.', 2),
  ('Excel for Business: Beginner Class', 2, 'Business Technology Club',
   DATE_ADD(CURDATE(), INTERVAL 13 DAY), '11:00:00', 'Lab Komputer 1', 30, 'Gratis',
   'Kelas praktik spreadsheet untuk kebutuhan bisnis: formula dasar, pengolahan data, dan visualisasi sederhana. Cocok untuk pemula.', 2),
  ('Campus Coding Night', 3, 'BINUS Computer Club',
   DATE_ADD(CURDATE(), INTERVAL 1 DAY), '19:00:00', 'Lab Komputer 2', 40, 'Gratis',
   'Kompetisi pemrograman semalam suntuk secara tim. Selesaikan soal algoritma sebanyak mungkin dan menangkan hadiah menarik.', 2);

INSERT INTO `registrations` (`user_id`, `event_id`) VALUES
(1, 1), (4, 1), (5, 1), (6, 1),
(4, 2), (7, 2),
(5, 4), (8, 4),
(1, 8), (4, 8), (5, 8), (6, 8), (9, 8);

INSERT INTO `registrations` (`user_id`, `event_id`) VALUES (4, 3);
INSERT INTO `registrations` (`user_id`, `event_id`) VALUES (5, 3);
INSERT INTO `registrations` (`user_id`, `event_id`) VALUES (6, 3);
INSERT INTO `registrations` (`user_id`, `event_id`) VALUES (7, 3);
INSERT INTO `registrations` (`user_id`, `event_id`) VALUES (8, 3);

UPDATE `events` SET `event_date` = DATE_SUB(CURDATE(), INTERVAL 5 DAY) WHERE `id` = 8;
UPDATE `registrations`
   SET `attended_at` = TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 5 DAY), '19:05:00')
 WHERE `event_id` = 8 AND `user_id` IN (1, 4, 5, 9);

DELETE FROM `activity_log`;
INSERT INTO `activity_log` (`actor_id`, `action`, `description`)
VALUES (NULL, 'setup', 'Data awal CampusEvent disiapkan');
