/**
 * Utilitas kriptografi klien berbasis Web Crypto API untuk hashing kata sandi
 * dan validasi URL gambar yang aman.
 */

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  const bytes = new Uint8Array(12);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text);
  const digest = await window.crypto.subtle.digest('SHA-256', encoded);
  return toHex(digest);
}

/**
 * Menghasilkan hash berformat `sha256$<salt>$<digest>`.
 */
export async function hashPassword(plainPassword: string): Promise<string> {
  const salt = generateSalt();
  const digest = await sha256(`${salt}:${plainPassword}`);
  return `sha256$${salt}$${digest}`;
}

/**
 * Memverifikasi kata sandi terhadap hash tersimpan (`sha256$<salt>$<digest>`).
 * Juga mendukung pencocokan aman jika data lama di Supabase masih berupa hash SHA-256 polos.
 */
export async function verifyPassword(
  plainPassword: string,
  storedHash: string
): Promise<boolean> {
  if (!storedHash || !plainPassword) return false;

  if (storedHash.startsWith('sha256$')) {
    const parts = storedHash.split('$');
    if (parts.length !== 3) return false;
    const [, salt, expectedDigest] = parts;
    const actualDigest = await sha256(`${salt}:${plainPassword}`);
    return actualDigest === expectedDigest;
  }

  const plainDigest = await sha256(plainPassword);
  return plainDigest === storedHash || storedHash === plainPassword;
}

/**
 * Validasi URL gambar/file agar hanya menerima skema aman (`https:`, `http:`, `blob:`, `data:image/`, `data:application/pdf`, atau `svg-preview:`).
 */
export function isSafeFileUrl(url: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('svg-preview:')) return true;
  if (trimmed.startsWith('blob:')) return true;
  if (trimmed.startsWith('data:image/') || trimmed.startsWith('data:application/pdf')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeImageUrl(url: string): boolean {
  return isSafeFileUrl(url);
}

const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'gif',
  'webp',
  'bmp',
  'svg',
  'avif',
]);

export function parseAttachmentMeta(rawUrl: string): {
  cleanUrl: string;
  fileName: string;
  extension: string;
  mimeType: string;
  kind: 'svg' | 'image' | 'pdf' | 'document';
} {
  if (!rawUrl) {
    return {
      cleanUrl: '',
      fileName: '',
      extension: '',
      mimeType: '',
      kind: 'document',
    };
  }
  if (rawUrl.startsWith('svg-preview:')) {
    const [title] = rawUrl.replace('svg-preview:', '').split('|');
    return {
      cleanUrl: rawUrl,
      fileName: title || 'Dokumentasi',
      extension: 'SVG',
      mimeType: 'image/svg+xml',
      kind: 'svg',
    };
  }

  const hashIdx = rawUrl.indexOf('#');
  const cleanUrl = hashIdx === -1 ? rawUrl : rawUrl.slice(0, hashIdx);
  const hashPart = hashIdx === -1 ? '' : rawUrl.slice(hashIdx + 1);
  const params = new URLSearchParams(hashPart);
  let fileName = params.get('name') || '';
  const mimeType = params.get('type') || '';

  if (!fileName) {
    try {
      const parsed = new URL(cleanUrl);
      const pathLast = parsed.pathname.split('/').pop() || '';
      fileName = decodeURIComponent(pathLast);
    } catch {
      fileName = 'Lampiran Berkas';
    }
  }

  const extMatch = fileName.match(/\.([a-zA-Z0-9]+)$/);
  const extension = extMatch ? extMatch[1].toUpperCase() : '';
  const lowerExt = extension.toLowerCase();

  if (
    mimeType.startsWith('image/') ||
    IMAGE_EXTENSIONS.has(lowerExt) ||
    cleanUrl.startsWith('data:image/')
  ) {
    return {
      cleanUrl,
      fileName: fileName || 'Bukti Foto',
      extension: extension || 'IMG',
      mimeType,
      kind: 'image',
    };
  }

  if (
    mimeType === 'application/pdf' ||
    lowerExt === 'pdf' ||
    cleanUrl.startsWith('data:application/pdf')
  ) {
    return {
      cleanUrl,
      fileName: fileName || 'Dokumen.pdf',
      extension: 'PDF',
      mimeType: mimeType || 'application/pdf',
      kind: 'pdf',
    };
  }

  if (mimeType || extension) {
    return {
      cleanUrl,
      fileName: fileName || 'Dokumen Lampiran',
      extension: extension || 'FILE',
      mimeType,
      kind: 'document',
    };
  }

  // Fallback untuk URL foto lama tanpa ekstensi/metadata
  return {
    cleanUrl,
    fileName: fileName || 'Bukti Foto',
    extension: 'IMG',
    mimeType: 'image/*',
    kind: 'image',
  };
}
