/* Sites Worker entry.
   The app is static: the assets binding serves every page file. One small API
   keeps the encrypted progress copy in a private database (D1).

   The server never sees plain progress. The page encrypts the state on the
   device with a key from the user's passphrase, and sends only:
     id          a random-looking name, derived from the key
     iv          the AES-GCM nonce
     ciphertext  the encrypted state
     verifier    proof of the key, so other people cannot overwrite the copy
*/

const ALLOWED_ORIGINS = [
  "https://damnshaneisthatu.github.io",
  "https://shane-security-roadmap-btwcgc-preview.freebuff.site",
  "http://localhost:3000",
  "http://127.0.0.1:3000"
];

const MAX_CIPHERTEXT = 400 * 1024;
const HEX_64 = /^[a-f0-9]{64}$/;
const BASE64URL = /^[A-Za-z0-9_-]{1,600000}={0,2}$/;

let schemaReady = false;

function corsHeaders(request) {
  const origin = request.headers.get("Origin");
  const headers = { Vary: "Origin" };
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] = "Content-Type";
    headers["Access-Control-Max-Age"] = "86400";
  }
  return headers;
}

function json(body, status, extraHeaders) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: Object.assign(
      {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      },
      extraHeaders || {}
    )
  });
}

async function ensureSchema(env) {
  if (schemaReady) return;
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS vaults (" +
      "id TEXT PRIMARY KEY, iv TEXT NOT NULL, ciphertext TEXT NOT NULL, " +
      "verifier TEXT NOT NULL, updated_at TEXT NOT NULL)"
  ).run();
  schemaReady = true;
}

async function readVault(request, env) {
  await ensureSchema(env);
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!HEX_64.test(id)) return json({ error: "Bad id." }, 400);

  const row = await env.DB.prepare(
    "SELECT iv, ciphertext, updated_at FROM vaults WHERE id = ?"
  )
    .bind(id)
    .first();

  if (!row) return json({ error: "No copy yet." }, 404);
  return json({ iv: row.iv, ciphertext: row.ciphertext, updatedAt: row.updated_at });
}

async function writeVault(request, env) {
  await ensureSchema(env);

  let body;
  try {
    body = await request.json();
  } catch (error) {
    return json({ error: "Bad JSON." }, 400);
  }

  const id = typeof body.id === "string" ? body.id : "";
  const iv = typeof body.iv === "string" ? body.iv : "";
  const ciphertext = typeof body.ciphertext === "string" ? body.ciphertext : "";
  const verifier = typeof body.verifier === "string" ? body.verifier : "";

  if (!HEX_64.test(id)) return json({ error: "Bad id." }, 400);
  if (!HEX_64.test(verifier)) return json({ error: "Bad verifier." }, 400);
  if (!BASE64URL.test(iv) || iv.length > 64) return json({ error: "Bad iv." }, 400);
  if (!BASE64URL.test(ciphertext) || ciphertext.length > MAX_CIPHERTEXT) {
    return json({ error: "Bad ciphertext." }, 400);
  }

  const existing = await env.DB.prepare("SELECT verifier FROM vaults WHERE id = ?")
    .bind(id)
    .first();

  if (existing && existing.verifier !== verifier) {
    return json({ error: "That copy belongs to another passphrase." }, 403);
  }

  const updatedAt = new Date().toISOString();
  await env.DB.prepare(
    "INSERT INTO vaults (id, iv, ciphertext, verifier, updated_at) VALUES (?, ?, ?, ?, ?) " +
      "ON CONFLICT(id) DO UPDATE SET iv = excluded.iv, " +
      "ciphertext = excluded.ciphertext, updated_at = excluded.updated_at"
  )
    .bind(id, iv, ciphertext, verifier, updatedAt)
    .run();

  return json({ updatedAt: updatedAt });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/vault") return env.ASSETS.fetch(request);

    const cors = corsHeaders(request);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    try {
      if (request.method === "GET") {
        const response = await readVault(request, env);
        const headers = Object.assign({}, cors);
        response.headers.forEach((value, key) => {
          headers[key] = value;
        });
        return new Response(response.body, { status: response.status, headers: headers });
      }

      if (request.method === "POST") {
        const response = await writeVault(request, env);
        const headers = Object.assign({}, cors);
        response.headers.forEach((value, key) => {
          headers[key] = value;
        });
        return new Response(response.body, { status: response.status, headers: headers });
      }

      return json({ error: "Method not allowed." }, 405, cors);
    } catch (error) {
      return json({ error: "The database did not answer. Try again." }, 503, cors);
    }
  }
};
