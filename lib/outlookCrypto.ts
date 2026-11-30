/**
 * AES-GCM encrypt/decrypt for Outlook refresh/access tokens.
 * Same algorithm as convex/outlookCrypto.ts — keep in sync.
 */

function getKeyMaterial(): string {
  const key = process.env.MICROSOFT_TOKEN_ENCRYPTION_KEY;
  if (!key || key.length < 16) {
    throw new Error("MICROSOFT_TOKEN_ENCRYPTION_KEY is missing or too short");
  }
  return key;
}

async function importAesKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const material = await crypto.subtle.digest("SHA-256", enc.encode(getKeyMaterial()));
  return crypto.subtle.importKey("raw", material, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

/** Returns base64url(iv).base64url(ciphertext) */
export async function encryptSecret(plaintext: string): Promise<string> {
  const key = await importAesKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plaintext)
  );
  return `${bufToB64(iv)}.${bufToB64(new Uint8Array(encrypted))}`;
}

export async function decryptSecret(payload: string): Promise<string> {
  const [ivPart, dataPart] = payload.split(".");
  if (!ivPart || !dataPart) throw new Error("Invalid encrypted payload");
  const key = await importAesKey();
  const iv = b64ToBuf(ivPart);
  const data = b64ToBuf(dataPart);
  const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, data);
  return new TextDecoder().decode(decrypted);
}

function bufToB64(buf: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < buf.length; i++) binary += String.fromCharCode(buf[i]!);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64ToBuf(b64: string): Uint8Array<ArrayBuffer> {
  const padded = b64.replace(/-/g, "+").replace(/_/g, "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  const binary = atob(padded + pad);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}
