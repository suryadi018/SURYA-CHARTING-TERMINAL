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
