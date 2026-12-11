
# Art Void

> 🎨 Art Void is a minimalistic theme for art portfolio + blog sites. Built with [Astro](https://astro.build/) and [TailwindCSS](https://tailwindcss.com/), it offers a clean, elegant canvas for artists and creators to showcase their work and share insights. Features a built-in dark mode for a refined viewing experience.

<!-- screenshot -->
![Art Void Screenshot](https://github.com/Arsaev/art-void/blob/main/public/Screenshot1.png)

## Features

- **Minimalistic Design**
- **Portfolio & Blog Support**
- **Dark Mode**
- **Built with TailwindCSS**
- **Responsive**



## Getting Started

1. Clone the repository:
```bash
# Clone the repository
git clone https://github.com/Arsaev/art-void.git
cd art-void
# Install dependencies
npm i
# Start the development server
npm run dev
```

## Credits
This project was builds on top of [void-astro](https://github.com/eAntillon/void-astro) byErick Antillón(s)


## Gallery controls and private paintings

All galleries share searchable Medium multiselect, availability and date controls. Missing status means available; `status: "Sold"` marks a sold painting. Dates use the existing year/month fields. The homepage shows up to 20 matching paintings.

Add `visibility: private` to a painting's frontmatter to hide it until the private collection is unlocked. Existing paintings remain public. Private image requests are deferred until the painting is revealed.

Share `/art#password=URL_ENCODED_PASSWORD` to unlock automatically. `?password=…` is also supported, but fragments avoid sending the password to hosting logs. The password is removed from the address bar immediately; the unlock lasts until locking or leaving the page. Filters can also be shared with repeated `medium` parameters, `status=sold` or `status=available`, and `order=oldest` (default newest).

Private uploads require the current collection password and encrypt previews and close-ups with AES-256-GCM and independent PBKDF2-SHA-256 salts (600,000 iterations). The same password unlocks and decrypts images in the browser. Decrypted images stay in memory until you lock the collection or leave the page; reloads require unlocking again. Painting metadata remains public.

Encrypt all existing private paintings using the current unlock passphrase:

```sh
make art-encrypt
```

Enter the current unlock passphrase at the hidden prompt. The passphrase stays out of shell history and process arguments. The script verifies it against `src/utils/art-access.js`, encrypts all private previews and close-ups, updates their paths and removes plaintext originals. Shared public/private images are rejected. Reruns verify existing encrypted files. Review and commit all changes together, then rebuild and deploy. Old deployments, Git history and caches may still contain previously published originals.

To replace the existing passphrase, run `make run` (or `make art-password`). Enter the current passphrase, then the new passphrase twice at the hidden prompts. This encrypts existing private paintings, re-encrypts them with the new passphrase and replaces the unlock verifier. Commit the verifier, metadata and images together.

To generate a password verifier, use `node scripts/art-password.mjs` with the password on stdin. Changing a verifier alone does not re-encrypt existing images; keep the same collection password once images are encrypted.

Run the focused regression check with `node scripts/check-art.mjs`.

## Painting images and carousel

`heroImage` stays the gallery preview and the first image in the viewer. Add optional close-ups to a painting's frontmatter:

```yaml
heroImage: "/artworks/painting.jpeg"
closeups:
  - src: "/artworks/painting-detail.jpeg"
    alt: "Close-up of the brushwork on the hand"
  - src: "/artworks/painting-texture.jpeg"
    alt: "Detail of the paint texture"
```

Choose thumbnails to inspect details. Use Previous/Next painting, Left/Right keys, or swipe horizontally across the viewer to browse paintings without closing the viewer. Navigation wraps and follows the visible gallery's filters, date order and homepage limit. Escape closes the viewer.

## Add art with a local form

Run `npm run art:add`, then open **http://127.0.0.1:4322**. Fill in the painting details, drop a preview image and any close-ups, describe the close-ups, and save. Medium suggestions come from existing paintings; you can also enter a new one.

The tool writes Markdown into `src/content/art/` and saves images (encrypted for private paintings) into `public/artworks/<medium folder>/<painting slug>/`. Existing medium folders are reused where possible. Existing paintings are never overwritten. Review the new files with Git, preview the site with `npm run dev`, then commit as usual. No files are committed or published automatically.

The editor runs separately from Astro, binds only to `127.0.0.1`, and is excluded from the published site. Stop it with Ctrl-C. It needs Node.js 22 or later. Accepted images: JPEG, PNG, WebP and GIF, up to 20 MB each and 100 MB total; up to 20 close-ups per painting.

Check saving and local-only request validation with `node scripts/check-art-editor.mjs`.
