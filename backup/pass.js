// Who can use the backup: only somebody with a pass signed by the vault. The vault signs it with the key of its notifications,
// and here there is only the public half, so nothing in this Worker is a secret.

const bytesOf = (text) =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (letter) => letter.charCodeAt(0));

const read = (part) => JSON.parse(new TextDecoder().decode(bytesOf(part)));

const FOR = 'https://word-gym-backup'; // the notifications have the same signature, for other addresses

/** token: a JWT with ES256. publicKey: the point of the curve, in base64url. */
export async function isValidPass(token, publicKey, now = Date.now()) {
  try {
    const [head, body, signature] = token.split('.');
    const { aud, exp } = read(body);
    if (read(head).alg !== 'ES256' || aud !== FOR || !(exp * 1000 > now)) return false;
    const curve = { name: 'ECDSA', namedCurve: 'P-256' };
    const key = await crypto.subtle.importKey('raw', bytesOf(publicKey), curve, false, ['verify']);
    const signed = new TextEncoder().encode(`${head}.${body}`);
    return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, bytesOf(signature), signed);
  } catch {
    return false;
  }
}
