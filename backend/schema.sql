-- TurmericFlow MySQL Relational Schema
-- Covers all 6 stakeholder roles, HOD cultivation modules, AI Soil Testing,
-- Work Diary, Processing & Quality, Supply Chain, Market Prices, Finance, Chatbot & Sync.

CREATE DATABASE IF NOT EXISTS turmericflow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE turmericflow;

-- 1. Core Users & Role Profiles
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE,
  mobile VARCHAR(20) NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('farmer', 'worker', 'warehouse', 'transporter', 'buyer', 'expert') NOT NULL DEFAULT 'farmer',
  preferred_lang ENUM('en', 'ta', 'hi', 'th') NOT NULL DEFAULT 'en',
  state VARCHAR(100) NOT NULL DEFAULT '',
  district VARCHAR(100) NOT NULL DEFAULT '',
  village VARCHAR(100) NOT NULL DEFAULT '',
  photo_url MEDIUMTEXT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role),
  INDEX idx_users_mobile (mobile)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS farmer_profiles (
  user_id VARCHAR(64) PRIMARY KEY,
  farm_name VARCHAR(150) NULL,
  land_area DECIMAL(10, 2) NULL,
  land_unit ENUM('acre', 'hectare') NOT NULL DEFAULT 'acre',
  experience_years INT NULL,
  primary_variety VARCHAR(100) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS worker_profiles (
  user_id VARCHAR(64) PRIMARY KEY,
  skills VARCHAR(255) NULL,
  daily_wage_expectation DECIMAL(10, 2) NULL,
  available BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS warehouse_profiles (
  user_id VARCHAR(64) PRIMARY KEY,
  facility_name VARCHAR(150) NULL,
  capacity_kg INT NOT NULL DEFAULT 20000,
  storage_type VARCHAR(80) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS transporter_profiles (
  user_id VARCHAR(64) PRIMARY KEY,
  vehicle_type VARCHAR(80) NULL,
  vehicle_number VARCHAR(40) NULL,
  capacity_kg INT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS buyer_profiles (
  user_id VARCHAR(64) PRIMARY KEY,
  company_name VARCHAR(150) NULL,
  gst_number VARCHAR(30) NULL,
  preferred_varieties VARCHAR(255) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS agriculture_officers (
  user_id VARCHAR(64) PRIMARY KEY,
  department VARCHAR(150) NULL,
  designation VARCHAR(120) NULL,
  jurisdiction VARCHAR(150) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 2. Farms
CREATE TABLE IF NOT EXISTS farms (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  farm_name VARCHAR(150) NOT NULL,
  state VARCHAR(100) NOT NULL,
  district VARCHAR(100) NOT NULL,
  village VARCHAR(100) NOT NULL,
  land_area DECIMAL(10, 2) NOT NULL,
  land_unit ENUM('acre', 'hectare') NOT NULL DEFAULT 'acre',
  latitude DECIMAL(10, 6) NULL,
  longitude DECIMAL(10, 6) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_farms_user (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. Soil Reports & AI Soil Analysis
CREATE TABLE IF NOT EXISTS soil_reports (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  farm_id VARCHAR(64) NULL,
  farm_name VARCHAR(150) NOT NULL,
  state VARCHAR(100) NOT NULL,
  district VARCHAR(100) NOT NULL,
  village VARCHAR(100) NOT NULL,
  land_area DECIMAL(10, 2) NULL,
  land_unit ENUM('acre', 'hectare') NOT NULL DEFAULT 'acre',
  latitude VARCHAR(30) NULL,
  longitude VARCHAR(30) NULL,
  soil_type VARCHAR(40) NULL,
  ph DECIMAL(5, 2) NULL,
  nitrogen DECIMAL(8, 2) NULL,
  phosphorus DECIMAL(8, 2) NULL,
  potassium DECIMAL(8, 2) NULL,
  organic_carbon DECIMAL(6, 2) NULL,
  electrical_conductivity DECIMAL(8, 3) NULL,
  moisture DECIMAL(6, 2) NULL,
  soil_drainage VARCHAR(20) NULL,
  irrigation VARCHAR(20) NULL,
  water_source VARCHAR(40) NULL,
  field_drainage VARCHAR(20) NULL,
  rainfall VARCHAR(20) NULL,
  temperature VARCHAR(20) NULL,
  previous_crop VARCHAR(100) NULL,
  season VARCHAR(30) NULL,
  certificate_url VARCHAR(500) NULL,
  certificate_name VARCHAR(255) NULL,
  certificate_mime VARCHAR(100) NULL,
  raw_input_json JSON NULL,
  client_uid VARCHAR(80) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_soil_reports_user (user_id, created_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (farm_id) REFERENCES farms(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS soil_analysis (
  id VARCHAR(64) PRIMARY KEY,
  soil_report_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  suitability_status ENUM('suitable', 'needsImprovement', 'notRecommended') NOT NULL,
  score INT NULL,
  factors_json JSON NULL,
  extracted_lab_json JSON NULL,
  ai_explanation_json JSON NULL,
  result_json JSON NOT NULL,
  ai_model VARCHAR(80) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_soil_analysis_report (soil_report_id),
  FOREIGN KEY (soil_report_id) REFERENCES soil_reports(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. Land Preparation Tasks
CREATE TABLE IF NOT EXISTS prep_tasks (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  stage TINYINT NOT NULL,
  title_key VARCHAR(80) NULL,
  title VARCHAR(200) NULL,
  desc_key VARCHAR(80) NULL,
  description TEXT NULL,
  priority ENUM('high', 'medium', 'low') NOT NULL DEFAULT 'medium',
  due_date DATE NOT NULL,
  notes TEXT NULL,
  status ENUM('todo', 'in_progress', 'done') NOT NULL DEFAULT 'todo',
  completed_at DATETIME NULL,
  client_uid VARCHAR(80) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_prep_user (user_id, stage),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. HOD Cultivation & Crop Management Tables
CREATE TABLE IF NOT EXISTS seed_records (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  farm_id VARCHAR(64) NULL,
  variety VARCHAR(120) NOT NULL,
  quantity_kg DECIMAL(10, 2) NOT NULL,
  source VARCHAR(150) NULL,
  purchase_date DATE NULL,
  cost_inr DECIMAL(12, 2) NULL,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_seed_user (user_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (farm_id) REFERENCES farms(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS seed_treatment (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  farm_id VARCHAR(64) NULL,
  seed_record_id VARCHAR(64) NULL,
  variety VARCHAR(120) NOT NULL,
  treatment_method VARCHAR(200) NOT NULL,
  chemical_or_bio VARCHAR(200) NULL,
  treatment_date DATE NOT NULL,
  ai_recommendation TEXT NULL,
  notes TEXT NULL,
  client_uid VARCHAR(80) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_seed_treat_user (user_id, treatment_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (farm_id) REFERENCES farms(id) ON DELETE SET NULL,
  FOREIGN KEY (seed_record_id) REFERENCES seed_records(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS planting_records (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  farm_id VARCHAR(64) NULL,
  variety VARCHAR(120) NOT NULL,
  area_acres DECIMAL(10, 2) NOT NULL,
  planted_on DATE NOT NULL,
  stage ENUM('planted', 'growing', 'ready', 'harvested') NOT NULL DEFAULT 'planted',
  estimated_seed_kg DECIMAL(10, 2) NULL,
  spacing_cm VARCHAR(60) NULL,
  logs_json JSON NULL,
  client_uid VARCHAR(80) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_planting_user (user_id, planted_on),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (farm_id) REFERENCES farms(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS irrigation_records (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  planting_id VARCHAR(64) NULL,
  irrigation_date DATE NOT NULL,
  method VARCHAR(80) NOT NULL DEFAULT 'drip',
  water_quantity_liters DECIMAL(12, 2) NULL,
  duration_minutes INT NULL,
  cost_inr DECIMAL(10, 2) NULL,
  ai_suggestion TEXT NULL,
  notes TEXT NULL,
  client_uid VARCHAR(80) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_irrigation_user (user_id, irrigation_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (planting_id) REFERENCES planting_records(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS fertilizer_records (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  planting_id VARCHAR(64) NULL,
  fertilizer_name VARCHAR(150) NOT NULL,
  quantity_kg DECIMAL(10, 2) NOT NULL,
  application_date DATE NOT NULL,
  cost_inr DECIMAL(12, 2) NOT NULL DEFAULT 0,
  soil_recommendation TEXT NULL,
  notes TEXT NULL,
  client_uid VARCHAR(80) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_fertilizer_user (user_id, application_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (planting_id) REFERENCES planting_records(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS weed_management (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  planting_id VARCHAR(64) NULL,
  activity_date DATE NOT NULL,
  method VARCHAR(150) NOT NULL,
  photo_url VARCHAR(500) NULL,
  ai_weed_identification TEXT NULL,
  ai_management_suggestion TEXT NULL,
  cost_inr DECIMAL(10, 2) NULL,
  notes TEXT NULL,
  client_uid VARCHAR(80) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_weed_user (user_id, activity_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (planting_id) REFERENCES planting_records(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS growth_photos (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  planting_id VARCHAR(64) NULL,
  recorded_date DATE NOT NULL,
  photo_url VARCHAR(500) NULL,
  plant_height_cm DECIMAL(8, 2) NULL,
  leaf_count INT NULL,
  ai_growth_analysis TEXT NULL,
  ai_suggestions TEXT NULL,
  notes TEXT NULL,
  client_uid VARCHAR(80) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_growth_user (user_id, recorded_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (planting_id) REFERENCES planting_records(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS crop_health_records (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  planting_id VARCHAR(64) NULL,
  recorded_date DATE NOT NULL,
  plant_height_cm DECIMAL(8, 2) NULL,
  leaves_count INT NULL,
  crop_condition ENUM('healthy', 'moderate', 'poor') NOT NULL DEFAULT 'healthy',
  soil_moisture ENUM('adequate', 'dry', 'excess') NOT NULL DEFAULT 'adequate',
  symptoms_json JSON NULL,
  photo_url VARCHAR(500) NULL,
  ai_diagnosis_json JSON NULL,
  expert_consult_recommended BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT NULL,
  client_uid VARCHAR(80) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_health_user (user_id, recorded_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (planting_id) REFERENCES planting_records(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS cultivation_activities (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  planting_id VARCHAR(64) NULL,
  activity_date DATE NOT NULL,
  activity_type VARCHAR(80) NOT NULL,
  description TEXT NOT NULL,
  client_uid VARCHAR(80) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_cult_act_user (user_id, activity_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (planting_id) REFERENCES planting_records(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 6. Work Diary (Chat-style farmer activity logger)
CREATE TABLE IF NOT EXISTS work_diary (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  farm_id VARCHAR(64) NULL,
  entry_date DATE NOT NULL,
  activity_type VARCHAR(80) NOT NULL DEFAULT 'general',
  description TEXT NOT NULL,
  ai_parsed BOOLEAN NOT NULL DEFAULT FALSE,
  client_uid VARCHAR(80) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_diary_user (user_id, entry_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (farm_id) REFERENCES farms(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 7. Finance Records
CREATE TABLE IF NOT EXISTS finance_records (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  record_type ENUM('expense', 'income', 'loan', 'repayment', 'budget', 'scheme') NOT NULL,
  category VARCHAR(80) NOT NULL,
  amount DECIMAL(12, 2) NOT NULL DEFAULT 0,
  record_date DATE NOT NULL,
  payment_method ENUM('cash', 'upi', 'bank') NULL,
  note TEXT NULL,
  metadata_json JSON NULL,
  client_uid VARCHAR(80) NULL UNIQUE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_finance_user (user_id, record_type, record_date),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. Harvest, Processing, Grading, Quality, Storage, Transport & Orders
CREATE TABLE IF NOT EXISTS harvest_records (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(40) NOT NULL,
  farmer_id VARCHAR(64) NOT NULL,
  planting_id VARCHAR(64) NULL,
  variety VARCHAR(120) NOT NULL,
  qty_kg DECIMAL(12, 2) NOT NULL,
  harvested_on DATE NOT NULL,
  processed_step INT NOT NULL DEFAULT 0,
  grade ENUM('A', 'B', 'C') NULL,
  processor_id VARCHAR(64) NULL,
  storage_status ENUM('none', 'requested', 'stored') NOT NULL DEFAULT 'none',
  warehouse_id VARCHAR(64) NULL,
  listing_status ENUM('none', 'listed', 'sold') NOT NULL DEFAULT 'none',
  ask_price DECIMAL(10, 2) NULL,
  buyer_id VARCHAR(64) NULL,
  sold_price DECIMAL(10, 2) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_harvest_farmer (farmer_id),
  INDEX idx_harvest_listing (listing_status),
  FOREIGN KEY (farmer_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (planting_id) REFERENCES planting_records(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS processing_batches (
  id VARCHAR(64) PRIMARY KEY,
  harvest_id VARCHAR(64) NULL,
  user_id VARCHAR(64) NOT NULL,
  batch_number VARCHAR(64) NOT NULL,
  variety VARCHAR(120) NOT NULL,
  raw_qty_kg DECIMAL(12, 2) NOT NULL,
  current_stage ENUM('separation', 'processing', 'boiling', 'polishing', 'drying', 'grading', 'quality', 'storage') NOT NULL DEFAULT 'separation',
  final_qty_kg DECIMAL(12, 2) NULL,
  quality_grade ENUM('A', 'B', 'C') NULL,
  storage_location VARCHAR(150) NULL,
  started_on DATE NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_proc_batch_user (user_id, batch_number),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (harvest_id) REFERENCES harvest_records(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS processing_records (
  id VARCHAR(64) PRIMARY KEY,
  batch_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  stage ENUM('separation', 'processing', 'boiling', 'polishing', 'drying', 'grading', 'quality', 'storage') NOT NULL,
  processing_date DATE NOT NULL,
  input_qty_kg DECIMAL(12, 2) NULL,
  output_qty_kg DECIMAL(12, 2) NULL,
  drying_details VARCHAR(255) NULL,
  moisture_pct DECIMAL(5, 2) NULL,
  ai_guidance TEXT NULL,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_proc_rec_batch (batch_id),
  FOREIGN KEY (batch_id) REFERENCES processing_batches(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS grading_records (
  id VARCHAR(64) PRIMARY KEY,
  batch_id VARCHAR(64) NULL,
  harvest_id VARCHAR(64) NULL,
  user_id VARCHAR(64) NOT NULL,
  grade ENUM('A', 'B', 'C') NOT NULL,
  curcumin_pct_est DECIMAL(5, 2) NULL,
  color_score VARCHAR(60) NULL,
  photo_url VARCHAR(500) NULL,
  ai_grade_estimate TEXT NULL,
  graded_on DATE NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (batch_id) REFERENCES processing_batches(id) ON DELETE SET NULL,
  FOREIGN KEY (harvest_id) REFERENCES harvest_records(id) ON DELETE SET NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS quality_reports (
  id VARCHAR(64) PRIMARY KEY,
  batch_id VARCHAR(64) NULL,
  user_id VARCHAR(64) NOT NULL,
  moisture_pct DECIMAL(5, 2) NULL,
  foreign_matter_pct DECIMAL(5, 2) NULL,
  visual_defects VARCHAR(255) NULL,
  ai_quality_summary TEXT NULL,
  is_lab_certified BOOLEAN NOT NULL DEFAULT FALSE,
  report_date DATE NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (batch_id) REFERENCES processing_batches(id) ON DELETE SET NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS storage_records (
  id VARCHAR(64) PRIMARY KEY,
  harvest_id VARCHAR(64) NULL,
  batch_id VARCHAR(64) NULL,
  warehouse_id VARCHAR(64) NOT NULL,
  farmer_id VARCHAR(64) NOT NULL,
  qty_kg DECIMAL(12, 2) NOT NULL,
  status ENUM('requested', 'stored', 'released') NOT NULL DEFAULT 'requested',
  bay_location VARCHAR(100) NULL,
  temperature_c DECIMAL(5, 2) NULL,
  humidity_pct DECIMAL(5, 2) NULL,
  stored_on DATE NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (harvest_id) REFERENCES harvest_records(id) ON DELETE SET NULL,
  FOREIGN KEY (batch_id) REFERENCES processing_batches(id) ON DELETE SET NULL,
  FOREIGN KEY (warehouse_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (farmer_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(64) PRIMARY KEY,
  lot_id VARCHAR(64) NOT NULL,
  buyer_id VARCHAR(64) NOT NULL,
  price_per_kg DECIMAL(10, 2) NOT NULL,
  status ENUM('open', 'accepted', 'rejected') NOT NULL DEFAULT 'open',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_orders_lot (lot_id),
  FOREIGN KEY (lot_id) REFERENCES harvest_records(id) ON DELETE CASCADE,
  FOREIGN KEY (buyer_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS transport_records (
  id VARCHAR(64) PRIMARY KEY,
  lot_id VARCHAR(64) NOT NULL,
  from_location VARCHAR(200) NOT NULL,
  to_location VARCHAR(200) NOT NULL,
  transporter_id VARCHAR(64) NULL,
  status ENUM('open', 'accepted', 'picked', 'delivered') NOT NULL DEFAULT 'open',
  fare_inr DECIMAL(10, 2) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_transport_status (status),
  FOREIGN KEY (lot_id) REFERENCES harvest_records(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Worker Jobs & Agri Department Advisories (Preserving existing supply-chain features)
CREATE TABLE IF NOT EXISTS worker_jobs (
  id VARCHAR(64) PRIMARY KEY,
  farmer_id VARCHAR(64) NOT NULL,
  title VARCHAR(200) NOT NULL,
  job_date DATE NOT NULL,
  wage_inr DECIMAL(10, 2) NOT NULL,
  kind ENUM('field', 'processing') NOT NULL DEFAULT 'field',
  lot_id VARCHAR(64) NULL,
  worker_id VARCHAR(64) NULL,
  status ENUM('open', 'taken', 'done') NOT NULL DEFAULT 'open',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (farmer_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS advisories (
  id VARCHAR(64) PRIMARY KEY,
  author_id VARCHAR(64) NOT NULL,
  kind ENUM('scheme', 'advisory') NOT NULL DEFAULT 'advisory',
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 9. Market Prices & AI Price Predictions
CREATE TABLE IF NOT EXISTS market_prices (
  id VARCHAR(64) PRIMARY KEY,
  market_id VARCHAR(60) NOT NULL,
  variety_id VARCHAR(60) NOT NULL,
  min_price DECIMAL(10, 2) NOT NULL,
  modal_price DECIMAL(10, 2) NOT NULL,
  max_price DECIMAL(10, 2) NOT NULL,
  price_date DATE NOT NULL,
  source VARCHAR(150) NOT NULL,
  is_manual BOOLEAN NOT NULL DEFAULT TRUE,
  entered_by VARCHAR(150) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_market_prices_lookup (market_id, variety_id, price_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS price_predictions (
  id VARCHAR(64) PRIMARY KEY,
  market_id VARCHAR(60) NOT NULL,
  variety_id VARCHAR(60) NOT NULL,
  prediction_date DATE NOT NULL,
  horizon_days INT NOT NULL DEFAULT 7,
  predicted_modal DECIMAL(10, 2) NOT NULL,
  direction ENUM('rising', 'falling', 'steady') NOT NULL DEFAULT 'steady',
  rationale TEXT NULL,
  ai_model VARCHAR(80) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_price_pred_lookup (market_id, variety_id, prediction_date)
) ENGINE=InnoDB;

-- 10. Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  notif_type VARCHAR(50) NOT NULL,
  title VARCHAR(200) NULL,
  body TEXT NULL,
  vars_json JSON NULL,
  dedupe_key VARCHAR(120) NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_notif_user (user_id, is_read, created_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 11. AI Chatbot Conversations & Messages
CREATE TABLE IF NOT EXISTS chatbot_conversations (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  title VARCHAR(180) NOT NULL DEFAULT 'TurmericFlow AI Chat',
  lang ENUM('en', 'ta', 'hi', 'th') NOT NULL DEFAULT 'en',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_chat_conv_user (user_id, updated_at),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS chatbot_messages (
  id VARCHAR(64) PRIMARY KEY,
  conversation_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  sender ENUM('user', 'assistant') NOT NULL,
  message_text TEXT NOT NULL,
  lang ENUM('en', 'ta', 'hi', 'th') NOT NULL DEFAULT 'en',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_chat_msg_conv (conversation_id, created_at),
  FOREIGN KEY (conversation_id) REFERENCES chatbot_conversations(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
