# Shane's Security Roadmap

A single-page, offline-first cybersecurity learning roadmap. Plain HTML, CSS, and vanilla JavaScript. No build step, no accounts, no paid services, no tracking. All progress stays in the browser's localStorage.

## Files

```
index.html      page structure
styles.css      light and dark styles
app.js          dashboard, weekly view, notes, export/import, passkey lock, PWA wiring
data.js         the whole curriculum — edit this by hand
manifest.json   installable web app metadata
sw.js           service worker (offline cache)
icons/          SVG, 192px PNG, 512px PNG
```

## Run it locally

Any static file server works. For example:

```bash
cd security-roadmap
python3 -m http.server 8000
```

Open <http://localhost:8000>.

> A service worker needs `http://localhost` or HTTPS. Opening `index.html` with `file://` still shows the page and saves progress, but offline caching and install do not work there.

## Host it in Docker with nginx

From the folder that holds `index.html`:

```bash
docker run --rm -p 8080:80 --name roadmap -v "$PWD":/usr/share/nginx/html:ro nginx:alpine
```

Windows PowerShell:

```powershell
docker run --rm -p 8080:80 --name roadmap -v "${PWD}:/usr/share/nginx/html:ro" nginx:alpine
```

Open <http://localhost:8080>. Change `8080` if that port is busy.

## Host it on GitHub Pages

These files are ready for Pages. All paths are relative, so the site works from `https://YOUR-USERNAME.github.io/REPO-NAME/`. Pages serves HTTPS, so the service worker, install, and passkeys work.

1. Make a repository and push this folder to the `main` branch.
2. In the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Push to `main` again, or run the **Deploy to GitHub Pages** workflow from the **Actions** tab.
4. Wait about a minute. The workflow prints the site address: `https://YOUR-USERNAME.github.io/REPO-NAME/`.

The workflow in `.github/workflows/pages.yml` runs `./build-sites.sh` and uploads `dist/assets`. That folder holds only the public files, so `worker/`, `dist/worker.js`, and the notes stay off the site.

You can also publish from a branch: **Source: Deploy from a branch**, then **main / (root)**, and put the public files at the repository root. Do not pick a branch route if you keep notes or keys in the repository.

## Passkey lock

The page can ask for a passkey (fingerprint, face, or device screen lock) before it opens.

- Open **Plan settings → Passkey lock → Add passkey lock**. The browser creates a passkey on this device and saves its ID in this browser.
- Every later visit shows a **Locked** screen. **Unlock with passkey** asks the device to check you.
- **Remove passkey lock** turns it off. The lock screen also has **Remove the lock on this device**, so a lost passkey cannot lock you out. Progress stays where it was.

### Use a phone with a QR code

- **Add with a phone** asks the browser for the cross-device flow, so it shows a QR code. Scan it with your phone camera, then approve on the phone. The passkey stays in the phone's password manager.
- Later visits on that computer show the same QR code on **Unlock with passkey**.
- The browser makes the QR code. This page cannot draw it, and a static page cannot run a passkey check without the browser.
- Chrome and Edge 128 or newer show the code at once. Safari, Firefox, and older browsers show the same step in their own passkey sheet; pick **Use a phone** there.
- Both devices need the internet, and the phone needs Bluetooth on for the nearby check.

This is a screen lock, not private data. A static host sends the same files to anyone, and a browser check cannot hide them for real. Keep real secrets out of this site. For private data you need a server that checks the passkey on the server.

## Private sync

Progress stays in this browser by default. Private sync adds an encrypted copy on a small server, so a second device can load it.

- **Plan settings → Private sync**: type a passphrase (12 characters or more), then press **Turn on sync**.
- The page makes a key from the passphrase (PBKDF2, 310,000 rounds). It encrypts the progress with AES-GCM and sends only the locked file to the server.
- The server is `/api/vault` in `worker/index.js`. It keeps the file in a Cloudflare database (D1). It has no key, so it cannot read your ticks or notes.
- On a second device, type the same passphrase and press **Load from server**. After you confirm, the copy replaces that device's progress.
- **Forget this device** removes the key from this browser. The server copy stays.
- Progress also stays in the browser, so the page still works offline.

Limits:

- Anyone who learns the passphrase can read and replace the copy. Use a long one.
- This browser keeps the derived key in local storage. A stolen, unlocked device can decrypt the server copy. The passkey lock covers the page, not the storage.
- The copy is replaced as a whole, so use one device at a time. Press **Load from server** before you work on the second device.

## Set it as the homepage

**Chrome or Edge, desktop:** Settings → On startup → Open a specific page or set of pages → Add a new page → paste the URL.

**Safari, macOS:** Settings → General → Homepage → paste the URL. Set "New windows open with" and "New tabs open with" to Homepage if you want it every time.

**Chrome, Android:** Chrome has no custom homepage setting. Open the page, tap the ⋮ menu → **Add to Home screen**, then launch it from the home screen. It opens full screen like an app.

**Safari, iPhone and iPad:** Safari has no custom homepage setting. Open the page, tap Share → **Add to Home Screen**, then launch it from the home screen. It opens full screen and works offline.

On desktop Chrome, the **Install** button appears in the header when the browser supports install. On a phone, use the browser's "Add to Home screen" command.

## Using it

- Check items as you finish them. The dashboard, phase bars, streaks, and "Next up" update at once.
- Set the **start date** in Plan settings. Week numbers become real dates, and items past their week are marked **Overdue**. Other items show **On track**.
- Add **notes** to any item. They save as you type.
- Use **This week** to see the suggested rhythm (two learning sessions, one lab, one write-up, a Sunday review), the items in play, and the weekly review prompts. Check the boxes and write in the fields. These save per week.
- **Log study time** in minutes. The site compares the logged time with your weekly goal.
- **Export progress** writes one JSON file. **Import progress** restores it on a fresh browser or another device.
- Collapsing a phase, the theme choice, the start date, and the weekly goal all persist across reloads.

## Editing the curriculum

Open `data.js`. Each phase has an `id`, `name`, `months`, `focus`, and `items`.

```js
{
  id: "p1-htb",                       // unique and stable
  title: "HTB Academy (free modules)",
  url: "https://academy.hackthebox.com", // optional
  minutes: 420,                       // estimated time
  weeks: [7, 9]                       // first and last week
}
```

Keep existing `id` values when you edit titles, or their saved progress is lost. New items get new ids. The `resources` array at the bottom holds the untracked links.

## Updating an installed copy

The service worker serves cached files first. After you change a file, open `sw.js` and bump the cache name (for example `security-roadmap-v2`). Reload twice: once to install the new worker, once to see the new files.

## Deploy to Freebuff Sites

The app is static, so the Sites Worker only serves the prebuilt assets. `build-sites.sh` copies the public files into `dist/assets` and the Worker into `dist/worker.js`. `sites.manifest.json` points Sites at that build, and `site.json` holds the site ID and URLs. The preview is published at <https://shane-security-roadmap-btwcgc-preview.freebuff.site>.

After editing a file, bump the cache name in `sw.js`, run `./build-sites.sh`, then deploy the preview again.

## Backups

localStorage belongs to one browser on one device. Clearing site data deletes it. Export a JSON backup after a good week, and import it on your phone or a new laptop.
