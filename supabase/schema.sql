-- =============================================================================
-- FloodConnect PostgreSQL / Supabase Database Schema
-- Target Region: East Godavari District, Andhra Pradesh, India
-- =============================================================================
-- Paste and run this entire script in the Supabase SQL Editor on an empty
-- project (safe to re-run — uses CREATE TABLE IF NOT EXISTS, DROP POLICY IF
-- EXISTS, DROP TRIGGER IF EXISTS, and ON CONFLICT clauses).
--
-- Tables created (18 total):
--   Core requested (14):
--     1.  profiles
--     2.  incidents
--     3.  emergency_requests
--     4.  assignments
--     5.  rescue_teams
--     6.  shelters
--     7.  alerts
--     8.  official_info
--     9.  notifications
--     10. audit_log
--     11. localities (seeded with the 17 East Godavari localities)
--     12. historical_flood_events
--     13. river_gauge_readings
--     14. rainfall_records
--   Supporting app tables used by supabaseDataLayer.js (4):
--     15. volunteers
--     16. volunteer_tasks
--     17. incident_verification_history
--     18. rescue_status_history
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. EXTENSIONS & SEQUENCES
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SEQUENCE IF NOT EXISTS public.incident_code_seq START 1;
CREATE SEQUENCE IF NOT EXISTS public.emergency_code_seq START 1;

