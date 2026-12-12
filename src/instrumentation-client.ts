/**
 * Runs in the browser before the app hydrates (Next.js instrumentation-client).
 *
 * Swaps the commercial-flight icon ('plane-cyan') for a white top-down
 * airliner silhouette. The map registers and recolours that image by id, so
 * the swap happens here, as the image is handed to MapLibre, and OsirisMap.tsx
 * does not need to change. Private, jet and military icons are untouched.
 *
 * Also loads the flight glide, which moves aircraft smoothly between updates.
 */
import * as maplibregl from 'maplibre-gl';
import './lib/flight-glide';

const TARGET_ID = 'plane-cyan';
const SIZE = 56; // drawn at pixelRatio 2, so it shows at 28 CSS px

/** Right half of the airliner outline on a 100 x 100 grid, nose up. */
const HALF: Array<[number, number]> = [
  [50, 2], [53, 8], [54, 16], [54, 38], [94, 64], [94, 71],
  [54, 56], [54, 76], [72, 90], [72, 95], [53, 90], [51, 98],
];

function airlinerImage(): { width: number; height: number; data: Uint8Array } | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const k = SIZE / 100;
  const pts = [...HALF, ...HALF.slice().reverse().map(([x, y]): [number, number] => [100 - x, y])];

  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * k, y * k) : ctx.moveTo(x * k, y * k)));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Engines
  for (const ex of [33, 67]) {
    ctx.beginPath();
    ctx.ellipse(ex * k, 53 * k, 3 * k, 7 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  return { width: SIZE, height: SIZE, data: new Uint8Array(ctx.getImageData(0, 0, SIZE, SIZE).data) };
}

type Patched = { __airlinerIcon?: boolean; addImage: (...a: any[]) => any; updateImage: (...a: any[]) => any };
const proto = maplibregl.Map.prototype as unknown as Patched;

if (!proto.__airlinerIcon) {
  proto.__airlinerIcon = true;
  const addImage = proto.addImage;
  const updateImage = proto.updateImage;

  proto.addImage = function (this: unknown, id: string, image: unknown, options?: object) {
    if (id === TARGET_ID) {
      const plane = airlinerImage();
      if (plane) return addImage.call(this, id, plane, { ...options, pixelRatio: 2 });
    }
    return addImage.call(this, id, image, options);
  };

  proto.updateImage = function (this: unknown, id: string, image: unknown) {
    if (id === TARGET_ID) {
      const plane = airlinerImage();
      if (plane) return updateImage.call(this, id, plane);
    }
    return updateImage.call(this, id, image);
  };
}
