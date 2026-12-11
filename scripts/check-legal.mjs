import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// Run after npm run build; check the generated pages and both theme entry points.
for (const route of ['impressum', 'datenschutz']) {
  const html = readFileSync(`dist/${route}/index.html`, 'utf8');
  assert.match(html, /lang="de"/);
  assert.match(html, /Magomed Arsaev/);
  assert.match(html, /Kopernikusstraße 14/);
  assert.ok(html.includes('mailto:mrarsaev+art@gmail.com'));
  assert.doesNotMatch(html, /Entwurf:|\[Öffentliche|\[Vor Veröffentlichung/);
  for (const link of ['impressum', 'datenschutz']) assert.ok(html.includes(`href="/${link}"`));
  assert.doesNotMatch(html, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
}

const head = readFileSync('src/components/BaseHead.astro', 'utf8').match(/<script is:inline>([\s\S]*?)<\/script>/)[1];
const toggle = readFileSync('src/components/ThemeIcon.astro', 'utf8').match(/<script\s*>([\s\S]*?)<\/script>/)[1];
for (const systemDark of [false, true]) {
  for (const preference of [undefined, 'light', 'dark']) {
    const classes = new Set();
    const storage = preference ? { theme: preference } : {};
    let click;
    const context = {
      localStorage: { getItem: key => storage[key] },
      window: { matchMedia: () => ({ matches: systemDark }) },
      document: {
        documentElement: { classList: {
          add: value => classes.add(value),
          remove: value => classes.delete(value),
          contains: value => classes.has(value),
        } },
        querySelectorAll: () => [{ addEventListener: (_, handler) => { click = handler; } }],
      },
    };
    // Both scripts use the same browser storage object.
    context.window.localStorage = context.localStorage;
    runInNewContext(head, context);
    const initialDark = preference ? preference === 'dark' : systemDark;
    assert.equal(classes.has('dark'), initialDark);
    assert.equal(context.localStorage.theme, undefined, 'Page load must not write a preference');
    runInNewContext(toggle, context);
    click();
    assert.equal(classes.has('dark'), !initialDark);
    assert.equal(context.localStorage.theme, initialDark ? 'light' : 'dark');
  }
}
console.log('Legal pages and explicit theme preference checks passed.');
