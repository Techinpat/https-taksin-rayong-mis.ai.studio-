import { Router, type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  MANUAL_REGISTRY,
  resolveModuleManual,
  formatManualKnowledgeForAi,
  type DynamicExternalModuleInput,
} from '../config/manualRegistry.js';
import type { EnrichedUser } from '../db/pgRepository.ts';

interface GuideAssistantRouterOptions {
  getAuthUser?: (req: Request) => EnrichedUser | null;
}

interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export function createGuideAssistantRouter(
  options: GuideAssistantRouterOptions = {}
): Router {
  const router = Router();

  // GET /api/guide-assistant/registry
  // คืนค่าฐานข้อมูลคู่มือกลางจาก manualRegistry.js
  router.get('/guide-assistant/registry', (_req: Request, res: Response) => {
    res.json({
      success: true,
      totalModules: Object.keys(MANUAL_REGISTRY).length,
      registry: MANUAL_REGISTRY,
    });
  });

  // POST /api/guide-assistant/chat
  // เชื่อมต่อ Gemini API (gemini-4-hydrogen) โดยใช้ manualRegistry.js เป็นฐานความรู้หลัก
  router.post('/guide-assistant/chat', async (req: Request, res: Response) => {
    try {
      const apiKey = (process.env.GEMINI_API_KEY || '').trim();
      if (!apiKey) {
        return res.status(503).json({
          success: false,
          error:
            'ยังไม่ได้ตั้งค่า GEMINI_API_KEY บนเซิร์ฟเวอร์ กรุณาตรวจสอบการตั้งค่าใน Settings > Secrets',
        });
      }

      const body = req.body || {};
      const message =
        typeof body.message === 'string' ? body.message.trim() : '';
      if (!message) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาพิมพ์คำถามที่ต้องการสอบถามผู้ช่วยคู่มือระบบ',
        });
      }
      if (message.length > 2000) {
        return res.status(400).json({
          success: false,
          error: 'ข้อความคำถามยาวเกิน 2,000 ตัวอักษร กรุณาย่อคำถามให้กระชับ',
        });
      }

      const activeModuleId =
        typeof body.activeModuleId === 'string'
          ? body.activeModuleId.trim()
          : '';
      const authUser = options.getAuthUser ? options.getAuthUser(req) : null;
      const userRole =
        authUser?.role_code ||
        (typeof body.userRole === 'string' ? body.userRole.trim() : 'USER');
      const userName =
        authUser?.full_name ||
        (typeof body.userName === 'string' ? body.userName.trim() : 'ผู้ใช้งาน');

      const dynamicExternalModules: DynamicExternalModuleInput[] = Array.isArray(
        body.dynamicExternalModules
      )
        ? body.dynamicExternalModules
            .filter((item: unknown): item is DynamicExternalModuleInput =>
              Boolean(item && typeof item === 'object' && 'id' in item)
            )
            .slice(0, 30)
        : [];

      const history: ChatHistoryTurn[] = Array.isArray(body.history)
        ? body.history
            .filter(
              (h: unknown): h is ChatHistoryTurn =>
                Boolean(
                  h &&
                    typeof h === 'object' &&
                    ('role' in h && (h.role === 'user' || h.role === 'assistant')) &&
                    ('content' in h && typeof h.content === 'string')
                )
            )
            .slice(-8)
        : [];

      const activeManual = resolveModuleManual(
        activeModuleId,
        dynamicExternalModules
      );
      const knowledgeBaseText = formatManualKnowledgeForAi(
        activeModuleId,
        dynamicExternalModules
      );

      const systemInstruction = [
        'คุณคือผู้ช่วยแนะนำการใช้งานระบบสารสนเทศ (In-App AI Guide Assistant) ของ "วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง"',
        'จงตอบคำถามโดยอ้างอิงจากฐานความรู้ "Manual Registry" ด้านล่างเป็นหลัก ห้ามแต่งชื่อเมนู ปุ่ม หรือฟังก์ชันที่ไม่มีอยู่จริงในฐานความรู้',
        'แนวทางการตอบ:',
        '1. ตอบเป็นภาษาไทยที่สุภาพ ชัดเจน กระชับ และเป็นขั้นตอน (1, 2, 3...) เพื่อให้ง่ายต่อการทำตามจริง',
        '2. หากคำถามเกี่ยวข้องกับหน้าปัจจุบันของผู้ใช้ ให้เน้นอธิบายโมดูลที่ผู้ใช้กำลังเปิดอยู่ก่อนเสมอ',
        '3. ระบุชื่อเมนูและกลุ่มงานที่ถูกต้องตาม Manual Registry เพื่อช่วยให้ผู้ใช้หาเมนูเจอได้ง่าย',
        '4. หากผู้ใช้ไม่มีสิทธิ์ในเมนูนั้น (เช่น บัญชีต้นสังกัด PAO_EDUCATION / PAO_STRATEGY เป็น Read-Only หรือ นักเรียน/ผู้ปกครอง) ให้แจ้งข้อจำกัดสิทธิ์อย่างสุภาพ',
        '5. ความยาวคำตอบที่เหมาะสมคือ 4–12 บรรทัด ยกเว้นผู้ใช้ขอคำอธิบายแบบละเอียด',
        '',
        `ข้อมูลบริบทผู้ใช้งานปัจจุบัน:`,
        `- ชื่อผู้ใช้งาน: ${userName}`,
        `- บทบาท (Role): ${userRole}`,
        `- หน้า/โมดูลที่กำลังเปิดอยู่: [${activeManual.moduleId}] ${activeManual.menuName}`,
        '',
        '=== ฐานความรู้หลักจาก manualRegistry.js ===',
        knowledgeBaseText,
      ].join('\n');

      const conversationContents = [
        ...history.map((turn) => ({
          role: turn.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: turn.content }],
        })),
        {
          role: 'user',
          parts: [{ text: message }],
        },
      ];

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: conversationContents,
        config: {
          systemInstruction,
        },
      });

      const replyText = (response.text || '').trim();
      if (!replyText) {
        return res.status(502).json({
          success: false,
          error: 'ไม่ได้รับข้อความตอบกลับจาก Gemini API กรุณาลองใหม่อีกครั้ง',
        });
      }

      return res.json({
        success: true,
        reply: replyText,
        model: 'gemini-4-hydrogen',
        activeModule: {
          moduleId: activeManual.moduleId,
          menuName: activeManual.menuName,
        },
      });
    } catch (err: unknown) {
      const errObj = err as { status?: number; message?: string };
      const status = typeof errObj?.status === 'number' ? errObj.status : 500;
      const rawMsg = errObj?.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อ Gemini API';
      console.error('[Guide Assistant Gemini Error]', status, rawMsg);

      if (status === 403 || status === 400) {
        return res.status(status).json({
          success: false,
          error:
            'การเรียก Gemini API ไม่สำเร็จ (กรุณาตรวจสอบ GEMINI_API_KEY ใน Settings > Secrets): ' +
            rawMsg,
        });
      }
      if (status === 429) {
        return res.status(429).json({
          success: false,
          error:
            'โควตาการใช้งาน Gemini API เต็มชั่วคราว กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
        });
      }
      return res.status(500).json({
        success: false,
        error: rawMsg,
      });
    }
  });

  return router;
}
