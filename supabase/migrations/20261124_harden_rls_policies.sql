-- =============================================================================
-- วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (TRCT E-Management)
-- Migration: Hardened Fine-Grained Row Level Security (RLS) Policies
-- Replaces overly broad "USING (true)" with strict user-level authorization
-- =============================================================================

-- 1. ลบนโยบายเก่าที่เปิดสิทธิ์กว้างเกินไป (Drop overly permissive legacy policies)
DROP POLICY IF EXISTS "Allow all access for authenticated" ON public.login_logs;
DROP POLICY IF EXISTS "Allow all access for authenticated" ON public.direct_messages;
DROP POLICY IF EXISTS "Allow all access for authenticated" ON public.task_notifications;
DROP POLICY IF EXISTS "login_logs_select_own_or_admin" ON public.login_logs;
DROP POLICY IF EXISTS "login_logs_insert_policy" ON public.login_logs;
DROP POLICY IF EXISTS "direct_messages_select_participants" ON public.direct_messages;
DROP POLICY IF EXISTS "direct_messages_insert_own_identity" ON public.direct_messages;
DROP POLICY IF EXISTS "direct_messages_update_read_status" ON public.direct_messages;
DROP POLICY IF EXISTS "task_notifications_select_assigned" ON public.task_notifications;
DROP POLICY IF EXISTS "task_notifications_update_status" ON public.task_notifications;

-- เปิดใช้งาน RLS ให้แน่ใจว่าเปิดอยู่
ALTER TABLE public.login_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_notifications ENABLE ROW LEVEL SECURITY;

-- 2. นโยบายความปลอดภัยตาราง login_logs
-- อนุญาตให้อ่านเฉพาะบันทึกของตัวเอง หรือแอดมิน/เซิร์ฟเวอร์แบ็กเอนด์
CREATE POLICY "login_logs_select_own_or_admin" ON public.login_logs
    FOR SELECT
    USING (
        auth.uid() IS NOT NULL
        AND (
            user_id = auth.uid()::text
            OR EXISTS (
                SELECT 1 FROM public.users u
                WHERE u.id = auth.uid()::text
                AND u.role_id IN ('role-super-admin', 'role-deputy-admin')
            )
        )
    );

-- อนุญาตให้บันทึกประวัติการเข้าใช้งานได้
CREATE POLICY "login_logs_insert_policy" ON public.login_logs
    FOR INSERT
    WITH CHECK (
        auth.uid() IS NOT NULL
        AND (
            user_id = auth.uid()::text
            OR EXISTS (
                SELECT 1 FROM public.users u
                WHERE u.id = auth.uid()::text
                AND u.role_id IN ('role-super-admin', 'role-deputy-admin')
            )
        )
    );

-- 3. นโยบายความปลอดภัยตาราง direct_messages
-- อนุญาตให้อ่านเฉพาะผู้ส่ง, ผู้รับ, ข้อความประกาศรวม (ALL), หรือห้องประจำกลุ่มงานของผู้ใช้
CREATE POLICY "direct_messages_select_participants" ON public.direct_messages
    FOR SELECT
    USING (
        auth.uid() IS NOT NULL
        AND (
            sender_id = auth.uid()::text
            OR receiver_id = auth.uid()::text
            OR receiver_id = 'ALL'
            OR department_room = (
                SELECT u.department_id FROM public.users u WHERE u.id = auth.uid()::text
            )
            OR EXISTS (
                SELECT 1 FROM public.users u
                WHERE u.id = auth.uid()::text
                AND u.role_id IN ('role-super-admin', 'role-deputy-admin')
            )
        )
    );

-- อนุญาตให้ส่งข้อความเฉพาะในนามของตนเองเท่านั้น (ป้องกันการสวมรอยผู้ส่ง)
CREATE POLICY "direct_messages_insert_own_identity" ON public.direct_messages
    FOR INSERT
    WITH CHECK (
        auth.uid() IS NOT NULL
        AND sender_id = auth.uid()::text
    );

-- อนุญาตให้อัปเดตสถานะการอ่าน (is_read) เฉพาะผู้รับข้อความ
CREATE POLICY "direct_messages_update_read_status" ON public.direct_messages
    FOR UPDATE
    USING (
        auth.uid() IS NOT NULL
        AND receiver_id = auth.uid()::text
    );

-- 4. นโยบายความปลอดภัยตาราง task_notifications
-- อนุญาตให้ดูการแจ้งเตือนงานที่ได้รับมอบหมาย หรือเป็นงานในกลุ่มงานของตนเอง
CREATE POLICY "task_notifications_select_assigned" ON public.task_notifications
    FOR SELECT
    USING (
        auth.uid() IS NOT NULL
        AND (
            assigned_to_id = auth.uid()::text
            OR assigned_to_id IS NULL
            OR department = (
                SELECT COALESCE(d.name_th, d.code)
                FROM public.users u
                JOIN public.departments d ON u.department_id = d.id
                WHERE u.id = auth.uid()::text
            )
            OR EXISTS (
                SELECT 1 FROM public.users u
                WHERE u.id = auth.uid()::text
                AND u.role_id IN ('role-super-admin', 'role-deputy-admin', 'role-dept-admin')
            )
        )
    );

-- อนุญาตให้อัปเดตสถานะงานเฉพาะผู้ได้รับมอบหมาย หรือหัวหน้ากลุ่มงาน/ผู้ดูแลระบบ
CREATE POLICY "task_notifications_update_status" ON public.task_notifications
    FOR UPDATE
    USING (
        auth.uid() IS NOT NULL
        AND (
            assigned_to_id = auth.uid()::text
            OR EXISTS (
                SELECT 1 FROM public.users u
                WHERE u.id = auth.uid()::text
                AND u.role_id IN ('role-super-admin', 'role-deputy-admin', 'role-dept-admin')
            )
        )
    );
