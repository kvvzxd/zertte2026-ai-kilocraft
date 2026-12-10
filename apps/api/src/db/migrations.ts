// Ordered, append-only SQL migrations. Never edit an applied migration — add a new one.
// Better Auth creates its own tables (user, session, account, verification) before these run.

export const migrations: { name: string; sql: string; noForeignKeys?: boolean }[] = [
  {
    name: '001_init',
    sql: /* sql */ `
      -- Profile: everything about the learner that is not auth.
      CREATE TABLE profile (
        user_id          TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
        lang             TEXT NOT NULL DEFAULT 'ru' CHECK (lang IN ('ru','kk')),
        age_group        TEXT CHECK (age_group IN ('senior','adult','young')),
        timezone         TEXT NOT NULL DEFAULT 'Asia/Almaty',
        quiet_start      INTEGER NOT NULL DEFAULT 22,   -- local hour, P8
        quiet_end        INTEGER NOT NULL DEFAULT 9,
        attacks_enabled  INTEGER NOT NULL DEFAULT 0,    -- E4: off until explicit consent
        attacks_consent_at TEXT,
        attacks_paused_until TEXT,
        max_attacks_per_day INTEGER NOT NULL DEFAULT 3,
        onboarded_at     TEXT,
        large_text       INTEGER NOT NULL DEFAULT 0,
        created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      );

      -- Devices that can receive notifications (N6: web push + FCM).
      CREATE TABLE device (
        id           TEXT PRIMARY KEY,
        user_id      TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
        kind         TEXT NOT NULL CHECK (kind IN ('webpush','fcm')),
        endpoint     TEXT NOT NULL UNIQUE,              -- push endpoint URL or FCM token
        keys_json    TEXT,                              -- webpush p256dh/auth
        label        TEXT,
        created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        last_ok_at   TEXT,
        fail_count   INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX device_user ON device(user_id);

      -- Streak (огонёк). Day boundaries are computed in the user's timezone.
      CREATE TABLE streak (
        user_id     TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
        current     INTEGER NOT NULL DEFAULT 0,
        longest     INTEGER NOT NULL DEFAULT 0,
        last_day    TEXT,                               -- YYYY-MM-DD local
        freezes     INTEGER NOT NULL DEFAULT 1
      );

      -- Append-only XP ledger; totals are SUM()s.
      CREATE TABLE xp_event (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id     TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
        kind        TEXT NOT NULL,                      -- lesson|quiz|resisted|fell|check|daily
        amount      INTEGER NOT NULL,
        ref         TEXT,
        created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      );
      CREATE INDEX xp_user ON xp_event(user_id, created_at);

      -- Scheme catalog, synced from content/schemes/*.yaml (C1: humans own the schemes).
      CREATE TABLE scheme (
        id          TEXT PRIMARY KEY,
        version     INTEGER NOT NULL,
        category    TEXT NOT NULL,
        data_json   TEXT NOT NULL,
        content_hash TEXT NOT NULL,
        synced_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      );

      -- Attack variants: human-written or LLM-generated; immutable once approved (C14).
      CREATE TABLE attack_variant (
        id           TEXT PRIMARY KEY,
        scheme_id    TEXT NOT NULL REFERENCES scheme(id),
        lang         TEXT NOT NULL CHECK (lang IN ('ru','kk')),
        title        TEXT NOT NULL,
        body         TEXT NOT NULL,
        red_flags_json TEXT NOT NULL DEFAULT '[]',
        source       TEXT NOT NULL CHECK (source IN ('human','llm')),
        model        TEXT,
        status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','rejected','retired')),
        reject_reason TEXT,
        reviewed_by  TEXT,
        reviewed_at  TEXT,
        created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      );
      CREATE INDEX variant_scheme ON attack_variant(scheme_id, status);

      -- One row per attack sent to a user (P6: clicked ≠ resisted).
      CREATE TABLE attack_event (
        id           TEXT PRIMARY KEY,
        user_id      TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
        variant_id   TEXT NOT NULL REFERENCES attack_variant(id),
        origin       TEXT NOT NULL DEFAULT 'scheduler' CHECK (origin IN ('scheduler','demo','family')),
        assigned_by  TEXT REFERENCES user(id) ON DELETE SET NULL,
        sent_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        opened_at    TEXT,
        outcome      TEXT NOT NULL DEFAULT 'pending' CHECK (outcome IN ('pending','fell','resisted','expired')),
        outcome_at   TEXT
      );
      CREATE INDEX attack_user ON attack_event(user_id, sent_at);

      -- Per-tactic memory state for the Half-Life Regression planner.
      CREATE TABLE skill (
        user_id     TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
        tactic      TEXT NOT NULL,
        half_life_h REAL NOT NULL DEFAULT 24,
        n_right     INTEGER NOT NULL DEFAULT 0,
        n_wrong     INTEGER NOT NULL DEFAULT 0,
        last_seen_at TEXT,
        PRIMARY KEY (user_id, tactic)
      );

      -- Family mode (module 6).
      CREATE TABLE family_link (
        id           TEXT PRIMARY KEY,
        guardian_id  TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
        member_id    TEXT REFERENCES user(id) ON DELETE CASCADE,
        invite_code  TEXT NOT NULL UNIQUE,
        status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','revoked')),
        created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        accepted_at  TEXT
      );

      -- Security-relevant actions, without message contents (X4).
      CREATE TABLE audit_log (
        id          INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id     TEXT,
        action      TEXT NOT NULL,
        meta_json   TEXT,
        created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      );
    `,
  },
  {
    name: '002_generation',
    sql: /* sql */ `
      -- P0: 'bait' = safe teaser for web push; 'full' = scam-like text for the APK (FCM) and in-app scenes.
      ALTER TABLE attack_variant ADD COLUMN kind TEXT NOT NULL DEFAULT 'bait' CHECK (kind IN ('bait','full'));
      ALTER TABLE attack_variant ADD COLUMN checks_json TEXT;

      -- C13: embeddings for near-duplicate rejection (model + dim stored, C20).
      CREATE TABLE variant_embedding (
        variant_id TEXT PRIMARY KEY REFERENCES attack_variant(id) ON DELETE CASCADE,
        model      TEXT NOT NULL,
        dim        INTEGER NOT NULL,
        vec        BLOB NOT NULL
      );

      -- Durable job queue for the worker.
      CREATE TABLE job (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        kind       TEXT NOT NULL,
        payload_json TEXT NOT NULL DEFAULT '{}',
        status     TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','done','failed')),
        attempts   INTEGER NOT NULL DEFAULT 0,
        result_json TEXT,
        error      TEXT,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        started_at TEXT,
        finished_at TEXT
      );
      CREATE INDEX job_status ON job(status, id);

      -- Small runtime switches (e.g. L5: pause batch generation during the demo).
      CREATE TABLE kv (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `,
  },
  {
    name: '003_attack_loop',
    sql: /* sql */ `
      ALTER TABLE attack_event ADD COLUMN scheme_id TEXT;
      ALTER TABLE attack_event ADD COLUMN outcome_reason TEXT;
      ALTER TABLE attack_event ADD COLUMN pushed INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE attack_event ADD COLUMN turns INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE attack_event ADD COLUMN quiz_score INTEGER;
      ALTER TABLE attack_event ADD COLUMN xp_awarded INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE attack_event ADD COLUMN slots_json TEXT;

      -- Ambush chat turns. Deleted as soon as the attack resolves (X4: no raw chat logs kept).
      CREATE TABLE attack_chat (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        event_id   TEXT NOT NULL REFERENCES attack_event(id) ON DELETE CASCADE,
        role       TEXT NOT NULL CHECK (role IN ('scammer','user')),
        content    TEXT NOT NULL,
        source     TEXT NOT NULL DEFAULT 'llm' CHECK (source IN ('llm','script','user')),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      );
      CREATE INDEX chat_event ON attack_chat(event_id, id);

      CREATE TABLE lesson_progress (
        user_id      TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
        scheme_id    TEXT NOT NULL,
        completed_at TEXT NOT NULL,
        best_score   INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, scheme_id)
      );

      -- C19: retrieval index = scam examples + legit messages (never the test set, C24).
      CREATE TABLE rag_doc (
        id        TEXT PRIMARY KEY,
        kind      TEXT NOT NULL CHECK (kind IN ('scam','legit')),
        scheme_id TEXT,
        text      TEXT NOT NULL,
        model     TEXT NOT NULL,
        vec       BLOB NOT NULL
      );
      -- C21: trigram tokenizer — Russian inflections still match ("карта/карту").
      CREATE VIRTUAL TABLE rag_fts USING fts5(text, doc_id UNINDEXED, tokenize = 'trigram');

      -- Checker telemetry without message text (X4).
      CREATE TABLE check_log (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id    TEXT,
        risk       TEXT NOT NULL,
        scheme_id  TEXT,
        llm_used   INTEGER NOT NULL DEFAULT 0,
        latency_ms INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      );
    `,
  },
  {
    // Three UI languages. SQLite cannot alter a CHECK constraint, so both tables are rebuilt
    // (12-step procedure, foreign keys off for the duration).
    name: '004_three_languages',
    noForeignKeys: true,
    sql: /* sql */ `
      CREATE TABLE profile_new (
        user_id          TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE,
        lang             TEXT NOT NULL DEFAULT 'ru' CHECK (lang IN ('ru','kk','en')),
        age_group        TEXT CHECK (age_group IN ('senior','adult','young')),
        timezone         TEXT NOT NULL DEFAULT 'Asia/Almaty',
        quiet_start      INTEGER NOT NULL DEFAULT 22,
        quiet_end        INTEGER NOT NULL DEFAULT 9,
        attacks_enabled  INTEGER NOT NULL DEFAULT 0,
        attacks_consent_at TEXT,
        attacks_paused_until TEXT,
        max_attacks_per_day INTEGER NOT NULL DEFAULT 3,
        onboarded_at     TEXT,
        large_text       INTEGER NOT NULL DEFAULT 0,
        created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      );
      INSERT INTO profile_new (user_id, lang, age_group, timezone, quiet_start, quiet_end, attacks_enabled, attacks_consent_at, attacks_paused_until, max_attacks_per_day, onboarded_at, large_text, created_at)
        SELECT user_id, lang, age_group, timezone, quiet_start, quiet_end, attacks_enabled, attacks_consent_at, attacks_paused_until, max_attacks_per_day, onboarded_at, large_text, created_at FROM profile;
      DROP TABLE profile;
      ALTER TABLE profile_new RENAME TO profile;

      CREATE TABLE attack_variant_new (
        id           TEXT PRIMARY KEY,
        scheme_id    TEXT NOT NULL REFERENCES scheme(id),
        lang         TEXT NOT NULL CHECK (lang IN ('ru','kk','en')),
        title        TEXT NOT NULL,
        body         TEXT NOT NULL,
        red_flags_json TEXT NOT NULL DEFAULT '[]',
        source       TEXT NOT NULL CHECK (source IN ('human','llm')),
        model        TEXT,
        status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','rejected','retired')),
        reject_reason TEXT,
        reviewed_by  TEXT,
        reviewed_at  TEXT,
        created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        kind         TEXT NOT NULL DEFAULT 'bait' CHECK (kind IN ('bait','full')),
        checks_json  TEXT
      );
      INSERT INTO attack_variant_new (id, scheme_id, lang, title, body, red_flags_json, source, model, status, reject_reason, reviewed_by, reviewed_at, created_at, kind, checks_json)
        SELECT id, scheme_id, lang, title, body, red_flags_json, source, model, status, reject_reason, reviewed_by, reviewed_at, created_at, kind, checks_json FROM attack_variant;
      DROP TABLE attack_variant;
      ALTER TABLE attack_variant_new RENAME TO attack_variant;
      CREATE INDEX variant_scheme ON attack_variant(scheme_id, status);
      CREATE INDEX variant_lang ON attack_variant(lang, scheme_id, status);
    `,
  },
  {
    // P1: genuine messages mixed into training. Cards of both kinds live in `scheme` (variants keep their FK);
    // an event says which kind it was and gets two new outcomes for genuine messages:
    // trusted (handled it as a normal message, or checked it yourself) and false_alarm (treated it as a scam).
    name: '005_genuine_messages',
    noForeignKeys: true,
    sql: /* sql */ `
      ALTER TABLE scheme ADD COLUMN kind TEXT NOT NULL DEFAULT 'scam' CHECK (kind IN ('scam','legit'));

      CREATE TABLE attack_event_new (
        id             TEXT PRIMARY KEY,
        user_id        TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
        variant_id     TEXT NOT NULL REFERENCES attack_variant(id),
        origin         TEXT NOT NULL DEFAULT 'scheduler' CHECK (origin IN ('scheduler','demo','family')),
        assigned_by    TEXT REFERENCES user(id) ON DELETE SET NULL,
        sent_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        opened_at      TEXT,
        outcome        TEXT NOT NULL DEFAULT 'pending' CHECK (outcome IN ('pending','fell','resisted','trusted','false_alarm','expired')),
        outcome_at     TEXT,
        scheme_id      TEXT,
        outcome_reason TEXT,
        pushed         INTEGER NOT NULL DEFAULT 0,
        turns          INTEGER NOT NULL DEFAULT 0,
        quiz_score     INTEGER,
        xp_awarded     INTEGER NOT NULL DEFAULT 0,
        slots_json     TEXT,
        kind           TEXT NOT NULL DEFAULT 'scam' CHECK (kind IN ('scam','legit'))
      );
      INSERT INTO attack_event_new (id, user_id, variant_id, origin, assigned_by, sent_at, opened_at, outcome, outcome_at, scheme_id, outcome_reason, pushed, turns, quiz_score, xp_awarded, slots_json)
        SELECT id, user_id, variant_id, origin, assigned_by, sent_at, opened_at, outcome, outcome_at, scheme_id, outcome_reason, pushed, turns, quiz_score, xp_awarded, slots_json FROM attack_event;
      DROP TABLE attack_event;
      ALTER TABLE attack_event_new RENAME TO attack_event;
      CREATE INDEX attack_user ON attack_event(user_id, sent_at);
    `,
  },
];
