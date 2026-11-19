-- =============================================================================
-- วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (TRCT E-Management)
-- Migration: login_logs, direct_messages, task_notifications + RLS Policies
-- =============================================================================

-- 1. ตารางเก็บประวัติและสถิติการเข้าใช้งานระบบ (User Analytics & Audit Logs)
CREATE TABLE IF NOT EXISTS public.login_logs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id TEXT NOT NULL,
    user_name TEXT NOT NULL,
    user_role TEXT NOT NULL,
    department TEXT,
    action_type TEXT DEFAULT 'LOGIN',
    last_menu_accessed TEXT,
    login_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. ตารางเก็บข้อความสนทนา (Direct Chat & Broadcast)
CREATE TABLE IF NOT EXISTS public.direct_messages (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    sender_id TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    receiver_id TEXT NOT NULL, -- ระบุรหัสผู้รับ หรือ 'ALL' สำหรับประกาศด่วน
    department_room TEXT,
    message_text TEXT NOT NULL,
    attachment_url TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. ตารางกล่องแจ้งเตือนสถานะการดำเนินงาน (Smart Task Notification Box)
CREATE TABLE IF NOT EXISTS public.task_notifications (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    department TEXT NOT NULL, -- ระบุชื่อกลุ่มงานทั้ง 5 กลุ่มงาน
    assigned_to_id TEXT,
    assigned_to_name TEXT,
    status TEXT DEFAULT 'PENDING', -- 'PENDING' (งานค้าง), 'COMPLETED' (เสร็จสิ้น)
    priority TEXT DEFAULT 'NORMAL',
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_login_logs_user_id ON public.login_logs (user_id, login_at DESC);
CREATE INDEX IF NOT EXISTS idx_direct_messages_room ON public.direct_messages (department_room, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_direct_messages_receiver ON public.direct_messages (receiver_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_task_notifications_status ON public.task_notifications (status, department, created_at DESC);

-- เปิดสิทธิ์การเข้าถึงข้อมูล (RLS) สำหรับการเชื่อมต่อ API
ALTER TABLE public.login_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_notifications ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'login_logs' AND policyname = 'Allow all access for authenticated'
    ) THEN
        CREATE POLICY "Allow all access for authenticated" ON public.login_logs FOR ALL USING (true);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'direct_messages' AND policyname = 'Allow all access for authenticated'
    ) THEN
        CREATE POLICY "Allow all access for authenticated" ON public.direct_messages FOR ALL USING (true);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies
        WHERE schemaname = 'public' AND tablename = 'task_notifications' AND policyname = 'Allow all access for authenticated'
    ) THEN
        CREATE POLICY "Allow all access for authenticated" ON public.task_notifications FOR ALL USING (true);
    END IF;
END $$;
