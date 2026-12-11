import { readFile, readdir, writeFile, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { verifyArtPassword } from '../src/utils/art-access.js';
import { encryptArtImage, decryptArtImage } from '../src/utils/art-crypto.js';

export async function encryptPrivatePaintings(password, repository = fileURLToPath(new URL('../', import.meta.url))) {
  if (!await verifyArtPassword(password)) throw new Error('Use the current private collection password.');
  const directory = path.join(repository, 'src/content/art');
  const entries = [];
  for (const name of (await readdir(directory)).filter(name => name.endsWith('.md'))) {
    const source = await readFile(path.join(directory, name), 'utf8');
    const frontmatter = source.split(/^---\s*$/m)[1] || '';
    const urls = [...frontmatter.matchAll(/^\s*(?:heroImage:|(?:-\s*)?src:)\s*["']?(\/artworks\/[^\n"']+?)["']?\s*$/gm)].map(match => match[1]);
    entries.push({ name, source, urls, private: /^visibility:\s*["']?private["']?\s*$/m.test(frontmatter) });
  }
  const publicUrls = new Set(entries.filter(entry => !entry.private).flatMap(entry => entry.urls));
  const privateUrls = new Set(entries.filter(entry => entry.private).flatMap(entry => entry.urls));
  // Preflight every file before changing metadata or removing any originals.
  const files = new Map();
  for (const url of privateUrls) {
    if (publicUrls.has(url)) throw new Error(`Image is also used by a public painting: ${url}`);
    const filename = path.resolve(repository, 'public', `.${url}`);
    if (!filename.startsWith(path.resolve(repository, 'public/artworks') + path.sep)) throw new Error('Invalid artwork path.');
    const bytes = await readFile(filename);
    if (url.endsWith('.enc')) {
      const decrypted = await decryptArtImage(bytes.toString(), password);
      try {
        const original = filename.slice(0, -4);
        const originalUrl = url.slice(0, -4);
        const plaintext = await readFile(original);
        if (publicUrls.has(originalUrl) || !plaintext.equals(Buffer.from(await decrypted.arrayBuffer()))) throw new Error(`Cannot remove conflicting original: ${originalUrl}`);
        files.set(originalUrl, { filename: original, encrypted: bytes.toString() });
      } catch (error) { if (error.code !== 'ENOENT') throw error; }
      continue;
    }
    const extension = path.extname(url).toLowerCase();
    const type = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' }[extension];
    if (!type) throw new Error(`Unsupported image: ${url}`);
    const encrypted = await encryptArtImage(bytes, password, type);
    const roundtrip = await decryptArtImage(encrypted, password);
    if (!bytes.equals(Buffer.from(await roundtrip.arrayBuffer()))) throw new Error('Encryption verification failed.');
    files.set(url, { filename, encrypted });
  }
  // Existing encrypted output is preserved on reruns after an interrupted migration.
  for (const { filename, encrypted } of files.values()) {
    try { await writeFile(`${filename}.enc`, encrypted, { flag: 'wx' }); }
    catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const existing = await decryptArtImage(await readFile(`${filename}.enc`, 'utf8'), password);
      if (!Buffer.from(await existing.arrayBuffer()).equals(await readFile(filename))) throw new Error(`Different encrypted file already exists: ${filename}.enc`);
    }
  }
  for (const entry of entries.filter(entry => entry.private)) {
    let source = entry.source;
    for (const url of entry.urls) if (!url.endsWith('.enc') && files.has(url)) source = source.replaceAll(url, `${url}.enc`);
    if (source === entry.source) continue;
    const filename = path.join(directory, entry.name);
    await writeFile(`${filename}.tmp`, source);
    await rename(`${filename}.tmp`, filename);
  }
  for (const { filename } of files.values()) await unlink(filename);
  return files.size;
}

export async function replaceArtPassword(password, newPassword, repository = fileURLToPath(new URL('../', import.meta.url))) {
  if (!newPassword || /[\r\n\0]/.test(newPassword)) throw new Error('Provide a nonempty new passphrase without line breaks.');
  await encryptPrivatePaintings(password, repository);
  const verifierPath = path.join(repository, 'src/utils/art-access.js');
  const verifier = await readFile(verifierPath, 'utf8');
  const salt = randomBytes(16).toString('hex');
  const iterations = 600000;
  const key = { salt, iterations, hash: pbkdf2Sync(newPassword, Buffer.from(salt, 'hex'), iterations, 32, 'sha256').toString('hex') };
  const updatedVerifier = verifier.replace(/export const accessKeys = \[[\s\S]*?\];/, `export const accessKeys = ${JSON.stringify([key], null, 2)};`);
  if (updatedVerifier === verifier) throw new Error('Could not replace the password verifier.');
  const metadata = [];
  const images = new Map();
  const directory = path.join(repository, 'src/content/art');
  for (const name of (await readdir(directory)).filter(name => name.endsWith('.md'))) {
    const filename = path.join(directory, name);
    const source = await readFile(filename, 'utf8');
    const frontmatter = source.split(/^---\s*$/m)[1] || '';
    if (!/^visibility:\s*["']?private["']?\s*$/m.test(frontmatter)) continue;
    let updated = source;
    for (const match of frontmatter.matchAll(/^\s*(?:heroImage:|(?:-\s*)?src:)\s*["']?(\/artworks\/[^\n"']+?)["']?\s*$/gm)) {
      const url = match[1];
      if (!images.has(url)) {
        const original = path.join(repository, 'public', url);
        const decrypted = await decryptArtImage(await readFile(original, 'utf8'), password);
        const encrypted = await encryptArtImage(await decrypted.arrayBuffer(), newPassword, decrypted.type);
        await decryptArtImage(encrypted, newPassword);
        images.set(url, { original, url: `${url.slice(0, -4)}.${salt}.enc`, encrypted });
      }
      updated = updated.replaceAll(url, images.get(url).url);
    }
    metadata.push({ filename, source, updated });
  }
  const created = [];
  const changed = [];
  // Retain old ciphertext until both metadata and the verifier have been replaced.
  try {
    for (const image of images.values()) {
      const filename = path.join(repository, 'public', image.url);
      await writeFile(filename, image.encrypted, { flag: 'wx' });
      created.push(filename);
    }
    for (const entry of metadata) {
      changed.push(entry);
      await writeFile(`${entry.filename}.tmp`, entry.updated);
      await rename(`${entry.filename}.tmp`, entry.filename);
    }
    await writeFile(`${verifierPath}.tmp`, updatedVerifier);
    await rename(`${verifierPath}.tmp`, verifierPath);
  } catch (error) {
    for (const entry of changed) await writeFile(entry.filename, entry.source);
    for (const filename of created) await unlink(filename);
    throw error;
  }
  for (const image of images.values()) await unlink(image.original);
  return images.size;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    let password = '';
    for await (const chunk of process.stdin) password += chunk;
    let count;
    if (process.argv.includes('--replace-password')) {
      const [current, next, confirmation] = password.split('\n');
      if (next !== confirmation) throw new Error('New passphrases do not match.');
      count = await replaceArtPassword(current, next);
      console.log('Replaced the collection passphrase.');
    } else count = await encryptPrivatePaintings(password.replace(/\r?\n$/, ''));
    console.log(`Encrypted ${count} private images. Review and commit the image deletions, encrypted files and metadata together.`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
