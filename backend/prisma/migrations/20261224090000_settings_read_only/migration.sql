-- Bookings keep the rules they were made with, so a saved row stays as it is, even if our own code
-- has a mistake. A change by the owner adds a new row.
CREATE FUNCTION refuse_settings_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Saved settings cannot be changed. Add a new row instead';
END;
$$;

CREATE TRIGGER "Settings_read_only"
BEFORE UPDATE OR DELETE OR TRUNCATE ON "Settings"
FOR EACH STATEMENT EXECUTE FUNCTION refuse_settings_change();
