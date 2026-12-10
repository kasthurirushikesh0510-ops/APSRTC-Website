// Bus interior / exterior photos, shown on the seat-selection step.
// Folder: server/data/media/buses/<bus-type>/interior/*.jpg and .../exterior/*.jpg
import fs from 'node:fs';
import path from 'node:path';

// dataset bus type -> photo folder name
const FOLDERS = {
  'AMARAVATHI MULTIAXLE AC': 'amaravathi',
  'INDRA AC': 'indra',
  'PALLEVELUGU': 'pallevelugu', 'ULTRA PALLEVELUGU': 'ultra-pallevelugu',
  'STAR LINER': 'star-liner',
  'METRO EXPRESS': 'metro-express',
  'NIGHT RIDER': 'night-rider',
  'DOLPHIN CRUISE MULTIAXLE': 'dolphin-cruise', 'DOLPHIN CRUISE': 'dolphin-cruise',
  'VENNELA AC SLEEPER': 'vennela',
  'VENNELA SLEEPER AC 2+1': 'vennela',
  'SUPER LUXURY': 'super-luxury',
  'ULTRA DELUXE': 'ultra-deluxe', 'ULTRA DELUXE-TEN': 'ultra-deluxe',
  'EXPRESS': 'express', 'SAPTAGIRI EXPRESS': 'sapthagiri-express',
  'GREEN SAPTAGIRI(2+2 AC EV)': 'green-sapthagiri', 'GREEN SAPTAGIRI(2+2 AC GHAT EV)': 'green-sapthagiri',
  'METRO LUXURY A/C': 'metro-luxury', 'AERO EXPRESS': 'aero-express',
};
export const busPhotoFolder = (type) => FOLDERS[type] || String(type || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const IMG = /\.(jpe?g|png|webp)$/i;
export function busPhotos(mediaDir, type) {
  const folder = busPhotoFolder(type);
  const out = { folder, interior: [], exterior: [] };
  for (const view of ['interior', 'exterior']) {
    const dir = path.join(mediaDir, 'buses', folder, view);
    let files = [];
    try { files = fs.readdirSync(dir).filter((f) => IMG.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })); } catch { continue; }
    out[view] = files.map((f) => {
      let v = '0';
      try { v = Math.round(fs.statSync(path.join(dir, f)).mtimeMs).toString(36); } catch {}
      return { src: `/media/buses/${folder}/${view}/${encodeURIComponent(f)}?v=${v}`, name: f.replace(IMG, '').replace(/^\d+[\s._-]*/, '').replace(/[-_]+/g, ' ') || view };
    });
  }
  out.count = out.interior.length + out.exterior.length;
  return out;
}
