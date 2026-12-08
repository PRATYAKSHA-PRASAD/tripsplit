import { handle, securityHeaders } from './api.mjs';

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (request.method === 'GET' && !path.startsWith('/api/') && path !== '/health') {
      const asset = await env.ASSETS.fetch(request);
      const headers = new Headers(asset.headers);
      for (const [name, value] of Object.entries(securityHeaders)) headers.set(name, value);
      return new Response(asset.body, {status:asset.status, headers});
    }
    const db = env.DB;
    return handle(request, {
      lookup: code => db.prepare('SELECT version, payload FROM trips WHERE code = ?').bind(code).first(),
      insert: (code,payload) => db.prepare('INSERT INTO trips VALUES (?, 0, ?)').bind(code,payload).run(),
      update: async (payload,code,version) => {
        const result = await db.prepare('UPDATE trips SET version = version + 1, payload = ? WHERE code = ? AND version = ?')
          .bind(payload,code,version).run();
        return result.meta.changes;
      }
    });
  }
};
