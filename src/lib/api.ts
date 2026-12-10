export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

// Bearer token held strictly in JS memory (never localStorage or sessionStorage).
// Cookie-backed HttpOnly session is also included automatically via credentials: 'include'.
let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  _authenticated = false,
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData) && !(options.body instanceof Blob)) {
    headers.set('Content-Type', 'application/json');
  }
  headers.set('X-Requested-With', 'NostalTV');

  if (inMemoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => ({}))
    : null;

  if (!response.ok) {
    const message =
      (payload && typeof payload.error === 'string' && payload.error) ||
      `Erro na requisição (${response.status})`;
    const code = payload && typeof payload.code === 'string' ? payload.code : undefined;
    throw new ApiError(message, response.status, code);
  }

  return payload as T;
}

export interface UploadResult {
  storage_path: string;
  file_url: string;
  file_size_bytes: number;
  mime_type: string;
  checksum_sha256: string;
}

export async function uploadRetroMemorialFile(file: File): Promise<UploadResult> {
  const headers = new Headers({
    'Content-Type': file.type || 'application/octet-stream',
    'X-File-Name': encodeURIComponent(file.name),
    'X-Requested-With': 'NostalTV',
  });

  if (inMemoryAuthToken) {
    headers.set('Authorization', `Bearer ${inMemoryAuthToken}`);
  }

  const response = await fetch('/api/retromemorial/upload', {
    method: 'POST',
    headers,
    body: file,
    credentials: 'include',
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(
      (payload && typeof payload.error === 'string' && payload.error) || 'Falha no upload do arquivo.',
      response.status,
    );
  }

  return payload as UploadResult;
}