-- -----------------------------------------------------------------------------
-- 2. UTILITY TRIGGER FUNCTIONS (timestamps & human-readable codes)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.generate_incident_code()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  seq_num INTEGER;
BEGIN
  IF NEW.incident_code IS NULL OR NEW.incident_code = '' THEN
    seq_num := NEXTVAL('public.incident_code_seq');
    NEW.incident_code :=
      'INC-' || TO_CHAR(NOW() AT TIME ZONE 'Asia/Kolkata', 'YYYYMMDD') || '-' ||
      LPAD((seq_num % 10000)::TEXT, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.generate_emergency_code()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  seq_num INTEGER;
BEGIN
  IF NEW.request_code IS NULL OR NEW.request_code = '' THEN
    seq_num := NEXTVAL('public.emergency_code_seq');
    NEW.request_code :=
      'ER-' || TO_CHAR(NOW() AT TIME ZONE 'Asia/Kolkata', 'YYYYMMDD') || '-' ||
      LPAD((seq_num % 10000)::TEXT, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. TABLES (18 tables, dependency-ordered)
-- -----------------------------------------------------------------------------

-- 3.1 profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  preferred_language TEXT NOT NULL DEFAULT 'en'
    CHECK (preferred_language IN ('en', 'hi', 'te')),
  district TEXT NOT NULL DEFAULT 'East Godavari',
  locality TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'citizen'
    CHECK (role IN ('citizen', 'volunteer', 'rescue_team', 'admin')),
  volunteer_status TEXT NOT NULL DEFAULT 'none'
    CHECK (volunteer_status IN ('none', 'pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.2 localities (the 17 East Godavari localities)
CREATE TABLE IF NOT EXISTS public.localities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  mandal TEXT NOT NULL,
  district TEXT NOT NULL DEFAULT 'East Godavari',
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.3 shelters
CREATE TABLE IF NOT EXISTS public.shelters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  locality TEXT NOT NULL,
  district TEXT NOT NULL DEFAULT 'East Godavari',
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  capacity INTEGER NOT NULL CHECK (capacity >= 0),
  current_occupancy INTEGER NOT NULL DEFAULT 0 CHECK (current_occupancy >= 0),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'near_capacity', 'full', 'closed')),
  amenities TEXT[] NOT NULL DEFAULT '{}',
  contact_officer_name TEXT DEFAULT '',
  info_origin TEXT NOT NULL DEFAULT 'admin_verified'
    CHECK (info_origin IN ('official_government', 'admin_verified')),
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.4 incidents
CREATE TABLE IF NOT EXISTS public.incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_code TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'residential_flooding'
    CHECK (category IN (
      'residential_flooding',
      'road_waterlogging',
      'bridge_blockage',
      'embankment_breach',
      'drainage_overflow',
      'power_or_utility_hazard',
      'other'
    )),
  location_text TEXT NOT NULL,
  locality TEXT NOT NULL,
  district TEXT NOT NULL DEFAULT 'East Godavari',
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  severity TEXT NOT NULL DEFAULT 'medium'
    CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  reviewed_priority TEXT
    CHECK (reviewed_priority IS NULL OR reviewed_priority IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'pending_verification'
    CHECK (status IN ('pending_verification', 'verified', 'rejected', 'duplicate')),
  info_origin TEXT NOT NULL DEFAULT 'citizen_submitted'
    CHECK (info_origin IN ('citizen_submitted', 'admin_verified', 'official_government', 'ai_suggested')),
  observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  contact_phone TEXT DEFAULT '',
  photo_urls TEXT[] NOT NULL DEFAULT '{}',
  ai_triage_note TEXT,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.5 rescue_teams
CREATE TABLE IF NOT EXISTS public.rescue_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  team_type TEXT NOT NULL DEFAULT 'boat_rescue'
    CHECK (team_type IN (
      'boat_rescue',
      'medical_response',
      'evacuation_transport',
      'ndrf_sdrf_liaison',
      'utility_clearance'
    )),
  base_location TEXT NOT NULL,
  district TEXT NOT NULL DEFAULT 'East Godavari',
  capacity INTEGER NOT NULL DEFAULT 6 CHECK (capacity > 0),
  equipment_summary TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'available'
    CHECK (status IN ('available', 'deployed', 'standby', 'offline')),
  lead_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.6 emergency_requests (contact details, medical needs & coordinates strictly RLS-protected)
CREATE TABLE IF NOT EXISTS public.emergency_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_code TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requester_name TEXT NOT NULL DEFAULT '',
  contact_phone TEXT NOT NULL,
  people_count INTEGER NOT NULL DEFAULT 1 CHECK (people_count >= 1),
  children_count INTEGER NOT NULL DEFAULT 0 CHECK (children_count >= 0),
  elderly_count INTEGER NOT NULL DEFAULT 0 CHECK (elderly_count >= 0),
  vulnerable_count INTEGER NOT NULL DEFAULT 0 CHECK (vulnerable_count >= 0),
  medical_needs TEXT DEFAULT '',
  accessibility_needs TEXT DEFAULT '',
  description TEXT NOT NULL,
  photo_urls TEXT[] NOT NULL DEFAULT '{}',
  location_text TEXT NOT NULL,
  locality TEXT NOT NULL,
  district TEXT NOT NULL DEFAULT 'East Godavari',
  latitude DOUBLE PRECISION NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude DOUBLE PRECISION NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  severity TEXT NOT NULL DEFAULT 'high'
    CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  reviewed_priority TEXT
    CHECK (reviewed_priority IS NULL OR reviewed_priority IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN (
      'pending',
      'verified',
      'assigned',
      'rescue_in_progress',
      'resolved',
      'closed',
      'cancelled'
    )),
  info_origin TEXT NOT NULL DEFAULT 'citizen_submitted'
    CHECK (info_origin IN ('citizen_submitted', 'admin_verified', 'official_government', 'ai_suggested')),
  assigned_team_id UUID REFERENCES public.rescue_teams(id) ON DELETE SET NULL,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.7 assignments (links emergency_requests to rescue_teams)
CREATE TABLE IF NOT EXISTS public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  emergency_request_id UUID NOT NULL REFERENCES public.emergency_requests(id) ON DELETE CASCADE,
  rescue_team_id UUID NOT NULL REFERENCES public.rescue_teams(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'assigned'
    CHECK (status IN ('assigned', 'en_route', 'on_site', 'completed', 'reassigned')),
  notes TEXT DEFAULT '',
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.8 volunteers (used by app volunteer onboarding & Admin approval workflow)
CREATE TABLE IF NOT EXISTS public.volunteers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  skills TEXT[] NOT NULL DEFAULT '{}',
  locality TEXT NOT NULL DEFAULT '',
  availability_status TEXT NOT NULL DEFAULT 'offline'
    CHECK (availability_status IN ('available', 'busy', 'offline')),
  approval_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.9 volunteer_tasks (used by app Volunteer dashboard & Admin dispatch)
CREATE TABLE IF NOT EXISTS public.volunteer_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  task_type TEXT NOT NULL DEFAULT 'field_support'
    CHECK (task_type IN (
      'field_support',
      'shelter_registration',
      'supply_distribution',
      'road_check',
      'community_outreach'
    )),
  locality TEXT NOT NULL,
  shelter_id UUID REFERENCES public.shelters(id) ON DELETE SET NULL,
  assigned_volunteer_id UUID REFERENCES public.volunteers(id) ON DELETE SET NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  priority TEXT NOT NULL DEFAULT 'medium'
    CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'assigned', 'in_progress', 'completed', 'cancelled')),
  due_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.10 alerts
CREATE TABLE IF NOT EXISTS public.alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium'
    CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  info_origin TEXT NOT NULL DEFAULT 'official_government'
    CHECK (info_origin IN ('official_government', 'admin_verified')),
  source_agency TEXT NOT NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  affected_localities TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.11 official_info (official rainfall, forecast, river level & advisories)
CREATE TABLE IF NOT EXISTS public.official_info (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL CHECK (
    category IN ('rainfall', 'forecast', 'river_level', 'general_advisory', 'advisory')
  ),
  title TEXT NOT NULL,
  metric_value TEXT DEFAULT '',
  station_or_area TEXT NOT NULL DEFAULT 'East Godavari',
  summary TEXT NOT NULL,
  source_agency TEXT NOT NULL,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  info_origin TEXT NOT NULL DEFAULT 'official_government'
    CHECK (info_origin = 'official_government'),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.12 notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info'
    CHECK (type IN ('info', 'incident_update', 'emergency_update', 'assignment', 'alert', 'approval')),
  related_entity_type TEXT,
  related_entity_id UUID,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.13 audit_log (unified immutable system audit log)
CREATE TABLE IF NOT EXISTS public.audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role TEXT,
  action TEXT NOT NULL,
  table_name TEXT NOT NULL,
  record_id UUID,
  old_values JSONB,
  new_values JSONB,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.14 incident_verification_history (used by app Admin verification history view)
CREATE TABLE IF NOT EXISTS public.incident_verification_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  previous_priority TEXT,
  new_priority TEXT,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.15 rescue_status_history (used by app Admin & Rescue status history view)
CREATE TABLE IF NOT EXISTS public.rescue_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  emergency_request_id UUID NOT NULL REFERENCES public.emergency_requests(id) ON DELETE CASCADE,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  notes TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.16 historical_flood_events
CREATE TABLE IF NOT EXISTS public.historical_flood_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name TEXT NOT NULL,
  event_year INTEGER NOT NULL CHECK (event_year BETWEEN 1800 AND 2100),
  started_on DATE,
  ended_on DATE,
  locality_id UUID REFERENCES public.localities(id) ON DELETE SET NULL,
  locality TEXT NOT NULL DEFAULT '',
  mandal TEXT NOT NULL DEFAULT '',
  district TEXT NOT NULL DEFAULT 'East Godavari',
  peak_water_level_m DOUBLE PRECISION,
  peak_discharge_cusecs NUMERIC(14, 2),
  affected_population INTEGER CHECK (affected_population IS NULL OR affected_population >= 0),
  severity TEXT NOT NULL DEFAULT 'high'
    CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  source_agency TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.17 river_gauge_readings
CREATE TABLE IF NOT EXISTS public.river_gauge_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_name TEXT NOT NULL,
  river_name TEXT NOT NULL DEFAULT 'Godavari',
  locality_id UUID REFERENCES public.localities(id) ON DELETE SET NULL,
  district TEXT NOT NULL DEFAULT 'East Godavari',
  water_level_m DOUBLE PRECISION NOT NULL,
  warning_level_m DOUBLE PRECISION,
  danger_level_m DOUBLE PRECISION,
  discharge_cusecs NUMERIC(14, 2),
  flood_alert_stage TEXT NOT NULL DEFAULT 'normal'
    CHECK (flood_alert_stage IN ('normal', 'warning', 'first_warning', 'second_warning', 'third_warning', 'danger')),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  source_agency TEXT NOT NULL DEFAULT '',
  info_origin TEXT NOT NULL DEFAULT 'official_government'
    CHECK (info_origin IN ('official_government', 'admin_verified')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3.18 rainfall_records
CREATE TABLE IF NOT EXISTS public.rainfall_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_name TEXT NOT NULL,
  locality_id UUID REFERENCES public.localities(id) ON DELETE SET NULL,
  locality TEXT NOT NULL DEFAULT '',
  mandal TEXT NOT NULL DEFAULT '',
  district TEXT NOT NULL DEFAULT 'East Godavari',
  rainfall_mm DOUBLE PRECISION NOT NULL CHECK (rainfall_mm >= 0),
  period_hours INTEGER NOT NULL DEFAULT 24 CHECK (period_hours > 0),
  recorded_for_date DATE NOT NULL DEFAULT CURRENT_DATE,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  source_agency TEXT NOT NULL DEFAULT '',
  info_origin TEXT NOT NULL DEFAULT 'official_government'
    CHECK (info_origin IN ('official_government', 'admin_verified')),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 4. SEED THE 17 EAST GODAVARI LOCALITIES (idempotent, is_demo = FALSE)
-- -----------------------------------------------------------------------------
INSERT INTO public.localities (name, mandal, district, latitude, longitude, is_demo)
VALUES
  ('Rajahmundry Urban',    'Rajamahendravaram Urban', 'East Godavari', 17.0005, 81.8040, FALSE),
  ('Rajahmundry Rural',    'Rajamahendravaram Rural', 'East Godavari', 17.0321, 81.8125, FALSE),
  ('Dowleswaram',          'Rajamahendravaram Rural', 'East Godavari', 16.9408, 81.7785, FALSE),
  ('Kadiam',               'Kadiam',                  'East Godavari', 16.9154, 81.8251, FALSE),
  ('Korukonda',            'Korukonda',               'East Godavari', 17.1724, 81.8305, FALSE),
  ('Anaparthi',            'Anaparthi',               'East Godavari', 16.9355, 81.9462, FALSE),
  ('Kovvur',               'Kovvur',                  'East Godavari', 17.0112, 81.7276, FALSE),
  ('Rajanagaram',          'Rajanagaram',             'East Godavari', 17.0793, 81.9032, FALSE),
  ('Gokavaram',            'Gokavaram',               'East Godavari', 17.2602, 81.8481, FALSE),
  ('Tallapudi',            'Tallapudi',               'East Godavari', 17.1169, 81.6524, FALSE),
  ('Peravali',             'Peravali',                'East Godavari', 16.7524, 81.7372, FALSE),
  ('Nidadavole',           'Nidadavole',              'East Godavari', 16.9041, 81.6716, FALSE),
  ('Chagallu',             'Chagallu',                'East Godavari', 16.9794, 81.6589, FALSE),
  ('Biccavolu',            'Biccavolu',               'East Godavari', 16.9598, 82.0548, FALSE),
  ('Rangampeta',           'Rangampeta',              'East Godavari', 17.0641, 82.0252, FALSE),
  ('Seethanagaram',        'Seethanagaram',           'East Godavari', 17.1489, 81.7164, FALSE),
  ('Kotipalli Ferry Road', 'Rajamahendravaram Urban', 'East Godavari', 16.9685, 81.7691, FALSE)
ON CONFLICT (name) DO UPDATE SET
  mandal = EXCLUDED.mandal,
  district = EXCLUDED.district,
  latitude = EXCLUDED.latitude,
  longitude = EXCLUDED.longitude;

-- -----------------------------------------------------------------------------
-- 5. INDEXES
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_created_at ON public.profiles(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_localities_mandal ON public.localities(mandal);
CREATE INDEX IF NOT EXISTS idx_localities_lat_lng ON public.localities(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_localities_is_demo ON public.localities(is_demo);

CREATE INDEX IF NOT EXISTS idx_shelters_status_lat_lng ON public.shelters(status, latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_shelters_locality ON public.shelters(locality);
CREATE INDEX IF NOT EXISTS idx_shelters_is_demo ON public.shelters(is_demo);

CREATE INDEX IF NOT EXISTS idx_incidents_status ON public.incidents(status);
CREATE INDEX IF NOT EXISTS idx_incidents_created_at ON public.incidents(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_lat_lng ON public.incidents(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_incidents_user_id ON public.incidents(user_id);
CREATE INDEX IF NOT EXISTS idx_incidents_locality ON public.incidents(locality);

CREATE INDEX IF NOT EXISTS idx_rescue_teams_status ON public.rescue_teams(status);
CREATE INDEX IF NOT EXISTS idx_rescue_teams_lead_user_id ON public.rescue_teams(lead_user_id);
CREATE INDEX IF NOT EXISTS idx_rescue_teams_is_demo ON public.rescue_teams(is_demo);

CREATE INDEX IF NOT EXISTS idx_emergency_requests_status ON public.emergency_requests(status);
CREATE INDEX IF NOT EXISTS idx_emergency_requests_created_at ON public.emergency_requests(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_emergency_requests_lat_lng ON public.emergency_requests(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_emergency_requests_user_id ON public.emergency_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_emergency_requests_assigned_team ON public.emergency_requests(assigned_team_id);

CREATE INDEX IF NOT EXISTS idx_assignments_request_id ON public.assignments(emergency_request_id);
CREATE INDEX IF NOT EXISTS idx_assignments_team_id ON public.assignments(rescue_team_id);
CREATE INDEX IF NOT EXISTS idx_assignments_status ON public.assignments(status);

CREATE INDEX IF NOT EXISTS idx_volunteers_user_id ON public.volunteers(user_id);
CREATE INDEX IF NOT EXISTS idx_volunteers_approval_status ON public.volunteers(approval_status);

CREATE INDEX IF NOT EXISTS idx_volunteer_tasks_status ON public.volunteer_tasks(status);
CREATE INDEX IF NOT EXISTS idx_volunteer_tasks_assigned_volunteer ON public.volunteer_tasks(assigned_volunteer_id);
CREATE INDEX IF NOT EXISTS idx_volunteer_tasks_created_at ON public.volunteer_tasks(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_alerts_active_published ON public.alerts(is_active, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_official_info_category ON public.official_info(category);
CREATE INDEX IF NOT EXISTS idx_official_info_active_published ON public.official_info(is_active, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_official_info_is_demo ON public.official_info(is_demo);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON public.notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read) WHERE is_read = FALSE;

CREATE INDEX IF NOT EXISTS idx_audit_log_table_record ON public.audit_log(table_name, record_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_actor ON public.audit_log(actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_log_created_at ON public.audit_log(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_incident_history_incident_id ON public.incident_verification_history(incident_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_rescue_history_request_id ON public.rescue_status_history(emergency_request_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_historical_flood_events_year ON public.historical_flood_events(event_year DESC);
CREATE INDEX IF NOT EXISTS idx_historical_flood_events_locality ON public.historical_flood_events(locality_id);
CREATE INDEX IF NOT EXISTS idx_historical_flood_events_is_demo ON public.historical_flood_events(is_demo);

CREATE INDEX IF NOT EXISTS idx_river_gauge_readings_station_time ON public.river_gauge_readings(station_name, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_river_gauge_readings_locality ON public.river_gauge_readings(locality_id);
CREATE INDEX IF NOT EXISTS idx_river_gauge_readings_is_demo ON public.river_gauge_readings(is_demo);

CREATE INDEX IF NOT EXISTS idx_rainfall_records_station_date ON public.rainfall_records(station_name, recorded_for_date DESC);
CREATE INDEX IF NOT EXISTS idx_rainfall_records_locality ON public.rainfall_records(locality_id);
CREATE INDEX IF NOT EXISTS idx_rainfall_records_is_demo ON public.rainfall_records(is_demo);

-- -----------------------------------------------------------------------------
-- 6. RBAC HELPER FUNCTIONS (SECURITY DEFINER to prevent recursive RLS checks)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_my_volunteer_status()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT volunteer_status FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_my_volunteer_approval_status()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT approval_status FROM public.volunteers WHERE user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_assigned_rescue_lead(p_request_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.assignments a
    JOIN public.rescue_teams rt ON rt.id = a.rescue_team_id
    WHERE a.emergency_request_id = p_request_id
      AND rt.lead_user_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1
    FROM public.emergency_requests er
    JOIN public.rescue_teams rt ON rt.id = er.assigned_team_id
    WHERE er.id = p_request_id
      AND rt.lead_user_id = auth.uid()
  );
$$;

-- -----------------------------------------------------------------------------
-- 7. TRIGGERS (updated_at, ID codes, signup profile, role guard, audit trails)
-- -----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_localities_updated_at ON public.localities;
CREATE TRIGGER trg_localities_updated_at BEFORE UPDATE ON public.localities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_shelters_updated_at ON public.shelters;
CREATE TRIGGER trg_shelters_updated_at BEFORE UPDATE ON public.shelters
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_incidents_updated_at ON public.incidents;
CREATE TRIGGER trg_incidents_updated_at BEFORE UPDATE ON public.incidents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_rescue_teams_updated_at ON public.rescue_teams;
CREATE TRIGGER trg_rescue_teams_updated_at BEFORE UPDATE ON public.rescue_teams
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_emergency_requests_updated_at ON public.emergency_requests;
CREATE TRIGGER trg_emergency_requests_updated_at BEFORE UPDATE ON public.emergency_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_assignments_updated_at ON public.assignments;
CREATE TRIGGER trg_assignments_updated_at BEFORE UPDATE ON public.assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_volunteers_updated_at ON public.volunteers;
CREATE TRIGGER trg_volunteers_updated_at BEFORE UPDATE ON public.volunteers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_volunteer_tasks_updated_at ON public.volunteer_tasks;
CREATE TRIGGER trg_volunteer_tasks_updated_at BEFORE UPDATE ON public.volunteer_tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_alerts_updated_at ON public.alerts;
CREATE TRIGGER trg_alerts_updated_at BEFORE UPDATE ON public.alerts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_official_info_updated_at ON public.official_info;
CREATE TRIGGER trg_official_info_updated_at BEFORE UPDATE ON public.official_info
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_historical_flood_events_updated_at ON public.historical_flood_events;
CREATE TRIGGER trg_historical_flood_events_updated_at BEFORE UPDATE ON public.historical_flood_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Code generator triggers
DROP TRIGGER IF EXISTS trg_generate_incident_code ON public.incidents;
CREATE TRIGGER trg_generate_incident_code BEFORE INSERT ON public.incidents
  FOR EACH ROW EXECUTE FUNCTION public.generate_incident_code();

DROP TRIGGER IF EXISTS trg_generate_emergency_code ON public.emergency_requests;
CREATE TRIGGER trg_generate_emergency_code BEFORE INSERT ON public.emergency_requests
  FOR EACH ROW EXECUTE FUNCTION public.generate_emergency_code();

-- Signup trigger: creates a profiles row (role strictly defaults to 'citizen';
-- volunteer applicants start as volunteer_status = 'pending' and get a pending
-- row in public.volunteers awaiting admin approval).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  wants_volunteer BOOLEAN;
  pref_lang TEXT;
  user_locality TEXT;
  user_district TEXT;
BEGIN
  wants_volunteer :=
    LOWER(COALESCE(NEW.raw_user_meta_data->>'requested_volunteer', '')) IN ('true', 't', '1', 'yes')
    OR LOWER(COALESCE(NEW.raw_user_meta_data->>'account_type', '')) = 'volunteer';

  pref_lang := CASE
    WHEN NEW.raw_user_meta_data->>'preferred_language' IN ('en', 'hi', 'te')
      THEN NEW.raw_user_meta_data->>'preferred_language'
    ELSE 'en'
  END;

  user_locality := COALESCE(NEW.raw_user_meta_data->>'locality', '');
  user_district := COALESCE(NULLIF(NEW.raw_user_meta_data->>'district', ''), 'East Godavari');

  INSERT INTO public.profiles (
    id,
    full_name,
    email,
    phone,
    preferred_language,
    district,
    locality,
    role,
    volunteer_status
  )
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    pref_lang,
    user_district,
    user_locality,
    'citizen',
    CASE WHEN wants_volunteer THEN 'pending' ELSE 'none' END
  )
  ON CONFLICT (id) DO NOTHING;

  IF wants_volunteer THEN
    INSERT INTO public.volunteers (user_id, locality, approval_status)
    VALUES (NEW.id, user_locality, 'pending')
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Role & volunteer_status escalation guard
CREATE OR REPLACE FUNCTION public.prevent_self_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Allow direct SQL Editor / service_role operations where auth.uid() is NULL
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF (NEW.role IS DISTINCT FROM OLD.role
      OR NEW.volunteer_status IS DISTINCT FROM OLD.volunteer_status)
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: Only an administrator may change user roles or volunteer approval status.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_self_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_self_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_self_role_escalation();

-- Unified audit log trigger helper
CREATE OR REPLACE FUNCTION public.write_audit_log()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_role TEXT;
  v_record_id UUID;
BEGIN
  IF auth.uid() IS NOT NULL THEN
    SELECT role INTO v_actor_role FROM public.profiles WHERE id = auth.uid();
  END IF;

  IF TG_OP = 'DELETE' THEN
    v_record_id := OLD.id;
    INSERT INTO public.audit_log (actor_id, actor_role, action, table_name, record_id, old_values)
    VALUES (auth.uid(), v_actor_role, TG_OP, TG_TABLE_NAME, v_record_id, TO_JSONB(OLD));
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    v_record_id := NEW.id;
    INSERT INTO public.audit_log (actor_id, actor_role, action, table_name, record_id, old_values, new_values)
    VALUES (auth.uid(), v_actor_role, TG_OP, TG_TABLE_NAME, v_record_id, TO_JSONB(OLD), TO_JSONB(NEW));
    RETURN NEW;
  ELSE
    v_record_id := NEW.id;
    INSERT INTO public.audit_log (actor_id, actor_role, action, table_name, record_id, new_values)
    VALUES (auth.uid(), v_actor_role, TG_OP, TG_TABLE_NAME, v_record_id, TO_JSONB(NEW));
    RETURN NEW;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_profiles ON public.profiles;
CREATE TRIGGER trg_audit_profiles
  AFTER UPDATE ON public.profiles
  FOR EACH ROW
  WHEN (OLD.role IS DISTINCT FROM NEW.role OR OLD.volunteer_status IS DISTINCT FROM NEW.volunteer_status)
  EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_incidents ON public.incidents;
CREATE TRIGGER trg_audit_incidents
  AFTER INSERT OR UPDATE OR DELETE ON public.incidents
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_emergency_requests ON public.emergency_requests;
CREATE TRIGGER trg_audit_emergency_requests
  AFTER INSERT OR UPDATE OR DELETE ON public.emergency_requests
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_assignments ON public.assignments;
CREATE TRIGGER trg_audit_assignments
  AFTER INSERT OR UPDATE OR DELETE ON public.assignments
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_alerts ON public.alerts;
CREATE TRIGGER trg_audit_alerts
  AFTER INSERT OR UPDATE OR DELETE ON public.alerts
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

DROP TRIGGER IF EXISTS trg_audit_official_info ON public.official_info;
CREATE TRIGGER trg_audit_official_info
  AFTER INSERT OR UPDATE OR DELETE ON public.official_info
  FOR EACH ROW EXECUTE FUNCTION public.write_audit_log();

-- Incident verification history trigger
CREATE OR REPLACE FUNCTION public.log_incident_verification_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.reviewed_priority IS DISTINCT FROM OLD.reviewed_priority THEN
    INSERT INTO public.incident_verification_history (
      incident_id,
      changed_by,
      previous_status,
      new_status,
      previous_priority,
      new_priority,
      notes
    ) VALUES (
      NEW.id,
      auth.uid(),
      OLD.status,
      NEW.status,
      OLD.reviewed_priority,
      NEW.reviewed_priority,
      CASE
        WHEN NEW.status = 'verified' THEN 'Status verified by reviewer'
        ELSE 'Incident verification metadata updated'
      END
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_incident_verification ON public.incidents;
CREATE TRIGGER trg_log_incident_verification
  AFTER UPDATE ON public.incidents
  FOR EACH ROW EXECUTE FUNCTION public.log_incident_verification_change();

-- Rescue status history trigger
CREATE OR REPLACE FUNCTION public.log_rescue_status_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.rescue_status_history (
      emergency_request_id,
      changed_by,
      previous_status,
      new_status,
      notes
    ) VALUES (
      NEW.id,
      auth.uid(),
      OLD.status,
      NEW.status,
      'Emergency request status transitioned'
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_rescue_status ON public.emergency_requests;
CREATE TRIGGER trg_log_rescue_status
  AFTER UPDATE ON public.emergency_requests
  FOR EACH ROW EXECUTE FUNCTION public.log_rescue_status_change();

-- -----------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS) ON EVERY TABLE
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.localities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shelters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rescue_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.volunteer_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.official_info ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_verification_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rescue_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historical_flood_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.river_gauge_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rainfall_records ENABLE ROW LEVEL SECURITY;

-- 8.1 profiles (users read & edit ONLY their own profile; admins manage all)
DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users update own profile without role change" ON public.profiles;
CREATE POLICY "Users update own profile without role change"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (
      auth.uid() = id
      AND role = public.get_my_role()
      AND volunteer_status = public.get_my_volunteer_status()
    )
  );

DROP POLICY IF EXISTS "Admins insert profiles" ON public.profiles;
CREATE POLICY "Admins insert profiles"
  ON public.profiles FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins delete profiles" ON public.profiles;
CREATE POLICY "Admins delete profiles"
  ON public.profiles FOR DELETE
  USING (public.is_admin());

-- 8.2 localities (public read; admin write)
DROP POLICY IF EXISTS "Public reads localities" ON public.localities;
CREATE POLICY "Public reads localities"
  ON public.localities FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Admins manage localities" ON public.localities;
CREATE POLICY "Admins manage localities"
  ON public.localities FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8.3 shelters (public read; admin write)
DROP POLICY IF EXISTS "Public reads shelters" ON public.shelters;
CREATE POLICY "Public reads shelters"
  ON public.shelters FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Admins manage shelters" ON public.shelters;
CREATE POLICY "Admins manage shelters"
  ON public.shelters FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8.4 incidents (users read & edit ONLY their own incidents; admins manage all)
DROP POLICY IF EXISTS "Users read own incidents" ON public.incidents;
CREATE POLICY "Users read own incidents"
  ON public.incidents FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Authenticated users create own incidents" ON public.incidents;
CREATE POLICY "Authenticated users create own incidents"
  ON public.incidents FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'pending_verification'
    AND info_origin = 'citizen_submitted'
  );

DROP POLICY IF EXISTS "Users update own pending incidents" ON public.incidents;
CREATE POLICY "Users update own pending incidents"
  ON public.incidents FOR UPDATE
  USING (auth.uid() = user_id AND status = 'pending_verification')
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'pending_verification'
    AND info_origin = 'citizen_submitted'
  );

DROP POLICY IF EXISTS "Users delete own pending incidents" ON public.incidents;
CREATE POLICY "Users delete own pending incidents"
  ON public.incidents FOR DELETE
  USING (auth.uid() = user_id AND status = 'pending_verification');

DROP POLICY IF EXISTS "Admins full write on incidents" ON public.incidents;
CREATE POLICY "Admins full write on incidents"
  ON public.incidents FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8.5 rescue_teams (admins & owning rescue lead only)
DROP POLICY IF EXISTS "Rescue leads read own team" ON public.rescue_teams;
CREATE POLICY "Rescue leads read own team"
  ON public.rescue_teams FOR SELECT
  USING (lead_user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Rescue leads update own team readiness" ON public.rescue_teams;
CREATE POLICY "Rescue leads update own team readiness"
  ON public.rescue_teams FOR UPDATE
  USING (lead_user_id = auth.uid())
  WITH CHECK (lead_user_id = auth.uid());

DROP POLICY IF EXISTS "Admins manage rescue teams" ON public.rescue_teams;
CREATE POLICY "Admins manage rescue teams"
  ON public.rescue_teams FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8.6 emergency_requests (STRICT PRIVACY: contact details & coordinates visible
-- ONLY to the requester, admins, and the assigned rescue unit lead)
DROP POLICY IF EXISTS "Requesters read own emergency requests" ON public.emergency_requests;
CREATE POLICY "Requesters read own emergency requests"
  ON public.emergency_requests FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Assigned rescue leads read emergency requests" ON public.emergency_requests;
CREATE POLICY "Assigned rescue leads read emergency requests"
  ON public.emergency_requests FOR SELECT
  USING (
    public.get_my_role() = 'rescue_team'
    AND public.is_assigned_rescue_lead(id)
  );

DROP POLICY IF EXISTS "Authenticated users create own emergency requests" ON public.emergency_requests;
CREATE POLICY "Authenticated users create own emergency requests"
  ON public.emergency_requests FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'pending'
    AND assigned_team_id IS NULL
  );

DROP POLICY IF EXISTS "Requesters update or cancel own pending emergency requests" ON public.emergency_requests;
CREATE POLICY "Requesters update or cancel own pending emergency requests"
  ON public.emergency_requests FOR UPDATE
  USING (auth.uid() = user_id AND status IN ('pending', 'verified'))
  WITH CHECK (
    auth.uid() = user_id
    AND status IN ('pending', 'cancelled')
    AND assigned_team_id IS NULL
  );

DROP POLICY IF EXISTS "Assigned rescue leads update active rescue status" ON public.emergency_requests;
CREATE POLICY "Assigned rescue leads update active rescue status"
  ON public.emergency_requests FOR UPDATE
  USING (
    public.get_my_role() = 'rescue_team'
    AND public.is_assigned_rescue_lead(id)
  )
  WITH CHECK (
    public.get_my_role() = 'rescue_team'
    AND public.is_assigned_rescue_lead(id)
    AND status IN ('assigned', 'rescue_in_progress', 'resolved')
  );

DROP POLICY IF EXISTS "Admins full access to emergency requests" ON public.emergency_requests;
CREATE POLICY "Admins full access to emergency requests"
  ON public.emergency_requests FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8.7 assignments (admins & assigned rescue unit lead only)
DROP POLICY IF EXISTS "Rescue leads read own assignments" ON public.assignments;
CREATE POLICY "Rescue leads read own assignments"
  ON public.assignments FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.rescue_teams rt
      WHERE rt.id = assignments.rescue_team_id
        AND rt.lead_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Rescue leads update own assignments" ON public.assignments;
CREATE POLICY "Rescue leads update own assignments"
  ON public.assignments FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.rescue_teams rt
      WHERE rt.id = assignments.rescue_team_id
        AND rt.lead_user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.rescue_teams rt
      WHERE rt.id = assignments.rescue_team_id
        AND rt.lead_user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Admins manage assignments" ON public.assignments;
CREATE POLICY "Admins manage assignments"
  ON public.assignments FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8.8 volunteers
DROP POLICY IF EXISTS "Volunteers read own record" ON public.volunteers;
CREATE POLICY "Volunteers read own record"
  ON public.volunteers FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Users apply as pending volunteer" ON public.volunteers;
CREATE POLICY "Users apply as pending volunteer"
  ON public.volunteers FOR INSERT
  WITH CHECK (auth.uid() = user_id AND approval_status = 'pending');

DROP POLICY IF EXISTS "Volunteers update own availability and skills" ON public.volunteers;
CREATE POLICY "Volunteers update own availability and skills"
  ON public.volunteers FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND approval_status = public.get_my_volunteer_approval_status()
  );

DROP POLICY IF EXISTS "Admins manage all volunteers" ON public.volunteers;
CREATE POLICY "Admins manage all volunteers"
  ON public.volunteers FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8.9 volunteer_tasks
DROP POLICY IF EXISTS "Approved volunteers read tasks" ON public.volunteer_tasks;
CREATE POLICY "Approved volunteers read tasks"
  ON public.volunteer_tasks FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.volunteers v
      WHERE v.user_id = auth.uid() AND v.approval_status = 'approved'
    )
  );

DROP POLICY IF EXISTS "Approved volunteers update assigned or open tasks" ON public.volunteer_tasks;
CREATE POLICY "Approved volunteers update assigned or open tasks"
  ON public.volunteer_tasks FOR UPDATE
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.volunteers v
      WHERE v.user_id = auth.uid()
        AND v.approval_status = 'approved'
        AND (
          volunteer_tasks.assigned_volunteer_id = v.id
          OR volunteer_tasks.status = 'open'
        )
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.volunteers v
      WHERE v.user_id = auth.uid()
        AND v.approval_status = 'approved'
        AND (
          volunteer_tasks.assigned_volunteer_id = v.id
          OR volunteer_tasks.assigned_volunteer_id IS NULL
        )
    )
  );

DROP POLICY IF EXISTS "Admins manage volunteer tasks" ON public.volunteer_tasks;
CREATE POLICY "Admins manage volunteer tasks"
  ON public.volunteer_tasks FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8.10 alerts (active alerts publicly readable; admin write)
DROP POLICY IF EXISTS "Public reads active alerts" ON public.alerts;
CREATE POLICY "Public reads active alerts"
  ON public.alerts FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage alerts" ON public.alerts;
CREATE POLICY "Admins manage alerts"
  ON public.alerts FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8.11 official_info (active official records publicly readable; admin write)
DROP POLICY IF EXISTS "Public reads active official info" ON public.official_info;
CREATE POLICY "Public reads active official info"
  ON public.official_info FOR SELECT
  USING (is_active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins manage official info" ON public.official_info;
CREATE POLICY "Admins manage official info"
  ON public.official_info FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8.12 notifications
DROP POLICY IF EXISTS "Users read own notifications" ON public.notifications;
CREATE POLICY "Users read own notifications"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Users mark own notifications read" ON public.notifications;
CREATE POLICY "Users mark own notifications read"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users insert own notifications" ON public.notifications;
CREATE POLICY "Users insert own notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins insert notifications" ON public.notifications;
CREATE POLICY "Admins insert notifications"
  ON public.notifications FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Assigned rescue leads notify requester" ON public.notifications;
CREATE POLICY "Assigned rescue leads notify requester"
  ON public.notifications FOR INSERT
  WITH CHECK (
    public.get_my_role() = 'rescue_team'
    AND related_entity_type = 'emergency_request'
    AND public.is_assigned_rescue_lead(related_entity_id)
    AND EXISTS (
      SELECT 1 FROM public.emergency_requests er
      WHERE er.id = notifications.related_entity_id
        AND er.user_id = notifications.user_id
    )
  );

DROP POLICY IF EXISTS "Users delete own notifications" ON public.notifications;
CREATE POLICY "Users delete own notifications"
  ON public.notifications FOR DELETE
  USING (auth.uid() = user_id OR public.is_admin());

-- 8.13 audit_log (admins read-only; triggers insert via SECURITY DEFINER)
DROP POLICY IF EXISTS "Admins read audit log" ON public.audit_log;
CREATE POLICY "Admins read audit log"
  ON public.audit_log FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins insert audit log" ON public.audit_log;
CREATE POLICY "Admins insert audit log"
  ON public.audit_log FOR INSERT
  WITH CHECK (public.is_admin());

-- 8.14 incident_verification_history
DROP POLICY IF EXISTS "Admins read incident verification history" ON public.incident_verification_history;
CREATE POLICY "Admins read incident verification history"
  ON public.incident_verification_history FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins insert incident verification history" ON public.incident_verification_history;
CREATE POLICY "Admins insert incident verification history"
  ON public.incident_verification_history FOR INSERT
  WITH CHECK (public.is_admin());

-- 8.15 rescue_status_history
DROP POLICY IF EXISTS "Admins and assigned rescue leads read rescue history" ON public.rescue_status_history;
CREATE POLICY "Admins and assigned rescue leads read rescue history"
  ON public.rescue_status_history FOR SELECT
  USING (
    public.is_admin()
    OR public.is_assigned_rescue_lead(emergency_request_id)
  );

-- 8.16 historical_flood_events (public read; admin write)
DROP POLICY IF EXISTS "Public reads historical flood events" ON public.historical_flood_events;
CREATE POLICY "Public reads historical flood events"
  ON public.historical_flood_events FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Admins manage historical flood events" ON public.historical_flood_events;
CREATE POLICY "Admins manage historical flood events"
  ON public.historical_flood_events FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8.17 river_gauge_readings (public read; admin write)
DROP POLICY IF EXISTS "Public reads river gauge readings" ON public.river_gauge_readings;
CREATE POLICY "Public reads river gauge readings"
  ON public.river_gauge_readings FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Admins manage river gauge readings" ON public.river_gauge_readings;
CREATE POLICY "Admins manage river gauge readings"
  ON public.river_gauge_readings FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 8.18 rainfall_records (public read; admin write)
DROP POLICY IF EXISTS "Public reads rainfall records" ON public.rainfall_records;
CREATE POLICY "Public reads rainfall records"
  ON public.rainfall_records FOR SELECT
  USING (TRUE);

DROP POLICY IF EXISTS "Admins manage rainfall records" ON public.rainfall_records;
CREATE POLICY "Admins manage rainfall records"
  ON public.rainfall_records FOR ALL
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- -----------------------------------------------------------------------------
-- 9. DATA API GRANTS (rely on RLS for row-level access control)
-- -----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION
  public.get_my_role(),
  public.get_my_volunteer_status(),
  public.get_my_volunteer_approval_status(),
  public.is_admin(),
  public.is_assigned_rescue_lead(UUID)
TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL PRIVILEGES ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- 10. STORAGE BUCKET ("incident-photos", <= 5 MB, JPEG/PNG/WebP)
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'incident-photos',
  'incident-photos',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "Public view incident photos" ON storage.objects;
CREATE POLICY "Public view incident photos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'incident-photos');

DROP POLICY IF EXISTS "Authenticated users upload own incident photos" ON storage.objects;
CREATE POLICY "Authenticated users upload own incident photos"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'incident-photos'
    AND auth.role() = 'authenticated'
    AND (storage.foldername(name))[1] = auth.uid()::TEXT
  );

DROP POLICY IF EXISTS "Users or admins delete own incident photos" ON storage.objects;
CREATE POLICY "Users or admins delete own incident photos"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'incident-photos'
    AND (
      (storage.foldername(name))[1] = auth.uid()::TEXT
      OR public.is_admin()
    )
  );

-- -----------------------------------------------------------------------------
-- 11. SUPABASE REALTIME PUBLICATION
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'incidents',
    'emergency_requests',
    'assignments',
    'alerts',
    'official_info',
    'notifications'
  ] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = tbl
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    END IF;
  END LOOP;
END $$;
