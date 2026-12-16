CREATE TABLE IF NOT EXISTS union_residences (
  level integer PRIMARY KEY CHECK (level BETWEEN 1 AND 24),
  price integer NOT NULL CHECK (price > 0),
  available boolean NOT NULL DEFAULT true
);
ALTER TABLE union_residences ADD COLUMN IF NOT EXISTS layout text
  CHECK (layout IN ('studio','marina','duo','trio','pent'));
INSERT INTO union_residences AS existing (level,layout,price,available)
SELECT n, CASE WHEN n<=5 THEN 'studio' WHEN n<=14 THEN 'marina'
               WHEN n<=18 THEN 'duo' WHEN n<=22 THEN 'trio' ELSE 'pent' END,
          CASE WHEN n<=5 THEN 1100000+(n-1)*25000
               WHEN n<=14 THEN 1850000+(n-1)*25000
               WHEN n<=18 THEN 3200000+(n-15)*75000
               WHEN n<=22 THEN 5100000+(n-19)*100000
               ELSE 14500000+(n-23)*1500000 END,
          n NOT IN (4,9,16,22)
FROM generate_series(1,24) n
ON CONFLICT (level) DO UPDATE SET layout=excluded.layout,
  price=CASE WHEN existing.price=1850000+(existing.level-1)*25000
             THEN excluded.price ELSE existing.price END
WHERE existing.layout IS NULL;
ALTER TABLE union_residences ALTER COLUMN layout SET NOT NULL;
CREATE TABLE IF NOT EXISTS union_enquiries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  level integer NOT NULL REFERENCES union_residences(level),
  name varchar(90) NOT NULL,
  email varchar(254) NOT NULL,
  interest varchar(20) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS union_saved (
  account_id text NOT NULL,
  level integer NOT NULL REFERENCES union_residences(level),
  saved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(account_id, level)
);
ALTER TABLE union_enquiries ADD COLUMN IF NOT EXISTS account_id text,
  ADD COLUMN IF NOT EXISTS visit_at timestamptz,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'Requested'
    CHECK (status IN ('Requested','Confirmed','Completed','Cancelled'));
CREATE INDEX IF NOT EXISTS union_account_history ON union_enquiries(account_id,created_at DESC);
ALTER TABLE union_enquiries
  ADD COLUMN IF NOT EXISTS buyer_budget integer CHECK(buyer_budget BETWEEN 1 AND 100000000),
  ADD COLUMN IF NOT EXISTS buyer_beds smallint CHECK(buyer_beds BETWEEN 0 AND 4),
  ADD COLUMN IF NOT EXISTS buyer_timing text CHECK(buyer_timing IN ('Exploring','Within 90 days','Within a year')),
  ADD COLUMN IF NOT EXISTS crm_stage text NOT NULL DEFAULT 'New' CHECK(crm_stage IN ('New','Contacted','Qualified','On hold','Closed')),
  ADD COLUMN IF NOT EXISTS crm_note varchar(1000) NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS follow_up date,
  ADD COLUMN IF NOT EXISTS crm_version integer NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS union_visit_slots ON union_enquiries(visit_at)
  WHERE visit_at IS NOT NULL AND status IN ('Requested','Confirmed');
CREATE TABLE IF NOT EXISTS union_staff_invites (
  email text PRIMARY KEY CHECK (email=lower(email)),
  role text NOT NULL CHECK (role IN ('admin','agent','viewer'))
);
CREATE TABLE IF NOT EXISTS union_staff (
  account_id text PRIMARY KEY,
  role text NOT NULL CHECK (role IN ('admin','agent','viewer'))
);
CREATE TABLE IF NOT EXISTS union_media (
  path text PRIMARY KEY,
  version uuid NOT NULL DEFAULT gen_random_uuid(),
  content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 2200000)
);
CREATE TABLE IF NOT EXISTS union_activity (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor text NOT NULL,
  action text NOT NULL,
  target text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
