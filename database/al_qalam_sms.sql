-- MySQL dump 10.13  Distrib 8.0.46, for Linux (x86_64)
--
-- Host: localhost    Database: al_qalam_sms
-- ------------------------------------------------------
-- Server version	8.0.46-0ubuntu0.24.04.6

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `attendance`
--

DROP TABLE IF EXISTS `attendance`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `attendance` (
  `id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `course_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `student_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `attendance_date` date NOT NULL,
  `status` varchar(15) COLLATE utf8mb4_unicode_ci NOT NULL,
  `remarks` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `marked_by` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `marked_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `course_id` (`course_id`,`student_id`,`attendance_date`),
  KEY `fk_attendance_student` (`student_id`),
  KEY `fk_attendance_marked_by` (`marked_by`),
  KEY `idx_attendance_date` (`attendance_date`),
  KEY `idx_attendance_course_date` (`course_id`,`attendance_date`),
  CONSTRAINT `fk_attendance_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_attendance_marked_by` FOREIGN KEY (`marked_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_attendance_student` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `attendance_chk_1` CHECK ((`status` in (_utf8mb4'present',_utf8mb4'absent',_utf8mb4'late')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `attendance`
--

LOCK TABLES `attendance` WRITE;
/*!40000 ALTER TABLE `attendance` DISABLE KEYS */;
INSERT INTO `attendance` VALUES ('att_01','crs_math_9a','usr_stu_01','2026-12-19','present','','usr_722c8351fb70','2026-12-21 13:41:44'),('att_02','crs_math_9a','usr_stu_02','2026-12-19','present','','usr_722c8351fb70','2026-12-21 13:41:44'),('att_03','crs_math_9a','usr_stu_03','2026-12-19','absent','Sick leave','usr_722c8351fb70','2026-12-21 13:41:44'),('att_04','crs_math_9a','usr_stu_01','2026-12-20','present','','usr_722c8351fb70','2026-12-21 13:41:44'),('att_05','crs_math_9a','usr_stu_02','2026-12-20','late','Bus delay','usr_722c8351fb70','2026-12-21 13:41:44'),('att_06','crs_math_9a','usr_stu_03','2026-12-20','present','','usr_722c8351fb70','2026-12-21 13:41:44'),('att_07','crs_math_9a','usr_stu_01','2026-12-21','present','','usr_722c8351fb70','2026-12-21 13:41:44'),('att_08','crs_math_9a','usr_stu_02','2026-12-21','present','','usr_722c8351fb70','2026-12-21 13:41:44'),('att_09','crs_math_9a','usr_stu_03','2026-12-21','present','','usr_722c8351fb70','2026-12-21 13:41:44'),('att_10','crs_phys_9a','usr_stu_01','2026-12-21','present','','usr_722c8351fb70','2026-12-21 13:41:44'),('att_11','crs_phys_9a','usr_stu_02','2026-12-21','present','','usr_722c8351fb70','2026-12-21 13:41:44'),('att_12','crs_phys_9a','usr_stu_03','2026-12-21','late','','usr_722c8351fb70','2026-12-21 13:41:44'),('att_13','crs_chem_9b','usr_stu_04','2026-12-21','present','','usr_722c8351fb70','2026-12-21 13:41:44'),('att_14','crs_chem_9b','usr_stu_05','2026-12-21','absent','','usr_722c8351fb70','2026-12-21 13:41:44'),('att_15','crs_urdu_10a','usr_stu_06','2026-12-21','present','','usr_722c8351fb70','2026-12-21 13:41:44'),('att_16','crs_urdu_10a','usr_stu_07','2026-12-21','present','','usr_722c8351fb70','2026-12-21 13:41:44'),('att_17','crs_urdu_10a','usr_stu_08','2026-12-21','present','','usr_722c8351fb70','2026-12-21 13:41:44');
/*!40000 ALTER TABLE `attendance` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `audit_logs`
--

DROP TABLE IF EXISTS `audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_logs` (
  `id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `actor_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `actor_email` varchar(190) COLLATE utf8mb4_unicode_ci NOT NULL,
  `actor_role` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `action` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `target_summary` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `audit_logs`
--

LOCK TABLES `audit_logs` WRITE;
/*!40000 ALTER TABLE `audit_logs` DISABLE KEYS */;
INSERT INTO `audit_logs` VALUES ('aud_0197de379cb2','usr_01ccf8bcc7b2','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 12:03:47'),('aud_027d0835da74','usr_6924890cb25b','admin@alqalam.edu.pk','admin','ROLE_CHANGED','faculty@alqalam.edu.pk: teacher -> faculty','2026-12-21 13:39:20'),('aud_04a32dbd5071','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','COURSE_UPDATED','345','2026-12-21 11:43:44'),('aud_094400ed3130','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','PASSWORD_CHANGED','Updated password and rotated JWT version','2026-12-21 10:01:00'),('aud_09cd25e084ce','usr_01ccf8bcc7b2','faculty@alqalam.edu.pk','faculty','QUESTION_ADDED','345 (short)','2026-12-21 13:05:36'),('aud_0c0046c6a208','usr_6924890cb25b','admin@alqalam.edu.pk','admin','STATUS_CHANGED','techtech@tech.com -> suspended','2026-12-21 09:21:40'),('aud_1414ccac1731','usr_e5b79d02e136','sherashera@example.com','teacher','USER_LOGIN','Authenticated via JWT','2026-12-21 15:07:51'),('aud_15987e8baa92','usr_01ccf8bcc7b2','faculty@alqalam.edu.pk','teacher','USER_LOGIN','Authenticated via JWT','2026-12-21 13:21:46'),('aud_18e996cf1cae','usr_01ccf8bcc7b2','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 13:14:36'),('aud_1907f9f4ac01','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_LOGIN','Authenticated via JWT','2026-12-21 09:21:30'),('aud_2239bb46bcac','usr_6924890cb25b','admin@alqalam.edu.pk','admin','STATUS_CHANGED','sherashera@example.com -> approved','2026-12-21 13:21:10'),('aud_266e3c3b787c','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_LOGIN','Authenticated via JWT','2026-12-21 13:30:34'),('aud_28d523441611','usr_e5b79d02e136','sherashera@example.com','teacher','USER_LOGIN','Authenticated via JWT','2026-12-21 15:13:42'),('aud_28db648d6a41','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','STUDENT_CREATED','456 (Sheraz)','2026-12-21 11:43:34'),('aud_2cecc76b03cc','usr_b88175a88c4d','supersuper@super.com','super_admin','USERS_SEEDED','Seeded default Super Admin, Admin, Faculty and Teacher accounts','2026-12-21 12:00:10'),('aud_2ea2b41492a9','usr_b88175a88c4d','supersuper@super.com','super_admin','USER_LOGIN','Authenticated via JWT','2026-12-21 07:54:08'),('aud_30db6484d4a8','usr_01ccf8bcc7b2','faculty@alqalam.edu.pk','faculty','QUESTION_ADDED','345 (short)','2026-12-21 13:10:40'),('aud_32945d572270','usr_01ccf8bcc7b2','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 12:57:10'),('aud_36f4a498ecde','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 11:35:47'),('aud_375afdcb63d3','usr_b88175a88c4d','supersuper@super.com','super_admin','USERS_SEEDED','Seeded default Super Admin, Admin, Faculty and Teacher accounts','2026-12-21 12:02:56'),('aud_398c555c52de','usr_df34374329e5','teacher@alqalam.edu.pk','teacher','USER_LOGIN','Authenticated via JWT','2026-12-21 13:20:22'),('aud_3bc33035e404','usr_b88175a88c4d','supersuper@super.com','super_admin','USERS_SEEDED','Seeded default Super Admin, Admin, Faculty and Teacher accounts','2026-12-21 07:38:15'),('aud_3ca3a9342e3a','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 09:29:25'),('aud_3d020f8bd598','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_LOGIN','Authenticated via JWT','2026-12-21 08:04:12'),('aud_3e40f9509abc','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_LOGIN','Authenticated via JWT','2026-12-21 11:42:00'),('aud_40c84f2e5a1f','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_APPROVED','ayesha.pending@alqalam.edu.pk as teacher','2026-12-21 15:43:26'),('aud_42b6f4683e82','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 11:27:30'),('aud_43ca542b571b','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_LOGIN','Authenticated via JWT','2026-12-21 13:30:54'),('aud_478d010e09f8','usr_b88175a88c4d','supersuper@super.com','super_admin','USER_LOGIN','Authenticated via JWT','2026-12-21 09:56:31'),('aud_530f77696f50','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 10:29:31'),('aud_610abd36b8be','usr_b88175a88c4d','supersuper@super.com','super_admin','USER_LOGIN','Authenticated via JWT','2026-12-21 09:25:53'),('aud_625a30bea7ec','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 11:31:11'),('aud_6df705bdc611','usr_b88175a88c4d','supersuper@super.com','super_admin','USER_LOGIN','Authenticated via JWT','2026-12-21 08:02:49'),('aud_6fbce1b15325','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 10:01:32'),('aud_71f9d6e6dda6','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_LOGIN','Authenticated via JWT','2026-12-21 15:42:52'),('aud_73147c4a454e','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_LOGIN','Authenticated via JWT','2026-12-21 13:20:58'),('aud_7593a326fa32','usr_b88175a88c4d','supersuper@super.com','super_admin','USER_LOGIN','Authenticated via JWT','2026-12-21 09:55:47'),('aud_76208c04856a','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_LOGIN','Authenticated via JWT','2026-12-21 09:22:29'),('aud_765cc137b160','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 11:30:02'),('aud_76aae410a83e','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_LOGIN','Authenticated via JWT','2026-12-21 07:48:01'),('aud_77697158a432','usr_b88175a88c4d','supersuper@super.com','super_admin','USER_LOGIN','Authenticated via JWT','2026-12-21 07:52:41'),('aud_78a30dfd1a0a','usr_e5b79d02e136','sherashera@example.com','teacher','SIGNUP_REQUEST','Pending teacher approval','2026-12-21 09:25:42'),('aud_7913e9e0f825','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','PASSWORD_CHANGED','Updated password and rotated JWT version','2026-12-21 11:45:44'),('aud_85e947cddc4d','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 11:12:00'),('aud_87383b14deef','usr_722c8351fb70','techtech@tech.com','faculty','SIGNUP_REQUEST','Pending faculty approval','2026-12-21 07:47:18'),('aud_8b20d20f4c0d','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 09:56:45'),('aud_8ccc49f29df7','usr_b88175a88c4d','supersuper@super.com','super_admin','USER_LOGIN','Authenticated via JWT','2026-12-21 09:21:56'),('aud_902afe188722','usr_b88175a88c4d','supersuper@super.com','super_admin','LOGINS_RESTORED','Re-opened platform login access','2026-12-21 09:56:34'),('aud_93dd398d7f51','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_LOGIN','Authenticated via JWT','2026-12-21 13:28:51'),('aud_99e4512b8129','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_LOGIN','Authenticated via JWT','2026-12-21 13:36:58'),('aud_9ab66d7fa776','usr_b88175a88c4d','supersuper@super.com','super_admin','ROLE_CHANGED','techtech@tech.com: faculty -> admin','2026-12-21 09:22:11'),('aud_a31fb3e608d2','usr_e5b79d02e136','sherashera@example.com','teacher','USER_LOGIN','Authenticated via JWT','2026-12-21 09:26:08'),('aud_a46ea1c00f11','usr_01ccf8bcc7b2','faculty@alqalam.edu.pk','faculty','QUESTION_ADDED','345 (long)','2026-12-21 13:16:43'),('aud_a932d0fc111c','usr_b88175a88c4d','supersuper@super.com','super_admin','USER_APPROVED','techtech@tech.com as faculty','2026-12-21 08:02:59'),('aud_a959227e0a53','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_LOGIN','Authenticated via JWT','2026-12-21 07:51:01'),('aud_ae116f650a2e','usr_b88175a88c4d','supersuper@super.com','super_admin','USER_LOGIN','Authenticated via JWT','2026-12-21 07:43:21'),('aud_aeed6f3faa3d','usr_6924890cb25b','admin@alqalam.edu.pk','admin','STATUS_CHANGED','sherashera@example.com -> suspended','2026-12-21 09:30:25'),('aud_b27190ddfe4f','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 11:33:04'),('aud_b63097663695','usr_6924890cb25b','admin@alqalam.edu.pk','admin','STATUS_CHANGED','techtech@tech.com -> approved','2026-12-21 09:22:38'),('aud_b7f9303de86e','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','COURSE_UPDATED','345','2026-12-21 11:43:49'),('aud_bf635f59d7ae','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_LOGIN','Authenticated via JWT','2026-12-21 07:42:14'),('aud_c13ea608c27d','usr_b88175a88c4d','supersuper@super.com','super_admin','LOGINS_BLOCKED','Blocked non-Super-Admin logins and revoked active JWTs','2026-12-21 09:55:56'),('aud_c41ca69f2ff3','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','STUDENT_ENROLLED','456 -> 345','2026-12-21 11:43:39'),('aud_c7c3cafddd41','usr_b88175a88c4d','supersuper@super.com','super_admin','USER_APPROVED','sherashera@example.com as teacher','2026-12-21 09:25:58'),('aud_cb0170bdb824','usr_b88175a88c4d','supersuper@super.com','super_admin','USER_LOGIN','Authenticated via JWT','2026-12-21 09:56:07'),('aud_cb0f23ce6a51','usr_01ccf8bcc7b2','faculty@alqalam.edu.pk','teacher','USER_LOGIN','Authenticated via JWT','2026-12-21 13:27:06'),('aud_cf39ec0208fc','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 11:42:48'),('aud_d087ab8cd9c3','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','DUE_CREATED','456: PKR 15000','2026-12-21 11:44:07'),('aud_d1077bb4974a','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','COURSE_CREATED','345 - English','2026-12-21 11:43:07'),('aud_d96b38e0a7d0','usr_6924890cb25b','admin@alqalam.edu.pk','admin','ROLE_CHANGED','faculty@alqalam.edu.pk: faculty -> teacher','2026-12-21 13:21:34'),('aud_dc26167f6c9e','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 11:31:38'),('aud_ee67faef38f2','usr_6924890cb25b','admin@alqalam.edu.pk','admin','ROLE_CHANGED','techtech@tech.com: admin -> teacher','2026-12-21 13:21:18'),('aud_eec85a8f35b6','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 09:23:49'),('aud_ef6623d58665','usr_01ccf8bcc7b2','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 13:09:19'),('aud_f88d62a976c2','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_LOGIN','Authenticated via JWT','2026-12-21 13:39:09'),('aud_fa6c66310d65','usr_6924890cb25b','admin@alqalam.edu.pk','admin','USER_LOGIN','Authenticated via JWT','2026-12-21 09:30:16'),('aud_fe42fd0a4e6a','usr_ed3b644ca411','faculty@alqalam.edu.pk','faculty','USER_LOGIN','Authenticated via JWT','2026-12-21 11:11:16'),('aud_mock_seed_01','usr_722c8351fb70','supersuper@super.com','super_admin','MOCK_DATA_SEEDED','Populated mock students, courses, attendance, dues, and exam questions','2026-12-21 13:41:44');
/*!40000 ALTER TABLE `audit_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `courses`
--

DROP TABLE IF EXISTS `courses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `courses` (
  `id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `code` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title_en` varchar(180) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title_ur` varchar(180) COLLATE utf8mb4_unicode_ci NOT NULL,
  `class_name` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `section` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `credit_hours` int NOT NULL DEFAULT '3',
  `schedule_day` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `schedule_time` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `room` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `teacher_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `idx_courses_class_section` (`class_name`,`section`),
  KEY `idx_courses_teacher` (`teacher_id`),
  CONSTRAINT `fk_courses_teacher` FOREIGN KEY (`teacher_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `courses`
--

LOCK TABLES `courses` WRITE;
/*!40000 ALTER TABLE `courses` DISABLE KEYS */;
INSERT INTO `courses` VALUES ('crs_6dd29b79ee7f','345','English','English','Grade 9','A',3,'Mon - Fri','09:00 - 09:50','Room 102',NULL,'2026-12-21 11:43:07'),('crs_chem_9b','CHEM-903','Chemistry','کیمیاء','Grade 9','B',3,'Tue, Thu, Sat','10:30 AM - 11:15 AM','Lab 01','usr_722c8351fb70','2026-12-21 13:41:44'),('crs_math_9a','MATH-901','Mathematics','ریاضی','Grade 9','A',4,'Mon - Fri','08:30 AM - 09:15 AM','Room 101','usr_722c8351fb70','2026-12-21 13:41:44'),('crs_phys_9a','PHYS-902','Physics','طبیعیات','Grade 9','A',4,'Mon, Wed, Fri','09:30 AM - 10:15 AM','Lab 02','usr_722c8351fb70','2026-12-21 13:41:44'),('crs_urdu_10a','URDU-101','Urdu Literature','اردو ادب','Grade 10','A',3,'Mon - Thu','11:30 AM - 12:15 PM','Room 204','usr_722c8351fb70','2026-12-21 13:41:44');
/*!40000 ALTER TABLE `courses` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `domain_default_pass`
--

DROP TABLE IF EXISTS `domain_default_pass`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `domain_default_pass` (
  `role` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pass` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`role`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `domain_default_pass`
--

LOCK TABLES `domain_default_pass` WRITE;
/*!40000 ALTER TABLE `domain_default_pass` DISABLE KEYS */;
INSERT INTO `domain_default_pass` VALUES ('Admin','Admin@123'),('Faculty Coordinator','Faculty@123'),('Teacher','Teacher@123');
/*!40000 ALTER TABLE `domain_default_pass` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `dues`
--

DROP TABLE IF EXISTS `dues`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `dues` (
  `id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `student_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `class_name` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `section` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title_en` varchar(180) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title_ur` varchar(180) COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount_due` decimal(10,2) NOT NULL,
  `amount_paid` decimal(10,2) NOT NULL DEFAULT '0.00',
  `due_date` date NOT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `paid_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_dues_student` (`student_id`),
  KEY `idx_dues_hierarchy` (`class_name`,`section`,`student_id`),
  KEY `idx_dues_status` (`status`),
  CONSTRAINT `fk_dues_student` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `dues_chk_1` CHECK ((`amount_due` >= 0)),
  CONSTRAINT `dues_chk_2` CHECK ((`amount_paid` >= 0)),
  CONSTRAINT `dues_chk_3` CHECK ((`status` in (_utf8mb4'paid',_utf8mb4'partial',_utf8mb4'pending',_utf8mb4'overdue')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `dues`
--

LOCK TABLES `dues` WRITE;
/*!40000 ALTER TABLE `dues` DISABLE KEYS */;
INSERT INTO `dues` VALUES ('due_01','usr_stu_01','Grade 9','A','December Tuition Fee','ماہانہ فیس دسمبر',4500.00,4500.00,'2026-12-10','paid','2026-12-21 08:41:45','2026-12-21 13:41:44'),('due_02','usr_stu_02','Grade 9','A','December Tuition Fee','ماہانہ فیس دسمبر',4500.00,2500.00,'2026-12-28','partial',NULL,'2026-12-21 13:41:44'),('due_03','usr_stu_03','Grade 9','A','December Tuition & Lab Fee','ماہانہ و لیب فیس',5500.00,0.00,'2026-12-05','overdue',NULL,'2026-12-21 13:41:44'),('due_04','usr_stu_04','Grade 9','B','December Tuition Fee','ماہانہ فیس دسمبر',4500.00,0.00,'2026-12-30','pending',NULL,'2026-12-21 13:41:44'),('due_05','usr_stu_05','Grade 9','B','Annual Exam Fee','سالانہ امتحانی فیس',3000.00,1500.00,'2026-12-01','overdue',NULL,'2026-12-21 13:41:44'),('due_06','usr_stu_06','Grade 10','A','Board Registration & Tuition','بورڈ رجسٹریشن و فیس',6500.00,6500.00,'2026-12-12','paid','2026-12-21 08:41:45','2026-12-21 13:41:44'),('due_07','usr_stu_07','Grade 10','A','December Tuition Fee','ماہانہ فیس دسمبر',5000.00,0.00,'2026-12-29','pending',NULL,'2026-12-21 13:41:44'),('due_08','usr_stu_08','Grade 10','A','Science Practical Fee','سائنس پریکٹیکل فیس',2500.00,1000.00,'2026-12-08','overdue',NULL,'2026-12-21 13:41:44'),('due_4b6a576cddf0','stu_44057bbe5a74','Grade 9','A','Term 3 Tuition Fee','تیسری سہ ماہی ٹیوشن فیس',15000.00,0.00,'2026-12-21','pending',NULL,'2026-12-21 11:44:07');
/*!40000 ALTER TABLE `dues` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `enrollments`
--

DROP TABLE IF EXISTS `enrollments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `enrollments` (
  `id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `student_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `course_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `marks_obtained` decimal(5,2) NOT NULL DEFAULT '0.00',
  `total_marks` decimal(5,2) NOT NULL DEFAULT '100.00',
  `grade` varchar(5) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'N/A',
  `enrolled_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `student_id` (`student_id`,`course_id`),
  KEY `idx_enrollments_course` (`course_id`),
  KEY `idx_enrollments_student` (`student_id`),
  CONSTRAINT `fk_enrollments_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_enrollments_student` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `enrollments`
--

LOCK TABLES `enrollments` WRITE;
/*!40000 ALTER TABLE `enrollments` DISABLE KEYS */;
INSERT INTO `enrollments` VALUES ('enr_01','usr_stu_01','crs_math_9a',88.00,100.00,'A','2026-12-21 13:41:44'),('enr_02','usr_stu_02','crs_math_9a',94.00,100.00,'A+','2026-12-21 13:41:44'),('enr_03','usr_stu_03','crs_math_9a',72.00,100.00,'B','2026-12-21 13:41:44'),('enr_04','usr_stu_01','crs_phys_9a',81.00,100.00,'A','2026-12-21 13:41:44'),('enr_05','usr_stu_02','crs_phys_9a',91.00,100.00,'A+','2026-12-21 13:41:44'),('enr_06','usr_stu_03','crs_phys_9a',65.00,100.00,'C','2026-12-21 13:41:44'),('enr_07','usr_stu_04','crs_chem_9b',79.00,100.00,'B','2026-12-21 13:41:44'),('enr_08','usr_stu_05','crs_chem_9b',84.00,100.00,'A','2026-12-21 13:41:44'),('enr_09','usr_stu_06','crs_urdu_10a',92.00,100.00,'A+','2026-12-21 13:41:44'),('enr_10','usr_stu_07','crs_urdu_10a',76.00,100.00,'B','2026-12-21 13:41:44'),('enr_11','usr_stu_08','crs_urdu_10a',85.00,100.00,'A','2026-12-21 13:41:44'),('enr_89929726bb9f','stu_44057bbe5a74','crs_6dd29b79ee7f',0.00,100.00,'F','2026-12-21 11:43:39');
/*!40000 ALTER TABLE `enrollments` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `exam_questions`
--

DROP TABLE IF EXISTS `exam_questions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `exam_questions` (
  `exam_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `question_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `sort_order` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`exam_id`,`question_id`),
  KEY `fk_eq_question` (`question_id`),
  CONSTRAINT `fk_eq_exam` FOREIGN KEY (`exam_id`) REFERENCES `exams` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_eq_question` FOREIGN KEY (`question_id`) REFERENCES `paper_bank` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `exam_questions`
--

LOCK TABLES `exam_questions` WRITE;
/*!40000 ALTER TABLE `exam_questions` DISABLE KEYS */;
INSERT INTO `exam_questions` VALUES ('exm_phys_mid_01','pb_phys_long_01',4),('exm_phys_mid_01','pb_phys_mcq_01',1),('exm_phys_mid_01','pb_phys_mcq_02',2),('exm_phys_mid_01','pb_phys_short_01',3);
/*!40000 ALTER TABLE `exam_questions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `exams`
--

DROP TABLE IF EXISTS `exams`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `exams` (
  `id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title_ur` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title_en` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `course_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `class_name` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `section` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `exam_date` date NOT NULL,
  `duration_ur` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `duration_en` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `total_marks` decimal(6,2) NOT NULL DEFAULT '0.00',
  `language_mode` varchar(15) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'bilingual',
  `instructions_ur` text COLLATE utf8mb4_unicode_ci,
  `instructions_en` text COLLATE utf8mb4_unicode_ci,
  `header_override_ur` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `header_override_en` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_by` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_exams_course` (`course_id`),
  KEY `fk_exams_creator` (`created_by`),
  CONSTRAINT `fk_exams_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_exams_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `exams_chk_1` CHECK ((`language_mode` in (_utf8mb4'ur',_utf8mb4'en',_utf8mb4'bilingual')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `exams`
--

LOCK TABLES `exams` WRITE;
/*!40000 ALTER TABLE `exams` DISABLE KEYS */;
INSERT INTO `exams` VALUES ('exm_phys_mid_01','وسط سالہ امتحانی پرچہ - طبیعیات','Mid-Term Examination Paper - Physics','crs_phys_9a','Grade 9','A','2026-12-26','2 گھنٹے','2 Hours',10.00,'bilingual','تمام سوالات لازمی ہیں۔','Attempt all questions.',NULL,NULL,'usr_722c8351fb70','2026-12-21 13:41:44');
/*!40000 ALTER TABLE `exams` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `paper_bank`
--

DROP TABLE IF EXISTS `paper_bank`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `paper_bank` (
  `id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `course_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `class_name` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category` varchar(15) COLLATE utf8mb4_unicode_ci NOT NULL,
  `difficulty` varchar(15) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'medium',
  `marks` decimal(5,2) NOT NULL DEFAULT '1.00',
  `question_ur` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `question_en` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `options_json` text COLLATE utf8mb4_unicode_ci,
  `correct_option_idx` int DEFAULT NULL,
  `created_by` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_paper_bank_creator` (`created_by`),
  KEY `idx_paper_bank_course_cat` (`course_id`,`category`),
  CONSTRAINT `fk_paper_bank_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_paper_bank_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `paper_bank_chk_1` CHECK ((`category` in (_utf8mb4'mcq',_utf8mb4'short',_utf8mb4'long'))),
  CONSTRAINT `paper_bank_chk_2` CHECK ((`difficulty` in (_utf8mb4'easy',_utf8mb4'medium',_utf8mb4'hard'))),
  CONSTRAINT `paper_bank_chk_3` CHECK ((`marks` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `paper_bank`
--

LOCK TABLES `paper_bank` WRITE;
/*!40000 ALTER TABLE `paper_bank` DISABLE KEYS */;
INSERT INTO `paper_bank` VALUES ('pb_chem_short_01','crs_chem_9b','Grade 9','short','easy',2.00,'پانی (<b>H<sub>2</sub>O</b>) اور کاربن ڈائی آکسائیڈ (<b>CO<sub>2</sub></b>) کا مالیکیولر ماس معلوم کریں۔','Calculate the molecular mass of water (<b>H<sub>2</sub>O</b>) and carbon dioxide (<b>CO<sub>2</sub></b>).',NULL,NULL,'usr_722c8351fb70','2026-12-21 13:41:44'),('pb_math_mcq_01','crs_math_9a','Grade 9','mcq','medium',1.00,'<b>(a + b)<sup>2</sup></b> کس کے برابر ہے؟','What is the expansion of <b>(a + b)<sup>2</sup></b>?','[{\"ur\":\"a<sup>2</sup> + b<sup>2</sup>\",\"en\":\"a<sup>2</sup> + b<sup>2</sup>\"},{\"ur\":\"a<sup>2</sup> + 2ab + b<sup>2</sup>\",\"en\":\"a<sup>2</sup> + 2ab + b<sup>2</sup>\"},{\"ur\":\"a<sup>2</sup> - 2ab + b<sup>2</sup>\",\"en\":\"a<sup>2</sup> - 2ab + b<sup>2</sup>\"},{\"ur\":\"2a + 2b\",\"en\":\"2a + 2b\"}]',1,'usr_722c8351fb70','2026-12-21 13:41:44'),('pb_phys_long_01','crs_phys_9a','Grade 9','long','hard',5.00,'حرکت کی دوسری مساوات <b>S = v<sub>i</sub>t + ½at<sup>2</sup></b> گراف کی مدد سے اخذ کریں۔','Derive the second equation of motion <b>S = v<sub>i</sub>t + ½at<sup>2</sup></b> graphically.',NULL,NULL,'usr_722c8351fb70','2026-12-21 13:41:44'),('pb_phys_mcq_01','crs_phys_9a','Grade 9','mcq','easy',1.00,'رفتار (Velocity) کی ایس آئی اکائی کیا ہے؟','What is the SI unit of velocity?','[{\"ur\":\"m s<sup>-1</sup>\",\"en\":\"m s<sup>-1</sup>\"},{\"ur\":\"m s<sup>-2</sup>\",\"en\":\"m s<sup>-2</sup>\"},{\"ur\":\"kg m s<sup>-1</sup>\",\"en\":\"kg m s<sup>-1</sup>\"},{\"ur\":\"N s\",\"en\":\"N s\"}]',0,'usr_722c8351fb70','2026-12-21 13:41:44'),('pb_phys_mcq_02','crs_phys_9a','Grade 9','mcq','medium',1.00,'آئن سٹائن کی مساوات توانائی اور کمیت کا تعلق کیا ہے؟','Which equation represents Einstein’s mass-energy equivalence?','[{\"ur\":\"E = mc\",\"en\":\"E = mc\"},{\"ur\":\"E = mc<sup>2</sup>\",\"en\":\"E = mc<sup>2</sup>\"},{\"ur\":\"F = ma\",\"en\":\"F = ma\"},{\"ur\":\"P = mv\",\"en\":\"P = mv\"}]',1,'usr_722c8351fb70','2026-12-21 13:41:44'),('pb_phys_short_01','crs_phys_9a','Grade 9','short','medium',3.00,'نیوٹن کے حرکت کے دوسرے قانون کی تعریف کریں اور <b>F = ma</b> اخذ کریں۔','Define Newton’s second law of motion and derive <b>F = ma</b>.',NULL,NULL,'usr_722c8351fb70','2026-12-21 13:41:44'),('q_4309bea9d51c','crs_6dd29b79ee7f','Grade 9','short','medium',1.00,'<b>H<sup>2</sup></b>','<b>H<sup>2&nbsp;</sup></b>',NULL,NULL,'usr_01ccf8bcc7b2','2026-12-21 13:10:40'),('q_9edec458353e','crs_6dd29b79ee7f','Grade 9','long','medium',1.00,'<b>4<sub>2</sub>3</b>','<b>2<sup>2</sup>T</b><img src=\"data:image/jpeg;base64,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\" alt=\"Question illustration\">',NULL,NULL,'usr_01ccf8bcc7b2','2026-12-21 13:16:43');
/*!40000 ALTER TABLE `paper_bank` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `school_settings`
--

DROP TABLE IF EXISTS `school_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `school_settings` (
  `id` int NOT NULL DEFAULT '1',
  `school_name_ur` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `school_name_en` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `tagline_ur` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tagline_en` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address_ur` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address_en` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `exam_header_ur` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `exam_header_en` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `default_time_ur` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT '2 گھنٹے',
  `default_time_en` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT '2 Hours',
  `instructions_ur` text COLLATE utf8mb4_unicode_ci,
  `instructions_en` text COLLATE utf8mb4_unicode_ci,
  `logo_url` text COLLATE utf8mb4_unicode_ci,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `school_settings`
--

LOCK TABLES `school_settings` WRITE;
/*!40000 ALTER TABLE `school_settings` DISABLE KEYS */;
INSERT INTO `school_settings` VALUES (1,'القلم اکیڈمی ہائر سیکنڈری اسکول','Al-Qalam Academy Higher Secondary School','علم، کردار اور جدید تحقیق کا مرکز','Excellence in Knowledge, Character & Modern Inquiry','مین جی ٹی روڈ، گوجرانوالہ، پاکستان','Main G.T. Road, Gujranwala, Pakistan','وسط سالہ امتحانات 2026','Mid-Term Examinations 2026','2 گھنٹے','2 Hours','تمام سوالات لازمی ہیں۔ صاف اور خوشخط تحریر کریں۔','All questions are compulsory. Write neatly and legibly.','/src/assets/images/default_school_crest_1797661240180.jpg','2026-12-21 13:41:44');
/*!40000 ALTER TABLE `school_settings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `system_state`
--

DROP TABLE IF EXISTS `system_state`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `system_state` (
  `id` int NOT NULL DEFAULT '1',
  `logins_blocked` tinyint(1) NOT NULL DEFAULT '0',
  `db_dropped` tinyint(1) NOT NULL DEFAULT '0',
  `system_destroyed` tinyint(1) NOT NULL DEFAULT '0',
  `lock_reason_ur` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT 'سپر ایڈمن کی جانب سے سسٹم لاک ہے',
  `lock_reason_en` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT 'System login is currently locked by Super Admin',
  `updated_by` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `system_state`
--

LOCK TABLES `system_state` WRITE;
/*!40000 ALTER TABLE `system_state` DISABLE KEYS */;
INSERT INTO `system_state` VALUES (1,0,0,0,'سپر ایڈمن کی جانب سے سسٹم لاک ہے','System login is currently locked by Super Admin','usr_b88175a88c4d','2026-12-21 09:56:34');
/*!40000 ALTER TABLE `system_state` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `full_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `full_name_ur` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(190) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'pending',
  `roll_number` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `class_name` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `section` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `guardian_name` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `subject_specialty` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `token_version` int NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `approved_at` timestamp NULL DEFAULT NULL,
  `approved_by` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `roll_number` (`roll_number`),
  KEY `fk_users_approved_by` (`approved_by`),
  KEY `idx_users_role_status` (`role`,`status`),
  KEY `idx_users_class_section` (`class_name`,`section`),
  CONSTRAINT `fk_users_approved_by` FOREIGN KEY (`approved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `users_chk_1` CHECK ((`role` in (_utf8mb4'super_admin',_utf8mb4'admin',_utf8mb4'faculty',_utf8mb4'teacher',_utf8mb4'student'))),
  CONSTRAINT `users_chk_2` CHECK ((`status` in (_utf8mb4'pending',_utf8mb4'approved',_utf8mb4'rejected',_utf8mb4'suspended')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES ('stu_44057bbe5a74','Sheraz','Sheraz','456@student.alqalam.edu.pk','b19c7b1d7695dd09150e2c509bde4bbe:1097ef3f0b3a420b9e2a79aa03f85363556f56ed552a0eba9cdc3395d1343788a484f13c0fb50b3164a378cd0bb27b38b40810e19962d9cc27aa31844e8d414a','student','approved','456','Grade 9','A','234567890','Aslam',NULL,1,'2026-12-21 11:43:34','2026-12-21 11:43:34',NULL),('usr_01ccf8bcc7b2','Faculty Coordinator','فیکلٹی کوآرڈینیٹر','faculty@alqalam.edu.pk','2244255f0b36a31c26a2132319871327:e8af666ad40cfb1d11ad989229ac7c65c4742282a79ea636745d7cf00aa25ed0cec74730bf79feb562a879c18fd35aae03d87b4af0f19df9ffa628ff9148374e','faculty','approved',NULL,NULL,NULL,NULL,NULL,'Academic Coordination',3,'2026-12-21 12:02:56','2026-12-21 12:02:56','usr_b88175a88c4d'),('usr_6924890cb25b','Academy Admin','اکیڈمی منتظم','admin@alqalam.edu.pk','ac3109727b407d0f1273622bcce40ef3:7a52025d48a9c199bb7216a6e0ba9b43df047ac9f8c820d1aa23fadab70c23c4e8e2808fb9e7e6bda74fa80cedb89f384ca33bb21fca18eb0c899ca92f5b076a','admin','approved',NULL,NULL,NULL,NULL,NULL,NULL,4,'2026-12-21 07:38:15','2026-12-21 07:38:15','usr_b88175a88c4d'),('usr_722c8351fb70','Sheraz Aslam','Sheraz Aslam','techtech@tech.com','5e18ed18ef1139810f0550973f6eacbf:78443d9ef3cda8d012a1008ee6a7d6caeb266dd9ca5f2848ade57a8f13c4f6e40d893f6c9a68f91e64691934d98ec6d5c86678018fc2e858c4229fd5717b085c','teacher','approved',NULL,NULL,NULL,NULL,NULL,'Tech',7,'2026-12-21 07:47:18','2026-12-21 08:02:59','usr_b88175a88c4d'),('usr_b88175a88c4d','Super Administrator','سپر منتظمِ اعلیٰ','supersuper@super.com','756a71abc75c1ec2953f6e68dc09511c:3ec594e0f308f8e1564b5c8191023e1485abb76c15e98bd11db2f77dc83596cf5f02c9a0c94d05dd523a4e6b4a433efb3c793ca3922b345f3143fcd4f0d20478','super_admin','approved',NULL,NULL,NULL,NULL,NULL,NULL,3,'2026-12-21 07:38:15','2026-12-21 07:38:15',NULL),('usr_df34374329e5','Senior Teacher','سینئر استاد','teacher@alqalam.edu.pk','610115ff72d6a38eb97b2eaa482101d1:a7706ca1af0f7851d42fef79c2dee094c6f86b6b47cf27ca3b6678ab39863c3fe16f0732e958cc82dbee644e5e335496551baa67d4756406b43f4af3474e5159','teacher','approved',NULL,NULL,NULL,NULL,NULL,'Mathematics & Science',4,'2026-12-21 07:38:15','2026-12-21 07:38:15','usr_b88175a88c4d'),('usr_e5b79d02e136','shera','shera','sherashera@example.com','bcfa7a5372eba393bcf7dc7d99a1e6bd:be1bc7d30f83c73cac70f6493aca502f257af1b345693d0634ee0ab8ae70985792c7f6764d168bfea8586770fe4f867e5dce803991d2930fbbd109eac24d27b9','teacher','approved',NULL,NULL,NULL,NULL,NULL,'english',6,'2026-12-21 09:25:42','2026-12-21 09:25:58','usr_b88175a88c4d'),('usr_mock_pending_01','Ayesha Siddiqui','عائشہ صدیقی','ayesha.pending@alqalam.edu.pk','29326fe3e0d4c72deac204f77d77c79e:08c50a4a61b04599978c2b2c99ec646c73465522ea410a0fbeb87edc98daba5adc66057bf9fe3cbef1abf29d04c78b8b3abd0843a879f6991d60498d647f841a','teacher','approved',NULL,NULL,NULL,'0300-4112233',NULL,'Biology & Chemistry',2,'2026-12-21 13:41:44','2026-12-21 15:43:26','usr_6924890cb25b'),('usr_stu_01','Ahmed Raza','احمد رضا','ahmed.raza@student.alqalam.edu.pk','1280005da348835e42a4b303d73a8f44:b9a5d38057d974b5f51bbe42e5aa5dbef2f2ad789988a91a3d3a4749f24f916d75cce9b6bff292219f09edf0f645b826f69ba90f7dd608c69d61b747a944483a','student','approved','AQ-9A-01','Grade 9','A','0301-1112201','Muhammad Raza',NULL,1,'2026-12-21 13:41:44','2026-12-21 13:41:44',NULL),('usr_stu_02','Fatima Zahra','فاطمہ زہرا','fatima.zahra@student.alqalam.edu.pk','1280005da348835e42a4b303d73a8f44:b9a5d38057d974b5f51bbe42e5aa5dbef2f2ad789988a91a3d3a4749f24f916d75cce9b6bff292219f09edf0f645b826f69ba90f7dd608c69d61b747a944483a','student','approved','AQ-9A-02','Grade 9','A','0301-1112202','Syed Ali Haider',NULL,1,'2026-12-21 13:41:44','2026-12-21 13:41:44',NULL),('usr_stu_03','Bilal Hassan','بلال حسن','bilal.hassan@student.alqalam.edu.pk','1280005da348835e42a4b303d73a8f44:b9a5d38057d974b5f51bbe42e5aa5dbef2f2ad789988a91a3d3a4749f24f916d75cce9b6bff292219f09edf0f645b826f69ba90f7dd608c69d61b747a944483a','student','approved','AQ-9A-03','Grade 9','A','0301-1112203','Hassan Mahmood',NULL,1,'2026-12-21 13:41:44','2026-12-21 13:41:44',NULL),('usr_stu_04','Zainab Bibi','زینب بی بی','zainab.bibi@student.alqalam.edu.pk','1280005da348835e42a4b303d73a8f44:b9a5d38057d974b5f51bbe42e5aa5dbef2f2ad789988a91a3d3a4749f24f916d75cce9b6bff292219f09edf0f645b826f69ba90f7dd608c69d61b747a944483a','student','approved','AQ-9B-01','Grade 9','B','0301-1112204','Abdul Rehman',NULL,1,'2026-12-21 13:41:44','2026-12-21 13:41:44',NULL),('usr_stu_05','Usman Ghani','عثمان غنی','usman.ghani@student.alqalam.edu.pk','1280005da348835e42a4b303d73a8f44:b9a5d38057d974b5f51bbe42e5aa5dbef2f2ad789988a91a3d3a4749f24f916d75cce9b6bff292219f09edf0f645b826f69ba90f7dd608c69d61b747a944483a','student','approved','AQ-9B-02','Grade 9','B','0301-1112205','Ghulam Mustafa',NULL,1,'2026-12-21 13:41:44','2026-12-21 13:41:44',NULL),('usr_stu_06','Hafsa Noor','حفصہ نور','hafsa.noor@student.alqalam.edu.pk','1280005da348835e42a4b303d73a8f44:b9a5d38057d974b5f51bbe42e5aa5dbef2f2ad789988a91a3d3a4749f24f916d75cce9b6bff292219f09edf0f645b826f69ba90f7dd608c69d61b747a944483a','student','approved','AQ-10A-01','Grade 10','A','0301-1112206','Noor Muhammad',NULL,1,'2026-12-21 13:41:44','2026-12-21 13:41:44',NULL),('usr_stu_07','Hamza Tariq','حمزہ طارق','hamza.tariq@student.alqalam.edu.pk','1280005da348835e42a4b303d73a8f44:b9a5d38057d974b5f51bbe42e5aa5dbef2f2ad789988a91a3d3a4749f24f916d75cce9b6bff292219f09edf0f645b826f69ba90f7dd608c69d61b747a944483a','student','approved','AQ-10A-02','Grade 10','A','0301-1112207','Tariq Jamil',NULL,1,'2026-12-21 13:41:44','2026-12-21 13:41:44',NULL),('usr_stu_08','Maryam Nawaz','مریم نواز','maryam.nawaz@student.alqalam.edu.pk','1280005da348835e42a4b303d73a8f44:b9a5d38057d974b5f51bbe42e5aa5dbef2f2ad789988a91a3d3a4749f24f916d75cce9b6bff292219f09edf0f645b826f69ba90f7dd608c69d61b747a944483a','student','approved','AQ-10A-03','Grade 10','A','0301-1112208','Muhammad Nawaz',NULL,1,'2026-12-21 13:41:44','2026-12-21 13:41:44',NULL);
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-24 14:51:01
