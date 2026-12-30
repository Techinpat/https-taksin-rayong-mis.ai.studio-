-- Smart Supervision: internal supervision scheduling, evaluation, and follow-up.
-- Criteria are deliberately not seeded; administrators configure the seven domains first.

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS public.supervision_criteria (
    id VARCHAR(50) PRIMARY KEY,
    domain_key VARCHAR(60) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    score_min SMALLINT NOT NULL DEFAULT 0 CHECK (score_min BETWEEN 0 AND 3),
    score_max SMALLINT NOT NULL DEFAULT 3 CHECK (score_max BETWEEN 1 AND 3 AND score_max >= score_min),
    sort_order SMALLINT NOT NULL CHECK (sort_order BETWEEN 1 AND 7),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by VARCHAR(50) REFERENCES public.users(id) ON DELETE SET NULL,
    updated_by VARCHAR(50) REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.supervision_bookings (
    id VARCHAR(50) PRIMARY KEY,
    teacher_id VARCHAR(50) NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    evaluator_id VARCHAR(50) NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    booked_by VARCHAR(50) NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    mode VARCHAR(12) NOT NULL CHECK (mode IN ('ONSITE', 'ONLINE')),
    location VARCHAR(255) NOT NULL DEFAULT '',
    meeting_url TEXT NOT NULL DEFAULT '',
    purpose TEXT NOT NULL DEFAULT '',
    academic_year SMALLINT NOT NULL,
    semester SMALLINT NOT NULL CHECK (semester IN (1, 2)),
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'COMPLETED')),
    approved_by VARCHAR(50) REFERENCES public.users(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    approval_note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (ends_at > starts_at),
    CHECK (teacher_id <> evaluator_id)
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'supervision_teacher_time_no_overlap'
          AND conrelid = 'public.supervision_bookings'::regclass
    ) THEN
        ALTER TABLE public.supervision_bookings
            ADD CONSTRAINT supervision_teacher_time_no_overlap
            EXCLUDE USING gist (
                teacher_id WITH =,
                tstzrange(starts_at, ends_at, '[)') WITH &&
            ) WHERE (status IN ('PENDING', 'APPROVED'));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'supervision_evaluator_time_no_overlap'
          AND conrelid = 'public.supervision_bookings'::regclass
    ) THEN
        ALTER TABLE public.supervision_bookings
            ADD CONSTRAINT supervision_evaluator_time_no_overlap
            EXCLUDE USING gist (
                evaluator_id WITH =,
                tstzrange(starts_at, ends_at, '[)') WITH &&
            ) WHERE (status IN ('PENDING', 'APPROVED'));
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.supervision_evaluations (
    id VARCHAR(50) PRIMARY KEY,
    booking_id VARCHAR(50) REFERENCES public.supervision_bookings(id) ON DELETE SET NULL,
    teacher_id VARCHAR(50) NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    evaluator_id VARCHAR(50) NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    evaluator_type VARCHAR(20) NOT NULL
        CHECK (evaluator_type IN ('SUPERVISOR', 'PEER', 'CLIENT_STUDENT', 'SELF')),
    academic_year SMALLINT NOT NULL,
    semester SMALLINT NOT NULL CHECK (semester IN (1, 2)),
    status VARCHAR(12) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SUBMITTED', 'REVIEWED')),
    total_score SMALLINT NOT NULL DEFAULT 0 CHECK (total_score >= 0),
    max_score SMALLINT NOT NULL DEFAULT 0 CHECK (max_score >= 0),
    percentage NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (percentage BETWEEN 0 AND 100),
    strengths TEXT NOT NULL DEFAULT '',
    improvement_plan TEXT NOT NULL DEFAULT '',
    drive_file_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (booking_id, evaluator_id, evaluator_type)
);

CREATE TABLE IF NOT EXISTS public.supervision_evaluation_scores (
    evaluation_id VARCHAR(50) NOT NULL REFERENCES public.supervision_evaluations(id) ON DELETE CASCADE,
    criterion_id VARCHAR(50) NOT NULL REFERENCES public.supervision_criteria(id) ON DELETE RESTRICT,
    has_evidence BOOLEAN NOT NULL DEFAULT FALSE,
    score SMALLINT NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 3),
    note TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (evaluation_id, criterion_id),
    CHECK (has_evidence OR score = 0)
);

CREATE TABLE IF NOT EXISTS public.supervision_follow_ups (
    id VARCHAR(50) PRIMARY KEY,
    evaluation_id VARCHAR(50) NOT NULL REFERENCES public.supervision_evaluations(id) ON DELETE CASCADE,
    teacher_id VARCHAR(50) NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    assigned_to VARCHAR(50) NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    description TEXT NOT NULL,
    due_date DATE,
    status VARCHAR(16) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'DONE')),
    completion_note TEXT NOT NULL DEFAULT '',
    created_by VARCHAR(50) NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.supervision_reports (
    id VARCHAR(50) PRIMARY KEY,
    teacher_id VARCHAR(50) REFERENCES public.users(id) ON DELETE RESTRICT,
    academic_year SMALLINT NOT NULL,
    semester SMALLINT NOT NULL CHECK (semester IN (1, 2)),
    report_type VARCHAR(20) NOT NULL CHECK (report_type IN ('INDIVIDUAL', 'INSTITUTION')),
    drive_file_id TEXT,
    created_by VARCHAR(50) NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (report_type = 'INSTITUTION' OR teacher_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.supervision_notifications (
    id VARCHAR(50) PRIMARY KEY,
    recipient_id VARCHAR(50) NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    booking_id VARCHAR(50) REFERENCES public.supervision_bookings(id) ON DELETE CASCADE,
    event_type VARCHAR(24) NOT NULL CHECK (event_type IN ('BOOKING_REQUESTED', 'BOOKING_APPROVED', 'BOOKING_REJECTED')),
    message TEXT NOT NULL,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_supervision_bookings_teacher_time ON public.supervision_bookings(teacher_id, starts_at DESC);
CREATE INDEX IF NOT EXISTS idx_supervision_bookings_evaluator_time ON public.supervision_bookings(evaluator_id, starts_at DESC);
CREATE INDEX IF NOT EXISTS idx_supervision_bookings_status ON public.supervision_bookings(status, starts_at);
CREATE INDEX IF NOT EXISTS idx_supervision_evaluations_teacher_term ON public.supervision_evaluations(teacher_id, academic_year, semester, status);
CREATE INDEX IF NOT EXISTS idx_supervision_evaluations_evaluator ON public.supervision_evaluations(evaluator_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_supervision_followups_assigned ON public.supervision_follow_ups(assigned_to, status, due_date);
CREATE INDEX IF NOT EXISTS idx_supervision_notifications_recipient ON public.supervision_notifications(recipient_id, read_at, created_at DESC);

ALTER TABLE public.supervision_criteria ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supervision_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supervision_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supervision_evaluation_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supervision_follow_ups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supervision_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supervision_notifications ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON public.supervision_criteria, public.supervision_bookings,
            public.supervision_evaluations, public.supervision_evaluation_scores,
            public.supervision_follow_ups, public.supervision_reports,
            public.supervision_notifications FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON public.supervision_criteria, public.supervision_bookings,
            public.supervision_evaluations, public.supervision_evaluation_scores,
            public.supervision_follow_ups, public.supervision_reports,
            public.supervision_notifications FROM authenticated;
    END IF;
END $$;
