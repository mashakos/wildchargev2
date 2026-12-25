// HTTP Basic auth check, framework-free so it can be unit-tested. Used by src/worker.ts.
const sha256 = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

export async function isAuthorized(header: string | null, user: string, pass: string): Promise<boolean> {
  const bytes = new TextEncoder().encode(`${user}:${pass}`);
  const expected = `Basic ${btoa(String.fromCharCode(...bytes))}`;
  // equal-length digests + no early exit, so timing does not leak how much matched
  const [a, b] = await Promise.all([sha256(header ?? ''), sha256(expected)]);
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0;
}
