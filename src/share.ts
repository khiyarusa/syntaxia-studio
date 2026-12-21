import type { ProjectFile, UserError } from './bridge/types';
import { PROJECT_FORMAT_VERSION } from './bridge/types';
import { parseProjectJson } from './projectFile';

export const SHARE_HASH_PREFIX = '#share=';
export const MAX_SHARE_ENCODED_LENGTH = 12000;

export type ShareDecodeResult =
  | { ok: true; project: ProjectFile }
  | { ok: false; error: UserError };

function shareError(code: string, en: string, fa: string): UserError {
  return { code, messageEn: en, messageFa: fa };
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(encoded: string): Uint8Array {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const remainder = padded.length % 4;
  const withPadding = remainder === 0 ? padded : padded + '='.repeat(4 - remainder);
  const binary = atob(withPadding);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

/**
 * Encode a project into a compact URL-hash share payload. Output and playground
 * results are dropped because they are derived from the program source.
 */
export function encodeSharePayload(project: ProjectFile): string {
  const compact: ProjectFile = {
    formatVersion: PROJECT_FORMAT_VERSION,
    revision: project.revision,
    language: project.language,
    workspace: {
      selectedBlockId: null,
      playgroundCode: project.workspace.playgroundCode,
      playgroundOutput: [],
      rtlCode: project.workspace.rtlCode,
    },
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodeSharePayload(encoded: string): ShareDecodeResult {
  const trimmed = encoded.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      error: shareError(
        'E8011',
        'This share link is empty. Ask for a fresh link or open the project file instead.',
        'این پیوند اشتراک خالی است. پیوند تازه‌ای بگیرید یا به‌جای آن فایل پروژه را باز کنید.',
      ),
    };
  }
  if (trimmed.length > MAX_SHARE_ENCODED_LENGTH) {
    return {
      ok: false,
      error: shareError(
        'E8012',
        'This share link is too long to open. Ask for a shorter link or open the project file instead.',
        'این پیوند اشتراک برای باز شدن خیلی طولانی است. پیوند کوتاه‌تری بگیرید یا فایل پروژه را باز کنید.',
      ),
    };
  }
  if (!/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    return {
      ok: false,
      error: shareError(
        'E8013',
        "This share link looks damaged or incomplete. Ask for a fresh link — nothing in your saved project changed.",
        'این پیوند اشتراک خراب یا ناقص به نظر می‌رسد. پیوند تازه‌ای بگیرید — چیزی در پروژهٔ ذخیره‌شدهٔ شما تغییر نکرد.',
      ),
    };
  }
  let raw: string;
  try {
    raw = new TextDecoder('utf-8', { fatal: true }).decode(base64UrlToBytes(trimmed));
  } catch {
    return {
      ok: false,
      error: shareError(
        'E8013',
        "This share link looks damaged or incomplete. Ask for a fresh link — nothing in your saved project changed.",
        'این پیوند اشتراک خراب یا ناقص به نظر می‌رسد. پیوند تازه‌ای بگیرید — چیزی در پروژهٔ ذخیره‌شدهٔ شما تغییر نکرد.',
      ),
    };
  }
  const parsed = parseProjectJson(raw);
  if (!parsed.ok) {
    return {
      ok: false,
      error: shareError(
        'E8014',
        `This share link contains an invalid project (${parsed.error.code}). Ask for a fresh link — your saved project is untouched.`,
        `این پیوند اشتراک شامل پروژهٔ نامعتبری است (${parsed.error.code}). پیوند تازه‌ای بگیرید — پروژهٔ ذخیره‌شدهٔ شما دست‌نخورده است.`,
      ),
    };
  }
  return { ok: true, project: parsed.project };
}

/** Extract the encoded payload from a URL hash, or null when there is none. */
export function readShareHash(hash: string): string | null {
  if (!hash.startsWith(SHARE_HASH_PREFIX)) return null;
  return hash.slice(SHARE_HASH_PREFIX.length);
}

function currentBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location) {
    return `${window.location.origin}${window.location.pathname}`;
  }
  return 'https://syntaxia.app/';
}

export function buildShareUrl(project: ProjectFile, baseUrl = currentBaseUrl()): string {
  const base = baseUrl.replace(/[?#].*$/, '');
  return `${base}${SHARE_HASH_PREFIX}${encodeSharePayload(project)}`;
}

export function buildEmbedUrl(project: ProjectFile, baseUrl = currentBaseUrl()): string {
  const base = baseUrl.replace(/[?#].*$/, '');
  const embedBase = base.endsWith('/') ? `${base}embed.html` : base.replace(/[^/]*$/, 'embed.html');
  return `${embedBase}${SHARE_HASH_PREFIX}${encodeSharePayload(project)}`;
}

export function buildEmbedSnippet(project: ProjectFile, baseUrl = currentBaseUrl()): string {
  const url = buildEmbedUrl(project, baseUrl);
  return `<iframe src="${url}" title="Syntaxia Studio playground" width="560" height="420" style="border:0;border-radius:20px" loading="lazy"></iframe>`;
}

export function shareTooLong(project: ProjectFile): boolean {
  try {
    return encodeSharePayload(project).length > MAX_SHARE_ENCODED_LENGTH;
  } catch {
    return true;
  }
}
