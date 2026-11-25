/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route: ระบบบันทึกการตั้งค่าธีมส่วนตัวและภาพพื้นหลังแยกตาม User ID (Supabase PostgreSQL)
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  type EnrichedUser,
} from '../db/pgRepository.ts';

export interface UserThemeRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
}

export type StandardThemeId =
  | 'classic-light'
  | 'modern-dark'
  | 'official-blue'
  | 'nature-green'
  | 'warm-cream';

export interface PersonalThemePreference {
  theme_id: StandardThemeId;
  custom_wallpaper_data_url: string | null;
  readability_overlay_enabled: boolean;
  readability_overlay_opacity: number; // 70..96
  wallpaper_surface_tone: 'light' | 'dark';
  updated_at: string;
}

const SETTING_KEY_USER_THEMES = 'trct_user_personal_themes_v1';

const VALID_THEME_IDS: StandardThemeId[] = [
  'classic-light',
  'modern-dark',
  'official-blue',
  'nature-green',
  'warm-cream',
];

export const DEFAULT_PERSONAL_THEME: PersonalThemePreference = {
  theme_id: 'classic-light',
  custom_wallpaper_data_url: null,
  readability_overlay_enabled: true,
  readability_overlay_opacity: 88,
  wallpaper_surface_tone: 'light',
  updated_at: new Date().toISOString(),
};

export function createUserThemeRouter(deps: UserThemeRouterDeps): Router {
  const router = Router();

  // GET /api/user-theme/me
  router.get('/user-theme/me', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller?.id) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งานการตั้งค่าธีม' });
      }

      const allThemes =
        (await dbGetSetting<Record<string, PersonalThemePreference>>(SETTING_KEY_USER_THEMES, {})) || {};
      const userTheme = allThemes[caller.id] || DEFAULT_PERSONAL_THEME;
      return res.json({ success: true, user_id: caller.id, preference: userTheme });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถโหลดการตั้งค่าธีมได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // PUT /api/user-theme/me
  router.put('/user-theme/me', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!caller?.id) {
        return res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนบันทึกการตั้งค่าธีม' });
      }

      const body = req.body || {};
      const themeId = VALID_THEME_IDS.includes(body.theme_id)
        ? (body.theme_id as StandardThemeId)
        : 'classic-light';

      const rawWallpaper =
        typeof body.custom_wallpaper_data_url === 'string' &&
        body.custom_wallpaper_data_url.startsWith('data:image/')
          ? body.custom_wallpaper_data_url
          : null;

      // Guard reasonable payload size (< 2.5 MB data URL)
      if (rawWallpaper && rawWallpaper.length > 2_600_000) {
        return res.status(400).json({
          success: false,
          error: 'ขนาดภาพพื้นหลังใหญ่เกินไป กรุณาเลือกไฟล์ขนาดเล็กลง',
        });
      }

      const nextPref: PersonalThemePreference = {
        theme_id: themeId,
        custom_wallpaper_data_url: rawWallpaper,
        readability_overlay_enabled:
          typeof body.readability_overlay_enabled === 'boolean'
            ? body.readability_overlay_enabled
            : true,
        readability_overlay_opacity: Math.max(
          70,
          Math.min(96, Number(body.readability_overlay_opacity ?? 88))
        ),
        wallpaper_surface_tone: body.wallpaper_surface_tone === 'dark' ? 'dark' : 'light',
        updated_at: new Date().toISOString(),
      };

      const allThemes =
        (await dbGetSetting<Record<string, PersonalThemePreference>>(SETTING_KEY_USER_THEMES, {})) || {};
      allThemes[caller.id] = nextPref;
      await dbSetSetting(SETTING_KEY_USER_THEMES, allThemes);

      return res.json({ success: true, user_id: caller.id, preference: nextPref });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถบันทึกการตั้งค่าธีมได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  return router;
}
