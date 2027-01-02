BEGIN;
CREATE TABLE affiliate_program_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  active boolean NOT NULL DEFAULT false,
  commission_hundredths integer NOT NULL DEFAULT 0 CHECK (commission_hundredths >= 0),
  minimum_withdrawal_hundredths integer NOT NULL DEFAULT 0 CHECK (minimum_withdrawal_hundredths >= 0),
  payout_methods text[] NOT NULL DEFAULT ARRAY['telebirr','cbe'],
  updated_by uuid REFERENCES users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO affiliate_program_settings(id) VALUES(true) ON CONFLICT DO NOTHING;

CREATE TABLE affiliate_accounts (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  referral_code text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE affiliate_referrals (
  referred_user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  affiliate_user_id uuid NOT NULL REFERENCES affiliate_accounts(user_id),
  referral_code text NOT NULL,
  registered_at timestamptz NOT NULL DEFAULT now(),
  verified_at timestamptz,
  commission_hundredths integer CHECK(commission_hundredths >= 0),
  commission_rate_hundredths integer CHECK(commission_rate_hundredths >= 0),
  CHECK(referred_user_id <> affiliate_user_id)
);
CREATE INDEX affiliate_referrals_affiliate_date ON affiliate_referrals(affiliate_user_id,registered_at DESC);

CREATE TABLE affiliate_payout_profiles (
  affiliate_user_id uuid PRIMARY KEY REFERENCES affiliate_accounts(user_id) ON DELETE CASCADE,
  payout_method text NOT NULL,
  account_holder_name text NOT NULL,
  account_number text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE affiliate_withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_user_id uuid NOT NULL REFERENCES affiliate_accounts(user_id),
  amount_hundredths integer NOT NULL CHECK(amount_hundredths > 0),
  payout_method text NOT NULL,
  account_holder_name text NOT NULL,
  account_number text NOT NULL,
  status text NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','processing','paid','rejected')),
  payment_reference text,
  admin_note text,
  processed_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);
CREATE INDEX affiliate_withdrawals_status_date ON affiliate_withdrawals(status,created_at DESC);

CREATE TABLE affiliate_wallet_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  affiliate_user_id uuid NOT NULL REFERENCES affiliate_accounts(user_id),
  entry_type text NOT NULL CHECK(entry_type IN ('commission','withdrawal_reserve','withdrawal_release')),
  amount_hundredths integer NOT NULL CHECK(amount_hundredths <> 0),
  referral_user_id uuid REFERENCES affiliate_referrals(referred_user_id),
  withdrawal_id uuid REFERENCES affiliate_withdrawals(id),
  commission_rate_hundredths integer CHECK(commission_rate_hundredths >= 0),
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK((entry_type='commission' AND referral_user_id IS NOT NULL AND withdrawal_id IS NULL AND amount_hundredths>0)
     OR (entry_type='withdrawal_reserve' AND referral_user_id IS NULL AND withdrawal_id IS NOT NULL AND amount_hundredths<0)
     OR (entry_type='withdrawal_release' AND referral_user_id IS NULL AND withdrawal_id IS NOT NULL AND amount_hundredths>0))
);
CREATE UNIQUE INDEX affiliate_commission_once ON affiliate_wallet_ledger(referral_user_id) WHERE entry_type='commission';
CREATE UNIQUE INDEX affiliate_withdrawal_reserve_once ON affiliate_wallet_ledger(withdrawal_id) WHERE entry_type='withdrawal_reserve';
CREATE UNIQUE INDEX affiliate_withdrawal_release_once ON affiliate_wallet_ledger(withdrawal_id) WHERE entry_type='withdrawal_release';
CREATE INDEX affiliate_ledger_user_date ON affiliate_wallet_ledger(affiliate_user_id,created_at DESC);

INSERT INTO admin_permissions(permission_key)
VALUES('affiliate.manage')
ON CONFLICT(permission_key) DO NOTHING;
INSERT INTO admin_role_permissions(role_id,permission_id)
SELECT r.id,p.id FROM admin_roles r CROSS JOIN admin_permissions p
WHERE r.name='Founder' AND p.permission_key='affiliate.manage'
ON CONFLICT DO NOTHING;
COMMIT;

