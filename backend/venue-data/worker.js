import { cheongjuVenues } from './seed.js';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Content-Type': 'application/json; charset=utf-8',
};

async function readVenues(db) {
  const query = db.prepare('SELECT payload FROM venues ORDER BY sort_order');
  let { results } = await query.all();
  if (results.length === 0) {
    const insert = db.prepare('INSERT OR IGNORE INTO venues (id, sort_order, payload) VALUES (?, ?, ?)');
    await db.batch(cheongjuVenues.map((venue, index) =>
      insert.bind(venue.id, index, JSON.stringify(venue))));
    ({ results } = await query.all());
  }
  return results.map(row => JSON.parse(row.payload));
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname !== '/api/venues') {
      return Response.json({ error: 'Not found' }, { status: 404, headers });
    }
    if (request.method !== 'GET') {
      return Response.json({ error: 'Method not allowed' }, { status: 405, headers: { ...headers, Allow: 'GET' } });
    }
    try {
      const venues = await readVenues(env.DB);
      return Response.json({ source: 'cloudflare-d1', venues }, {
        headers: { ...headers, 'Cache-Control': 'public, max-age=300' },
      });
    } catch (error) {
      console.error('Venue database query failed', error);
      return Response.json({ error: 'Venue data temporarily unavailable' }, {
        status: 503, headers: { ...headers, 'Cache-Control': 'no-store' },
      });
    }
  },
};
