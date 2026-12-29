-- Whether a sign-in provider ever proved the address. Social sign-in only joins an existing account that has this:
-- registration never checks an address, so anyone can hold an account under someone else's. Additive.
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;

-- Accounts made by Google or GitHub sign-in were created from an address the provider had verified.
UPDATE users u SET email_verified_at = u.created_at
 WHERE u.password_hash IS NULL AND u.email_verified_at IS NULL
   AND EXISTS (SELECT 1 FROM auth_providers p WHERE p.user_id = u.id AND p.provider IN ('google', 'github'));
