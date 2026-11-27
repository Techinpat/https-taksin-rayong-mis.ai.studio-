/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * OpenAPI 3.0 Specification & Interactive API Documentation (/api/docs & /api/openapi.json)
 */

import { Router } from 'express';
import type { Request, Response } from 'express';

export function createOpenApiDocsRouter(): Router {
  const router = Router();

  const openApiSpec = {
    openapi: '3.0.3',
    info: {
      title: 'Taksin Rayong College MIS API',
      version: '1.0.0',
      description:
        'ระบบสารสนเทศเพื่อการบริหารจัดการ วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัด อบจ.ระยอง (Decoupled Architecture & Multi-Tier RBAC)',
      contact: {
        name: 'งานศูนย์เทคโนโลยีสารสนเทศ วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
        url: 'https://taksinrayong.ac.th'
      }
    },
    servers: [
      {
        url: '/',
        description: 'Current Environment API Server'
      }
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Provide JWT token in Authorization header: Bearer <token>'
        },
        CookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'trct_auth_token',
          description: 'HttpOnly authentication cookie'
        }
      }
    },
    paths: {
      '/api/health': {
        get: {
          tags: ['System & Health'],
          summary: 'Detailed health and database diagnostics',
          responses: {
            200: { description: 'Health status and diagnostics information' }
          }
        }
      },
      '/api/auth/login': {
        post: {
          tags: ['Authentication'],
          summary: 'Staff and Teacher Login',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['identifier', 'password'],
                  properties: {
                    identifier: { type: 'string', example: 'admin' },
                    password: { type: 'string', example: '******' }
                  }
                }
              }
            }
          },
          responses: {
            200: { description: 'Authentication successful with JWT token and cookie' },
            401: { description: 'Invalid credentials' }
          }
        }
      },
      '/api/auth/student-login': {
        post: {
          tags: ['Authentication'],
          summary: 'Student and Parent Portal Login',
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['student_code'],
                  properties: {
                    student_code: { type: 'string', example: '6720101001' },
                    citizen_id: { type: 'string', example: '1219900123456' },
                    birth_date: { type: 'string', example: '2008-05-15' }
                  }
                }
              }
            }
          },
          responses: {
            200: { description: 'Student authenticated successfully' },
            401: { description: 'Student verification failed' }
          }
        }
      },
      '/api/auth/current-user': {
        get: {
          tags: ['Authentication'],
          summary: 'Get currently authenticated user profile',
          security: [{ BearerAuth: [] }, { CookieAuth: [] }],
          responses: {
            200: { description: 'User information returned' },
            401: { description: 'Not authenticated' }
          }
        }
      },
      '/api/departments': {
        get: {
          tags: ['Departments & Modules'],
          summary: 'List all institutional departments',
          responses: {
            200: { description: 'List of departments' }
          }
        }
      },
      '/api/modules': {
        get: {
          tags: ['Departments & Modules'],
          summary: 'List all decoupled system modules',
          responses: {
            200: { description: 'List of modules' }
          }
        }
      },
      '/api/data-records': {
        get: {
          tags: ['Data Records (Decoupled Core)'],
          summary: 'List decoupled data records',
          security: [{ BearerAuth: [] }],
          responses: {
            200: { description: 'List of records' }
          }
        },
        post: {
          tags: ['Data Records (Decoupled Core)'],
          summary: 'Create a new decoupled data record tied strictly to module_id',
          security: [{ BearerAuth: [] }],
          responses: {
            200: { description: 'Record created' }
          }
        }
      },
      '/api/students': {
        get: {
          tags: ['Academic & Registry'],
          summary: 'List enrolled students',
          security: [{ BearerAuth: [] }],
          responses: {
            200: { description: 'List of students' }
          }
        }
      },
      '/api/majors': {
        get: {
          tags: ['Academic & Registry'],
          summary: 'List vocational education majors',
          security: [{ BearerAuth: [] }],
          responses: {
            200: { description: 'List of majors' }
          }
        }
      },
      '/api/security/stats': {
        get: {
          tags: ['Cybersecurity & WAF'],
          summary: 'Real-time security telemetry and threat statistics',
          security: [{ BearerAuth: [] }],
          responses: {
            200: { description: 'WAF and Geo-IP statistics' },
            403: { description: 'Requires Super Admin privileges' }
          }
        }
      },
      '/api/pdpa/dsr-requests': {
        get: {
          tags: ['PDPA & Privacy'],
          summary: 'List Data Subject Requests (DSR)',
          security: [{ BearerAuth: [] }],
          responses: {
            200: { description: 'List of DSR tickets' }
          }
        }
      },
      '/api/backups/config': {
        get: {
          tags: ['Disaster Recovery & Backup'],
          summary: 'Get automated backup schedule and disaster recovery targets',
          security: [{ BearerAuth: [] }],
          responses: {
            200: { description: 'Backup configuration' }
          }
        }
      }
    }
  };

  router.get('/openapi.json', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json');
    return res.status(200).json(openApiSpec);
  });

  router.get('/docs', (_req: Request, res: Response) => {
    const html = `<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Taksin Rayong MIS API Documentation (OpenAPI 3.0)</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
  <style>
    body { margin: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .header-bar {
      background: linear-gradient(135deg, #0F2C59 0%, #1e3a8a 100%);
      color: white; padding: 16px 24px; display: flex; align-items: center; justify-content: space-between;
      border-bottom: 3px solid #0284c7;
    }
    .header-title { font-size: 1.15rem; font-weight: 800; display: flex; align-items: center; gap: 10px; }
    .header-badge { background: #0284c7; color: white; padding: 4px 10px; border-radius: 9999px; font-size: 0.75rem; font-weight: 700; }
  </style>
</head>
<body>
  <div class="header-bar">
    <div class="header-title">
      <span>🏛️ วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง — API Reference</span>
      <span class="header-badge">OpenAPI 3.0.3</span>
    </div>
    <div>
      <a href="/api/openapi.json" target="_blank" style="color: #38bdf8; text-decoration: none; font-size: 0.85rem; font-weight: bold;">Download JSON Spec ↗</a>
    </div>
  </div>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = () => {
      window.ui = SwaggerUIBundle({
        url: '/api/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIBundle.SwaggerUIStandalonePreset
        ],
        layout: "BaseLayout"
      });
    };
  </script>
</body>
</html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(html);
  });

  return router;
}
