-- Self-healing fix for status enum conversions (bas_returns, payto_agreements, payto_payments)
-- Handles all possible database states:
--   a) Enum already exists, column already converted (no-op)
--   b) Enum exists but column still text (drop default, convert, set default)
--   c) Enum does not exist (create it, then convert)
-- Labels match Prisma schema exactly.

-- ============================================================================
-- Helper: convert a single status column to an enum type
-- ============================================================================
CREATE OR REPLACE FUNCTION _fix_status_enum(
  p_schema   text,
  p_table    text,
  p_col      text,
  p_enum     text,
  p_labels   text[],
  p_default  text
) RETURNS void AS $$
DECLARE
  v_col_type   text;
  v_enum_exists boolean;
  v_first_label text;
BEGIN
  -- Skip if table/column does not exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = p_schema AND table_name = p_table AND column_name = p_col
  ) THEN
    RAISE NOTICE 'Skipping: %.%.% does not exist', p_schema, p_table, p_col;
    RETURN;
  END IF;

  -- Check if enum type exists
  SELECT EXISTS (
    SELECT 1 FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE n.nspname = p_schema AND t.typname = p_enum
  ) INTO v_enum_exists;

  -- Create enum if missing
  IF NOT v_enum_exists THEN
    RAISE NOTICE 'Creating enum %.%', p_schema, p_enum;
    EXECUTE format(
      'CREATE TYPE %I.%I AS ENUM (%s)',
      p_schema, p_enum,
      (SELECT string_agg(quote_literal(l), ', ') FROM unnest(p_labels) AS l)
    );
  END IF;

  -- Get first label as fallback
  v_first_label := p_labels[1];

  -- Check current column type
  SELECT udt_name INTO v_col_type
  FROM information_schema.columns
  WHERE table_schema = p_schema AND table_name = p_table AND column_name = p_col;

  -- If column is already the enum type, just ensure default is valid and return
  IF lower(v_col_type) = lower(p_enum) THEN
    EXECUTE format(
      'ALTER TABLE %I.%I ALTER COLUMN %I SET DEFAULT %L::%I.%I',
      p_schema, p_table, p_col, p_default, p_schema, p_enum
    );
    RAISE NOTICE '%.%.% already is %.% -- default ensured', p_schema, p_table, p_col, p_schema, p_enum;
    RETURN;
  END IF;

  -- Drop existing default (prevents cast error 42804)
  EXECUTE format(
    'ALTER TABLE %I.%I ALTER COLUMN %I DROP DEFAULT',
    p_schema, p_table, p_col
  );

  -- Convert column: case-insensitive match to enum labels, fallback to first label
  EXECUTE format($SQL$
    ALTER TABLE %I.%I
    ALTER COLUMN %I TYPE %I.%I
    USING (
      COALESCE(
        (SELECT e.enumlabel
         FROM pg_type t
         JOIN pg_namespace n ON n.oid = t.typnamespace
         JOIN pg_enum e ON e.enumtypid = t.oid
         WHERE n.nspname = %L
           AND t.typname = %L
           AND lower(e.enumlabel) = lower(%I::text)
         LIMIT 1),
        %L
      )
    )::%I.%I
  $SQL$,
    p_schema, p_table,
    p_col, p_schema, p_enum,
    p_schema, p_enum,
    p_col,
    v_first_label,
    p_schema, p_enum
  );

  -- Set valid enum default
  EXECUTE format(
    'ALTER TABLE %I.%I ALTER COLUMN %I SET DEFAULT %L::%I.%I',
    p_schema, p_table, p_col, p_default, p_schema, p_enum
  );

  RAISE NOTICE 'Converted %.%.% to %.% with default %', p_schema, p_table, p_col, p_schema, p_enum, p_default;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- Apply to all three status columns (labels match Prisma schema exactly)
-- ============================================================================

-- BasReturn.status -> BasReturnStatus {DRAFT, LODGED, PAID, REJECTED}
SELECT _fix_status_enum(
  'public', 'bas_returns', 'status', 'BasReturnStatus',
  ARRAY['DRAFT', 'LODGED', 'PAID', 'REJECTED'], 'DRAFT'
);

-- PayToAgreement.status -> PayToAgreementStatus {PENDING, ACTIVE, SUSPENDED, REVOKED}
SELECT _fix_status_enum(
  'public', 'payto_agreements', 'status', 'PayToAgreementStatus',
  ARRAY['PENDING', 'ACTIVE', 'SUSPENDED', 'REVOKED'], 'PENDING'
);

-- PayToPayment.status -> PayToPaymentStatus {PENDING, SUBMITTED, SETTLED, FAILED, REVERSED}
SELECT _fix_status_enum(
  'public', 'payto_payments', 'status', 'PayToPaymentStatus',
  ARRAY['PENDING', 'SUBMITTED', 'SETTLED', 'FAILED', 'REVERSED'], 'PENDING'
);

-- Clean up helper function
DROP FUNCTION IF EXISTS _fix_status_enum(text, text, text, text, text[], text);
