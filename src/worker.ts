// Worker entry (see cloudflare.config.ts): password-protects every request, then serves the file or hands off to Astro.
import { handle } from '@astrojs/cloudflare/handler';
import { isAuthorized } from './lib/basicAuth';

type Handle = Parameters<typeof handle>;
interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  BASIC_AUTH_USER?: string;
  BASIC_AUTH_PASS?: string;
}

export default {
  async fetch(request: Handle[0], env: Env, context: Handle[2]) {
    const { BASIC_AUTH_USER: user, BASIC_AUTH_PASS: pass } = env;
    // fail closed: a deploy without the secrets must not be public
    if (!user || !pass) return new Response('Auth not configured', { status: 500 });
    if (!(await isAuthorized(request.headers.get('Authorization'), user, pass))) {
      return new Response('Unauthorized', {
        status: 401,
        headers: { 'WWW-Authenticate': 'Basic realm="Wildcharge", charset="UTF-8"', 'Cache-Control': 'no-store' },
      });
    }
    // the original request keeps Range (video seeking) and If-None-Match
    const asset = await env.ASSETS.fetch(request as unknown as Request);
    return asset.status === 404 ? handle(request, env as unknown as Handle[1], context) : asset;
  },
};
