const endpoint = '/api/preview/vietmap-routes';

function validPoint(point) {
  return point && Number.isFinite(point.lat) && Number.isFinite(point.lng)
    && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180;
}

async function readBody(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 12_000) throw new Error('Request too large');
  }
  return JSON.parse(body);
}

function decodePolyline(encoded) {
  if (typeof encoded !== 'string' || !encoded) return [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const coordinates = [];
  function delta() {
    let result = 0;
    for (let shift = 0; shift <= 30 && index < encoded.length; shift += 5) {
      const byte = encoded.charCodeAt(index++) - 63;
      if (byte < 0 || byte > 63) break;
      result |= (byte & 31) << shift;
      if (byte < 32) return result & 1 ? ~(result >>> 1) : result >>> 1;
    }
    throw new Error('Invalid route geometry');
  }
  while (index < encoded.length) {
    lat += delta();
    lng += delta();
    if (!validPoint({ lat: lat / 1e5, lng: lng / 1e5 })) throw new Error('Invalid route coordinate');
    coordinates.push([lng / 1e5, lat / 1e5]);
  }
  return coordinates;
}

function safeDecodePolyline(encoded) {
  try {
    return decodePolyline(encoded);
  } catch {
    return [];
  }
}

async function route(key, origin, destination) {
  if (origin.lat === destination.lat && origin.lng === destination.lng) {
    return { distanceMeters: 0, durationMillis: 0, coordinates: [] };
  }
  const query = new URLSearchParams({ apikey: key, vehicle: 'car' });
  query.append('point', `${origin.lat},${origin.lng}`);
  query.append('point', `${destination.lat},${destination.lng}`);
  const response = await fetch(`https://maps.vietmap.vn/api/route/v4?${query}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return null;
  const { paths } = await response.json();
  const path = paths?.[0];
  if (!path || !Number.isFinite(path.distance) || path.distance < 0
    || !Number.isFinite(path.time) || path.time < 0) return null;
  return {
    distanceMeters: path.distance,
    durationMillis: path.time,
    coordinates: safeDecodePolyline(path.points),
  };
}

export function vietmapPreview(key) {
  let activeRequests = 0;
  const maxConcurrent = 3;

  function register(server) {
    server.middlewares.use(async (req, res, next) => {
      if (req.url !== endpoint) return next();

      function send(status, payload) {
        res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(payload));
      }

      if (req.method === 'GET') return send(200, { available: Boolean(key) });
      if (req.method !== 'POST') return send(405, {});
      const validHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(req.headers.host ?? '');
      const sameOrigin = req.headers.origin === `http://${req.headers.host}`;
      if (!validHost || !sameOrigin || !req.headers['content-type']?.startsWith('application/json')) return send(403, {});
      if (!key) return send(503, {});
      if (activeRequests >= maxConcurrent) return send(429, {});

      activeRequests += 1;
      try {
        const { origins, destination } = await readBody(req);
        if (!validPoint(destination) || !Array.isArray(origins) || origins.length < 1 || origins.length > 10
          || !origins.every((origin) => validPoint(origin) && typeof origin.id === 'string')
          || new Set(origins.map(({ id }) => id)).size !== origins.length) {
          return send(400, {});
        }
        const results = await Promise.all(origins.map(async (origin) => {
          const metrics = await route(key, origin, destination).catch(() => null);
          return { id: origin.id, metrics };
        }));
        return send(200, { results });
      } catch {
        return send(400, {});
      } finally {
        activeRequests -= 1;
      }
    });
  }

  return { name: 'midspot-vietmap-preview', configureServer: register, configurePreviewServer: register };
}
