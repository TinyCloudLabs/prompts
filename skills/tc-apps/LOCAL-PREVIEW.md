# Try a signed-in app locally

**The app and its check have the same file access as any program you start.** Run only code you trust. The kit uses a fresh test wallet and a real loopback TinyCloud node. The wallet helper requires a per-run credential, but other programs running as your user can still reach it. This preview does not replace real sign-in or test the live site.

Use Linux x86_64, glibc 2.34+, Node.js 22+ with npm, `curl`, `tar`, `xz`, `sha256sum`, and util-linux with `flock` and `setpriv --pdeathsig`. Install NSS, NSPR, Expat, Fontconfig and FreeType (on Debian/Ubuntu: `libnss3 libnspr4 libexpat1 libfontconfig1 libfreetype6`). Setup checks these before downloading and checks the downloaded binaries' linked libraries before running them. No compiler, systemd session or container is needed.

## Run Notes

```sh
REV=41112521c85add3c4ea4197db3cfa1ebfab1a6c8
mkdir kit && git -C kit init -q && git -C kit sparse-checkout set tools/local-preview && git -C kit fetch -q --depth 1 --filter=blob:none https://github.com/TinyCloudLabs/js-sdk.git "$REV" && git -C kit checkout -q --detach FETCH_HEAD && test "$(git -C kit rev-parse HEAD)" = "$REV"
KIT="$PWD/kit/tools/local-preview"
/bin/sh "$KIT/prepare.sh"
node "$KIT/preview.mjs" --screenshots "$PWD/notes-captures"
```

## Try one HTML file

Paste this in the same shell after setup. It makes two folders, each with a single self-contained `index.html`. The production entry uses OpenKey; the preview entry uses the test wallet. Use the same split with your own static build, app dependencies and manifest. Backend APIs, server rendering and remote assets are not supported. Use hash routing or generate an `index.html` for each route you reload. The preview server does not apply your host's rewrites.

```sh
mkdir html-note && cd html-note
npm init -y >/dev/null
npm install --save-exact @tinycloud/web-sdk@3.38.0 @openkey/sdk@0.12.2
cp "$KIT/client.mjs" adapter.mjs
cat > app.mjs <<'EOF'
export const key = 'html-note/first';
export const manifest = {
  app_id: 'xyz.tinycloud.html-note', name: 'HTML note', space: 'default',
  defaults: false, includePublicSpace: false, prefix: '',
  permissions: [{ service: 'tinycloud.kv', space: 'default', path: 'html-note/', actions: ['get', 'put'] }],
};
export function mount(label, connect, restore) {
  const login = document.querySelector('#login'), form = document.querySelector('form');
  const note = document.querySelector('#note'), status = document.querySelector('output');
  let client;
  login.textContent = label;
  async function open(session) {
    if (!session) return;
    const result = await session.kv.get(key);
    if (!result.ok && result.error.code !== 'NOT_FOUND') throw Error(result.error.code);
    client = session;
    note.value = result.ok ? result.data.data : '';
    login.hidden = true;
    form.hidden = false;
  }
  login.onclick = async () => open(await connect());
  if (restore) restore().then(open);
  form.onsubmit = async event => {
    event.preventDefault();
    const result = await client.kv.put(key, note.value);
    if (!result.ok) throw Error(result.error.code);
    status.textContent = 'Saved';
  };
}
EOF
cat > production.mjs <<'EOF'
import { OpenKey, OpenKeyProvider } from '@openkey/sdk';
import { TinyCloudWeb } from '@tinycloud/web-sdk';
import { manifest, mount } from './app.mjs';
mount('Sign in with OpenKey', async () => {
  const openkey = new OpenKey({ host: 'https://openkey.so' });
  const provider = new OpenKeyProvider(openkey, await openkey.connect());
  const client = await TinyCloudWeb.create({ provider, manifest, persistSession: true });
  await client.signIn();
  return client;
});
EOF
cat > preview.mjs <<'EOF'
import { previewClient } from './adapter.mjs';
import { manifest, mount } from './app.mjs';
const client = previewClient(manifest);
mount('Sign in as test user', async () => {
  const sdk = await client;
  await sdk.signIn();
  return sdk;
}, async () => {
  const sdk = await client;
  return (await sdk.restoreSession()).status === 'restored' ? sdk : null;
});
EOF
cat > check.mjs <<'EOF'
import assert from 'node:assert/strict';
import { key } from './app.mjs';
const field = page => page.getByRole('textbox', { name: 'Your note' });
async function signIn(page) {
  page.setDefaultTimeout(20000); // Increase this for slow actions; the run still has a three-minute limit.
  await page.getByRole('button', { name: 'Sign in as test user' }).click();
  await field(page).waitFor();
}
export default async function check({ page, width, seed, fresh }) {
  await seed(key, 'Pack the notebook.');
  await signIn(page);
  assert.equal(await field(page).inputValue(), 'Pack the notebook.');
  const edit = `Pack the notebook and pencils (${width}px).`;
  await field(page).fill(edit);
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByText('Saved', { exact: true }).waitFor();
  await page.reload();
  await field(page).waitFor(); // Session restore in the original context.
  const clean = await fresh(); // No cookies, localStorage or IndexedDB carried over.
  await signIn(clean);
  assert.equal(await field(clean).inputValue(), edit);
}
export async function published({ page }) {
  const signIn = page.getByRole('button', { name: 'Sign in with OpenKey' });
  await signIn.waitFor();
  assert.equal(await field(page).isVisible(), false);
  await signIn.click();
}
EOF
for mode in production preview; do
  mkdir "$mode"
  "$KIT/.runtime/current/node_modules/@esbuild/linux-x64/bin/esbuild" "$mode.mjs" --bundle --platform=browser --format=esm --minify --outfile=bundle.js
  {
    printf '%s\n' '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Notebook</title>' \
      '<h1>Notebook</h1><button id="login"></button><form hidden><label for="note">Your note</label><textarea id="note"></textarea><button>Save</button></form><output></output><script type="module">'
    cat bundle.js
    printf '%s\n' '</script>'
  } > "$mode/index.html"
done
rm bundle.js
node "$KIT/preview.mjs" preview --published production --check check.mjs --screenshots "$(mktemp -d "${TMPDIR:-/tmp}/note-captures.XXXXXX")"
```

Publish only `production/` in this example, or the production output you passed to `--published`. Do not publish the project root, preview output, adapter, or check.

## What the check proves

The signed-in and signed-out checks both run at 1280 and 390 pixels. Browser diagnostics cover console errors, exceptions and failed requests. The kit measures document-level horizontal overflow once per preview page, after your check. It does not detect clipped controls or overflow that disappears before then. Declare an expected HTTP error with `expectFailure('/path', 404)`. Use a new folder for screenshots; a capture error does not fail the run.

The kit serves the publish folder without writing to it, rejects screenshot paths into it (including through links), and compares its file names and bytes before and after the run. Each `published` check must pass without browser errors and request the OpenKey connect widget within 20 seconds. The kit blocks that request instead of signing in. It does not say whether the folder already contained test files or what a host later publishes.

CI checks that browser HTTP and WebSocket requests cannot reach another loopback port. Chromium and Playwright restrict browser requests; they are not an OS network sandbox and do not restrict your Node check.

The kit starts shutdown at the three-minute limit. The node stops if its parent dies, and the next run in the same temp directory and PID namespace removes abandoned preview folders that no live run uses. If Chromium cannot start with its own sandbox, the kit says it is running without it.
