BEGIN;

INSERT INTO platform_settings(setting_key, setting_value)
VALUES ('maintenance_mode', 'false'::jsonb)
ON CONFLICT(setting_key) DO UPDATE
SET setting_value = EXCLUDED.setting_value,
    updated_at = now();

COMMIT;
