-- ============================================================================
-- Al-Qalam Academy - Bilingual School Management System (SMS)
-- Relational SQL DDL Schema (MySQL 8+ & PostgreSQL 14+ Compatible)
-- ============================================================================
-- Note: Standard ANSI SQL types are used. For PostgreSQL, replace
-- AUTO_INCREMENT with GENERATED ALWAYS AS IDENTITY and TINYINT(1) with BOOLEAN.
-- ============================================================================

-- 1. System State (Super Admin Lockdown / Maintenance / Integrity Flags)
CREATE TABLE system_state (
    id                  INT PRIMARY KEY DEFAULT 1,
    logins_blocked      BOOLEAN NOT NULL DEFAULT FALSE,
    db_dropped          BOOLEAN NOT NULL DEFAULT FALSE,
    system_destroyed    BOOLEAN NOT NULL DEFAULT FALSE,
    lock_reason_ur      VARCHAR(255) DEFAULT 'سپر ایڈمن کی جانب سے سسٹم لاک ہے',
    lock_reason_en      VARCHAR(255) DEFAULT 'System login is currently locked by Super Admin',
    updated_by          VARCHAR(64) NULL,
    updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. School Settings & Exam Header Customization
CREATE TABLE school_settings (
    id                  INT PRIMARY KEY DEFAULT 1,
    school_name_ur      VARCHAR(200) NOT NULL,
    school_name_en      VARCHAR(200) NOT NULL,
    tagline_ur          VARCHAR(255) NULL,
    tagline_en          VARCHAR(255) NULL,
    address_ur          VARCHAR(255) NULL,
    address_en          VARCHAR(255) NULL,
    exam_header_ur      VARCHAR(255) NULL,
    exam_header_en      VARCHAR(255) NULL,
    default_time_ur     VARCHAR(100) DEFAULT '2 گھنٹے',
    default_time_en     VARCHAR(100) DEFAULT '2 Hours',
    instructions_ur     TEXT NULL,
    instructions_en     TEXT NULL,
    logo_url            TEXT NULL,
    updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. Users (RBAC: super_admin, admin, faculty, teacher, student)
CREATE TABLE users (
    id                  VARCHAR(64) PRIMARY KEY,
    full_name           VARCHAR(150) NOT NULL,
    full_name_ur        VARCHAR(150) NULL,
    email               VARCHAR(190) NOT NULL UNIQUE,
    password_hash       VARCHAR(255) NOT NULL,        -- scrypt salt:derived_key
    role                VARCHAR(20) NOT NULL CHECK (role IN ('super_admin', 'admin', 'faculty', 'teacher', 'student')),
    status              VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'suspended')),
    roll_number         VARCHAR(40) NULL UNIQUE,      -- Used for students
    class_name          VARCHAR(40) NULL,             -- e.g., Grade 9, Grade 10
    section             VARCHAR(20) NULL,             -- e.g., A, B
    phone               VARCHAR(40) NULL,
    guardian_name       VARCHAR(150) NULL,
    subject_specialty   VARCHAR(120) NULL,            -- Used for teachers
    token_version       INT NOT NULL DEFAULT 1,       -- Incremented on password change / revoke
    created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    approved_at         TIMESTAMP NULL,
    approved_by         VARCHAR(64) NULL,
    CONSTRAINT fk_users_approved_by FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_users_role_status ON users (role, status);
CREATE INDEX idx_users_class_section ON users (class_name, section);

-- 4. Courses
CREATE TABLE courses (
    id                  VARCHAR(64) PRIMARY KEY,
    code                VARCHAR(30) NOT NULL UNIQUE,
    title_en            VARCHAR(180) NOT NULL,
    title_ur            VARCHAR(180) NOT NULL,
    class_name          VARCHAR(40) NOT NULL,
    section             VARCHAR(20) NOT NULL,
    credit_hours        INT NOT NULL DEFAULT 3,
    schedule_day        VARCHAR(60) NOT NULL,
    schedule_time       VARCHAR(60) NOT NULL,
    room                VARCHAR(40) NULL,
    teacher_id          VARCHAR(64) NULL,
    created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_courses_teacher FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_courses_class_section ON courses (class_name, section);
CREATE INDEX idx_courses_teacher ON courses (teacher_id);

-- 5. Enrollments (Student <-> Course mapping + academic marks)
CREATE TABLE enrollments (
    id                  VARCHAR(64) PRIMARY KEY,
    student_id          VARCHAR(64) NOT NULL,
    course_id           VARCHAR(64) NOT NULL,
    marks_obtained      DECIMAL(5, 2) NOT NULL DEFAULT 0,
    total_marks         DECIMAL(5, 2) NOT NULL DEFAULT 100,
    grade               VARCHAR(5) NOT NULL DEFAULT 'N/A',
    enrolled_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (student_id, course_id),
    CONSTRAINT fk_enrollments_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_enrollments_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
);

CREATE INDEX idx_enrollments_course ON enrollments (course_id);
CREATE INDEX idx_enrollments_student ON enrollments (student_id);

-- 6. Daily Attendance Records
CREATE TABLE attendance (
    id                  VARCHAR(64) PRIMARY KEY,
    course_id           VARCHAR(64) NOT NULL,
    student_id          VARCHAR(64) NOT NULL,
    attendance_date     DATE NOT NULL,
    status              VARCHAR(15) NOT NULL CHECK (status IN ('present', 'absent', 'late')),
    remarks             VARCHAR(255) NULL,
    marked_by           VARCHAR(64) NULL,
    marked_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (course_id, student_id, attendance_date),
    CONSTRAINT fk_attendance_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    CONSTRAINT fk_attendance_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_attendance_marked_by FOREIGN KEY (marked_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_attendance_date ON attendance (attendance_date);
CREATE INDEX idx_attendance_course_date ON attendance (course_id, attendance_date);

-- 7. Dues / Fee Ledger (Supports Hierarchical Tree: Class -> Section -> Student)
CREATE TABLE dues (
    id                  VARCHAR(64) PRIMARY KEY,
    student_id          VARCHAR(64) NOT NULL,
    class_name          VARCHAR(40) NOT NULL,
    section             VARCHAR(20) NOT NULL,
    title_en            VARCHAR(180) NOT NULL,
    title_ur            VARCHAR(180) NOT NULL,
    amount_due          DECIMAL(10, 2) NOT NULL CHECK (amount_due >= 0),
    amount_paid         DECIMAL(10, 2) NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
    due_date            DATE NOT NULL,
    status              VARCHAR(20) NOT NULL CHECK (status IN ('paid', 'partial', 'pending', 'overdue')),
    paid_at             TIMESTAMP NULL,
    created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_dues_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_dues_hierarchy ON dues (class_name, section, student_id);
CREATE INDEX idx_dues_status ON dues (status);

-- 8. Paper Bank (MCQs, Short Questions, Long Questions)
CREATE TABLE paper_bank (
    id                  VARCHAR(64) PRIMARY KEY,
    course_id           VARCHAR(64) NOT NULL,
    class_name          VARCHAR(40) NOT NULL,
    category            VARCHAR(15) NOT NULL CHECK (category IN ('mcq', 'short', 'long')),
    difficulty          VARCHAR(15) NOT NULL DEFAULT 'medium' CHECK (difficulty IN ('easy', 'medium', 'hard')),
    marks               DECIMAL(5, 2) NOT NULL DEFAULT 1 CHECK (marks > 0),
    question_ur         TEXT NOT NULL,
    question_en         TEXT NOT NULL,
    options_json        TEXT NULL,                    -- JSON array of {ur, en} for MCQs
    correct_option_idx  INT NULL,                     -- 0..3 index for MCQs
    created_by          VARCHAR(64) NULL,
    created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_paper_bank_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    CONSTRAINT fk_paper_bank_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_paper_bank_course_cat ON paper_bank (course_id, category);

-- 9. Generated Exams
CREATE TABLE exams (
    id                  VARCHAR(64) PRIMARY KEY,
    title_ur            VARCHAR(200) NOT NULL,
    title_en            VARCHAR(200) NOT NULL,
    course_id           VARCHAR(64) NOT NULL,
    class_name          VARCHAR(40) NOT NULL,
    section             VARCHAR(20) NULL,
    exam_date           DATE NOT NULL,
    duration_ur         VARCHAR(80) NOT NULL,
    duration_en         VARCHAR(80) NOT NULL,
    total_marks         DECIMAL(6, 2) NOT NULL DEFAULT 0,
    language_mode       VARCHAR(15) NOT NULL DEFAULT 'bilingual' CHECK (language_mode IN ('ur', 'en', 'bilingual')),
    instructions_ur     TEXT NULL,
    instructions_en     TEXT NULL,
    header_override_ur  VARCHAR(255) NULL,
    header_override_en  VARCHAR(255) NULL,
    created_by          VARCHAR(64) NULL,
    created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_exams_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
    CONSTRAINT fk_exams_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- 10. Exam Questions Join Table (Ordered snapshot of selected paper_bank items)
CREATE TABLE exam_questions (
    exam_id             VARCHAR(64) NOT NULL,
    question_id         VARCHAR(64) NOT NULL,
    sort_order          INT NOT NULL DEFAULT 0,
    PRIMARY KEY (exam_id, question_id),
    CONSTRAINT fk_eq_exam FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
    CONSTRAINT fk_eq_question FOREIGN KEY (question_id) REFERENCES paper_bank(id) ON DELETE CASCADE
);

-- 11. Security & Administrative Audit Logs
CREATE TABLE audit_logs (
    id                  VARCHAR(64) PRIMARY KEY,
    actor_id            VARCHAR(64) NULL,
    actor_email         VARCHAR(190) NOT NULL,
    actor_role          VARCHAR(30) NOT NULL,
    action              VARCHAR(80) NOT NULL,
    target_summary      VARCHAR(255) NOT NULL,
    created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_created ON audit_logs (created_at);
