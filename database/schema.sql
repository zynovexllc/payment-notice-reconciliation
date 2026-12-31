-- The money record. One row per payment notice, enforced by the database itself.
CREATE TABLE IF NOT EXISTS payment_ledger (
  notice_id      text PRIMARY KEY,
  -- Stops a second row when the platform reports the same payment or refund under a new notice ID.
  money_key      text NOT NULL UNIQUE,
  type           text NOT NULL CHECK (type IN ('paid', 'failed', 'refunded')),
  payment_id     text,
  customer_name  text,
  customer_email text,
  amount         numeric(14, 2),
  currency       text,
  reason         text,
  money_in       numeric(14, 2) GENERATED ALWAYS AS (CASE WHEN type = 'paid' THEN amount ELSE 0 END) STORED,
  refunded       numeric(14, 2) GENERATED ALWAYS AS (CASE WHEN type = 'refunded' THEN amount ELSE 0 END) STORED,
  state          text NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'done', 'needs_person')),
  problem        text,
  draft_id       text,
  attempts       integer NOT NULL DEFAULT 0,
  last_error     text,
  -- While a notice is being worked on this is a few minutes ahead, so nobody else takes it.
  -- After a crash the time simply passes and the notice is picked up again.
  next_try_at    timestamptz NOT NULL DEFAULT now(),
  received_at    timestamptz NOT NULL DEFAULT now(),
  finished_at    timestamptz
);

CREATE INDEX IF NOT EXISTS payment_ledger_open ON payment_ledger (next_try_at) WHERE state = 'open';

-- Every delivery, repeats included. Nothing here counts as money.
CREATE TABLE IF NOT EXISTS notice_log (
  id          bigserial PRIMARY KEY,
  notice_id   text,
  result      text NOT NULL,
  body        jsonb NOT NULL,
  arrived_at  timestamptz NOT NULL DEFAULT now()
);
