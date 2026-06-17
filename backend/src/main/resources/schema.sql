-- Database Schema for AI Job Agent
-- Supports MySQL 8

CREATE DATABASE IF NOT EXISTS ai_job_agent;
USE ai_job_agent;

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    phone VARCHAR(50),
    preferred_location VARCHAR(255),
    expected_salary INT,
    preferred_role VARCHAR(255) DEFAULT 'Java Full Stack Developer',
    prefer_remote BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Resumes Table
CREATE TABLE IF NOT EXISTS resumes (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path VARCHAR(512) NOT NULL,
    raw_text LONGTEXT,
    extracted_skills LONGTEXT,
    extracted_projects LONGTEXT,
    extracted_experience LONGTEXT,
    ats_score INT DEFAULT 0,
    missing_keywords LONGTEXT,
    is_active BOOLEAN DEFAULT TRUE,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. Jobs Table
CREATE TABLE IF NOT EXISTS jobs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    job_id VARCHAR(100) UNIQUE,
    title VARCHAR(255) NOT NULL,
    company VARCHAR(255) NOT NULL,
    location VARCHAR(255),
    job_type VARCHAR(100),
    experience_level VARCHAR(100),
    min_salary INT,
    max_salary INT,
    currency VARCHAR(10) DEFAULT 'INR',
    description LONGTEXT,
    requirements LONGTEXT,
    source VARCHAR(100) DEFAULT 'Scraped',
    url VARCHAR(512),
    match_score INT DEFAULT 0,
    is_applied BOOLEAN DEFAULT FALSE,
    posted_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Job Applications Table
CREATE TABLE IF NOT EXISTS job_applications (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    job_id BIGINT NOT NULL,
    resume_id BIGINT,
    status VARCHAR(100) DEFAULT 'Applied', -- 'Applied', 'Assessment', 'Interview', 'Rejected', 'Offer'
    application_url VARCHAR(512),
    cover_letter LONGTEXT,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    interview_date TIMESTAMP NULL,
    interview_notes LONGTEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
    FOREIGN KEY (resume_id) REFERENCES resumes(id) ON DELETE SET NULL
);
