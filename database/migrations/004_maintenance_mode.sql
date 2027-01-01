INSERT INTO platform_settings(setting_key,setting_value)
VALUES ('maintenance_mode','false'::jsonb)
ON CONFLICT(setting_key) DO NOTHING;
