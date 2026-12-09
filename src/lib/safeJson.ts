export async function safeParseJson<T = any>(res: Response): Promise<T> {
  const raw = await res.text();
  if (!raw || !raw.trim()) {
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: Respons server kosong.`);
    }
    return {} as T;
  }

  const trimmed = raw.trim();
  if (trimmed.startsWith('<')) {
    throw new Error(
      `Server mengembalikan halaman non-JSON (HTTP ${res.status}). Silakan coba kirim ulang beberapa detik lagi.`
    );
  }

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    throw new Error(`Respons server tidak valid (HTTP ${res.status}).`);
  }
}

export function sanitizeApiKeyValue(raw?: string | null): string {
  if (!raw) return '';
  const cleaned = raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/^["'`]+|["'`]+$/g, '')
    .trim();
  if (!cleaned) return '';
  const tokens = cleaned
    .split(/[\s,;]+/)
    .map((t) => t.replace(/^["'`]+|["'`]+$/g, '').replace(/[^\x21-\x7E]/g, ''))
    .filter(Boolean);
  if (tokens.length === 0) return '';
  const preferred = tokens.find((t) => /^(AIza|AQ\.)/.test(t));
  return preferred || tokens[0];
}

