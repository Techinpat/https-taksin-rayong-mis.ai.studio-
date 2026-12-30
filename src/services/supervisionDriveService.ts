import { google, type drive_v3 } from 'googleapis';
import { getEnvString } from '../utils/envHelper.ts';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive';
let cachedDrive: drive_v3.Drive | null = null;
let cachedCredentialFingerprint = '';

function getDriveConfiguration() {
  const email = getEnvString('GOOGLE_SERVICE_ACCOUNT_EMAIL');
  const privateKey = getEnvString('GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY')?.replace(/\\n/g, '\n');
  const folderId = getEnvString('GOOGLE_DRIVE_SUPERVISION_FOLDER_ID');
  return { email, privateKey, folderId };
}

export function isSupervisionDriveConfigured(): boolean {
  const { email, privateKey, folderId } = getDriveConfiguration();
  return Boolean(email && privateKey && folderId);
}

export async function checkSupervisionDriveFolderAccess(): Promise<{
  configured: boolean;
  accessible: boolean;
}> {
  if (!isSupervisionDriveConfigured()) return { configured: false, accessible: false };
  try {
    const { drive, folderId } = getDriveClient();
    const folder = await drive.files.get({
      fileId: folderId,
      fields: 'mimeType,driveId',
      supportsAllDrives: true
    });
    return {
      configured: true,
      accessible:
        folder.data.mimeType === 'application/vnd.google-apps.folder' &&
        typeof folder.data.driveId === 'string' &&
        folder.data.driveId.length > 0
    };
  } catch {
    return { configured: true, accessible: false };
  }
}

function getDriveClient(): { drive: drive_v3.Drive; folderId: string } {
  const { email, privateKey, folderId } = getDriveConfiguration();
  if (!email || !privateKey || !folderId) {
    throw new Error(
      'Google Drive is not configured. Set GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY, and GOOGLE_DRIVE_SUPERVISION_FOLDER_ID.'
    );
  }
  const fingerprint = `${email}:${privateKey}`;
  if (!cachedDrive || cachedCredentialFingerprint !== fingerprint) {
    const auth = new google.auth.GoogleAuth({
      credentials: { client_email: email, private_key: privateKey },
      scopes: [DRIVE_SCOPE]
    });
    cachedDrive = google.drive({ version: 'v3', auth });
    cachedCredentialFingerprint = fingerprint;
  }
  return { drive: cachedDrive, folderId };
}

export async function uploadSupervisionPdf(
  fileName: string,
  pdfBytes: Buffer
): Promise<{ fileId: string; name: string; size: string }> {
  const { drive, folderId } = getDriveClient();
  const safeName = fileName.replace(/[\\/:*?"<>|]/g, '_').slice(0, 180) || 'supervision-report.pdf';
  const uploaded = await drive.files.create({
    requestBody: {
      name: safeName.toLowerCase().endsWith('.pdf') ? safeName : `${safeName}.pdf`,
      mimeType: 'application/pdf',
      parents: [folderId],
      description: 'TRCT MIS Smart Supervision report'
    },
    media: {
      mimeType: 'application/pdf',
      body: pdfBytes
    },
    supportsAllDrives: true,
    fields: 'id,name,size'
  });
  if (!uploaded.data.id) throw new Error('Google Drive did not return an uploaded file ID');
  return {
    fileId: uploaded.data.id,
    name: uploaded.data.name || safeName,
    size: uploaded.data.size || String(pdfBytes.length)
  };
}

export async function getSupervisionPdfStream(fileId: string) {
  const { drive } = getDriveClient();
  const response = await drive.files.get(
    { fileId, alt: 'media', supportsAllDrives: true },
    { responseType: 'stream' }
  );
  return response.data;
}

export async function deleteSupervisionPdf(fileId: string): Promise<void> {
  const { drive } = getDriveClient();
  await drive.files.delete({ fileId, supportsAllDrives: true });
}
