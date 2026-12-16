-- Install once on the branch that will send mail. Existing rows are not backfilled.
BEGIN;
CREATE TABLE IF NOT EXISTS union_mail (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  enquiry_id bigint NOT NULL REFERENCES union_enquiries(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK(kind IN ('staff','confirmation','reminder','cancellation')),
  state text NOT NULL,
  slot timestamptz,
  due_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  sent_at timestamptz,
  obsolete boolean NOT NULL DEFAULT false
);
ALTER TABLE union_mail
  ADD COLUMN IF NOT EXISTS provider_id text,
  ADD COLUMN IF NOT EXISTS failure text,
  ADD COLUMN IF NOT EXISTS delivery_key uuid NOT NULL DEFAULT gen_random_uuid();
CREATE INDEX IF NOT EXISTS union_mail_due ON union_mail(due_at) WHERE sent_at IS NULL AND NOT obsolete;
CREATE INDEX IF NOT EXISTS union_mail_request ON union_mail(enquiry_id);

CREATE OR REPLACE FUNCTION union_queue_mail() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='UPDATE' THEN
    IF NEW.status=OLD.status AND NEW.visit_at IS NOT DISTINCT FROM OLD.visit_at THEN RETURN NEW; END IF;
    UPDATE union_mail SET obsolete=true WHERE enquiry_id=NEW.id AND sent_at IS NULL;
  END IF;
  IF NEW.status='Requested' OR (NEW.status='Cancelled' AND NEW.visit_at IS NOT NULL) THEN
    INSERT INTO union_mail(enquiry_id,kind,state,slot,expires_at)
      VALUES(NEW.id,'staff',NEW.status,NEW.visit_at,now()+interval '12 hours');
  END IF;
  IF NEW.visit_at>now() AND NEW.status IN ('Confirmed','Cancelled') THEN
    INSERT INTO union_mail(enquiry_id,kind,state,slot,expires_at)
      VALUES(NEW.id,CASE WHEN NEW.status='Cancelled' THEN 'cancellation' ELSE 'confirmation' END,
        NEW.status,NEW.visit_at,least(NEW.visit_at,now()+interval '12 hours'));
    IF NEW.status='Confirmed' AND NEW.visit_at>now()+interval '24 hours' THEN
      INSERT INTO union_mail(enquiry_id,kind,state,slot,due_at,expires_at)
        VALUES(NEW.id,'reminder',NEW.status,NEW.visit_at,NEW.visit_at-interval '24 hours',NEW.visit_at-interval '2 hours');
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER union_mail_changes AFTER INSERT OR UPDATE OF status,visit_at ON union_enquiries
FOR EACH ROW EXECUTE FUNCTION union_queue_mail();
COMMIT;
