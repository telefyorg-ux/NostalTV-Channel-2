import net from 'node:net';

export function sanitizeSlug(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function validateSafeMediaOrLinkUrl(raw: string | null | undefined): { valid: boolean; value: string | null; error?: string } {
  if (raw === null || raw === undefined) {
    return { valid: true, value: null };
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, value: null };
  }
  if (/^\/uploads\/retromemorial\/[a-zA-Z0-9._-]+$/.test(trimmed)) {
    return { valid: true, value: trimmed };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { valid: false, value: null, error: 'Apenas URLs HTTP ou HTTPS são permitidas.' };
    }
    return { valid: true, value: parsed.toString() };
  } catch {
    return { valid: false, value: null, error: 'URL inválida.' };
  }
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower === '169.254.169.254' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (net.isIPv4(lower)) {
    const parts = lower.split('.').map(Number);
    if (parts[0] === 10 || parts[0] === 127 || parts[0] === 0) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
  }
  return false;
}

export function validateExternalIntegrationEndpoint(raw: string): { valid: boolean; value: string; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, value: '' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, value: '', error: 'Protocolo inválido para endpoint de integração.' };
    }
    if (isPrivateOrLoopbackHost(parsed.hostname)) {
      return { valid: false, value: '', error: 'Endereços locais ou privados não são permitidos em endpoints externos.' };
    }
    return { valid: true, value: parsed.toString() };
  } catch {
    return { valid: false, value: '', error: 'Formato de URL inválido.' };
  }
}

export function asNonEmptyString(value: unknown, maxLength = 500): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
}

export function asOptionalString(value: unknown, maxLength = 5000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}
