import { NextResponse } from 'next/server';
import sharp from 'sharp';
import { GRID_STEP, TILE, gridPoints, renderTileRGBA } from '@/lib/temperature-field';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * OSIRIS — Temperature layer tiles: /api/temperature/tile?z=&x=&y=
 *
 * A coloured 256 px PNG of current 2 m air temperature. The data is one global
 * 5° grid from Open-Meteo (free, no key), fetched once and shared by every tile
 * for TTL_MS. The grid size is fixed, so no request can make the server fetch
 * more than the one grid.
 */

const TTL_MS = 3 * 60 * 60 * 1000;
const BATCH = 100; // coordinates per Open-Meteo request
const CONCURRENCY = 4;
const FETCH_TIMEOUT = 15_000;
const MAX_Z = 8;

type Cached = { values: Float32Array; at: number };
let cached: Cached | null = null;
let inflight: Promise<Cached> | null = null;

type OmResult = { current?: { temperature_2m?: number | null } };

async function fetchBatch(points: { lat: number; lng: number }[]): Promise<number[]> {
  const lat = points.map(p => p.lat).join(',');
  const lng = points.map(p => p.lng).join(',');
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m`;
  const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT) });
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
  const body = (await res.json()) as OmResult | OmResult[];
  const list = Array.isArray(body) ? body : [body];
  return points.map((_, i) => {
    const v = list[i]?.current?.temperature_2m;
    return typeof v === 'number' && Number.isFinite(v) ? v : NaN;
  });
}

async function build(): Promise<Cached> {
  const points = gridPoints(GRID_STEP);
  const values = new Float32Array(points.length).fill(NaN);
  const batches: number[][] = [];
  for (let i = 0; i < points.length; i += BATCH) batches.push([i, Math.min(points.length, i + BATCH)]);

  let next = 0;
  const worker = async () => {
    while (next < batches.length) {
      const [from, to] = batches[next++];
      try {
        const temps = await fetchBatch(points.slice(from, to));
        values.set(temps, from);
      } catch {
        /* leave this batch missing; sample() works around gaps */
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  if (!values.some(Number.isFinite)) throw new Error('No temperature data');
  return { values, at: Date.now() };
}

/** Fresh grid if we have one; else fetch (once, however many tiles ask); else the stale one. */
async function getGrid(): Promise<Cached> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached;
  inflight ??= build()
    .then(g => (cached = g))
    .finally(() => { inflight = null; });
  try {
    return await inflight;
  } catch (e) {
    if (cached) return cached;
    throw e;
  }
}

function int(raw: string | null): number | null {
  return raw !== null && /^\d{1,3}$/.test(raw) ? Number(raw) : null;
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const z = int(q.get('z'));
  const x = int(q.get('x'));
  const y = int(q.get('y'));
  if (z === null || x === null || y === null || z > MAX_Z || x >= 2 ** z || y >= 2 ** z) {
    return NextResponse.json({ error: 'Bad tile' }, { status: 400 });
  }
  try {
    const { values, at } = await getGrid();
    const rgba = renderTileRGBA(values, z, x, y);
    const png = await sharp(Buffer.from(rgba.buffer, rgba.byteOffset, rgba.byteLength), {
      raw: { width: TILE, height: TILE, channels: 4 },
    }).png({ compressionLevel: 6 }).toBuffer();
    return new NextResponse(new Uint8Array(png), {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600',
        'X-Temperature-Updated': new Date(at).toISOString(),
      },
    });
  } catch (error) {
    console.error('[OSIRIS] temperature tile error:', error);
    return NextResponse.json({ error: 'Temperature data unavailable' }, { status: 503 });
  }
}
