// Each file has an independent salt; the published password verifier is never an encryption key.
async function imageKey(password, salt, usage) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, material, { name: 'AES-GCM', length: 256 }, false, [usage]);
}

export async function encryptArtImage(bytes, password, type) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await imageKey(password, salt, 'encrypt');
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
  return JSON.stringify({ version: 1, type, salt: Array.from(salt), iv: Array.from(iv), data: Array.from(new Uint8Array(ciphertext)) });
}

export async function decryptArtImage(source, password) {
  const file = JSON.parse(source);
  if (file.version !== 1 || !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) throw new Error('Unsupported encrypted painting.');
  const key = await imageKey(password, new Uint8Array(file.salt), 'decrypt');
  const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(file.iv) }, key, new Uint8Array(file.data));
  return new Blob([bytes], { type: file.type });
}
