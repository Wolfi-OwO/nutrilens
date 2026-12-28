-- Time step of the last accepted TOTP code, so one code cannot be used twice. Additive.
ALTER TABLE user_totp ADD COLUMN IF NOT EXISTS last_used_step bigint;
