/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Route Helpers, Error Handler & RBAC Middlewares
 */

import type { Request, Response, NextFunction } from 'express';
import { DatabaseUnavailableError, type EnrichedUser } from '../db/pgRepository.ts';
import { AUTH_COOKIE_NAME } from './authHelper.ts';
import { getEnvString } from './envHelper.ts';

export interface AuthedRequest extends Request {
  authUser?: EnrichedUser | null;
}

export function handleApiError(res: Response, err: any, fallbackStatus = 500) {
  if (err instanceof DatabaseUnavailableError || err?.statusCode === 503) {
    return res.status(503).json({
      success: false,
      error: err.message || 'ไม่สามารถเชื่อมต่อฐานข้อมูล PostgreSQL (Supabase) ได้'
    });
  }
  console.error('[API Error]', err?.message || err);
  return res.status(fallbackStatus).json({
    success: false,
    error: err?.message || 'เกิดข้อผิดพลาดในการประมวลผลฐานข้อมูล'
  });
}

export function getEffectiveUserId(req: Request): string {
  const authed = (req as AuthedRequest).authUser;
  if (authed?.id) return authed.id;
  return 'usr-admin';
}

function isHttpsRequest(req?: Request): boolean {
  if (getEnvString('NODE_ENV') === 'production') return true;
  if (req?.secure) return true;
  const proto = String(req?.headers['x-forwarded-proto'] || '').toLowerCase();
  if (proto.includes('https')) return true;
  const appUrl = getEnvString('APP_URL');
  return Boolean(appUrl && appUrl.startsWith('https://'));
}

export function setAuthCookie(res: Response, token: string, req?: Request) {
  const isHttps = isHttpsRequest(req);
  const options: Record<string, unknown> = {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    maxAge: 24 * 60 * 60 * 1000,
    path: '/'
  };
  if (isHttps) {
    options.partitioned = true;
  }
  res.cookie(AUTH_COOKIE_NAME, token, options as any);
}

export function clearAuthCookie(res: Response, req?: Request) {
  const isHttps = isHttpsRequest(req);
  const options: Record<string, unknown> = {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: isHttps,
    path: '/'
  };
  if (isHttps) {
    options.partitioned = true;
  }
  res.clearCookie(AUTH_COOKIE_NAME, options as any);
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = (req as AuthedRequest).authUser;
  if (!user) {
    return res.status(401).json({
      success: false,
      error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน (Authentication Required)'
    });
  }
  next();
}

export function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  const user = (req as AuthedRequest).authUser;
  if (!user || user.role_code !== 'SUPER_ADMIN') {
    return res.status(403).json({
      success: false,
      error: 'สิทธิ์ไม่เพียงพอ: เฉพาะผู้ดูแลระบบสูงสุด (Super Admin) เท่านั้นที่เข้าถึงส่วนตั้งค่าระบบนี้ได้'
    });
  }
  next();
}

export function requireAcademicOrSuperAdmin(req: Request, res: Response, next: NextFunction) {
  const user = (req as AuthedRequest).authUser;
  if (!user) {
    return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน' });
  }
  const isAllowedStaffRole = [
    'SUPER_ADMIN',
    'DEPUTY_ADMIN',
    'DEPARTMENT_ADMIN',
    'MODULE_LEAD',
    'STAFF',
    'TEACHER'
  ].includes(user.role_code);
  const isAcademicMember = isAllowedStaffRole && user.department_id === 'dept-acad';
  if (user.role_code === 'SUPER_ADMIN' || user.role_code === 'DEPUTY_ADMIN' || isAcademicMember) {
    return next();
  }
  return res.status(403).json({
    success: false,
    error: 'สิทธิ์ไม่เพียงพอ: เมนูทะเบียนนักเรียนและสาขาวิชาอนุญาตเฉพาะกลุ่มงานวิชาการ และผู้ดูแลระบบเท่านั้น'
  });
}

export const PUBLIC_API_EXACT = new Set([
  '/api/health',
  '/api/v1/health',
  '/api/docs',
  '/api/openapi.json',
  '/api/database/status',
  '/api/auth/login',
  '/api/v1/auth/login',
  '/api/auth/student-login',
  '/api/v1/auth/student-login',
  '/api/auth/demo-login',
  '/api/v1/auth/demo-login',
  '/api/auth/register',
  '/api/v1/auth/register',
  '/api/auth/logout',
  '/api/v1/auth/logout',
  '/api/auth/current-user',
  '/api/v1/auth/current-user',
  '/api/auth/me',
  '/api/v1/auth/me',
  '/api/departments',
  '/api/v1/departments',
  '/api/roles',
  '/api/v1/roles',
  '/api/system/config',
  '/api/v1/system/config',
  '/api/pdpa/cookie-consent',
  '/api/v1/pdpa/cookie-consent',
  '/api/std02/webhook/receive',
  '/api/v1/std02/webhook/receive'
]);
