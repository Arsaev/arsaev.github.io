// Password verification is separate from the independently salted image encryption keys.
export const accessKeys = [
  {
    "salt": "5525a702684eefcf97497b2abdb474e0",
    "iterations": 600000,
    "hash": "8f0fc4ac85ced479ff1a28c7318ba31631c649a11b5491efebd39de7c39f0a4a"
  }
];

export async function verifyArtPassword(password) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  for (const entry of accessKeys) {
    const salt = Uint8Array.from(entry.salt.match(/../g), byte => parseInt(byte, 16));
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: entry.iterations }, key, 256);
    const actual = Array.from(new Uint8Array(bits), byte => byte.toString(16).padStart(2, '0')).join('');
    if (actual === entry.hash) return true;
  }
  return false;
}

export function matchesArt(art, mediums, status, unlocked) {
  return (art.visibility !== 'private' || unlocked)
    && (!mediums.length || mediums.includes(art.medium))
    && (!status || (art.status?.trim().toLowerCase() === 'sold' ? 'sold' : 'available') === status);
}
