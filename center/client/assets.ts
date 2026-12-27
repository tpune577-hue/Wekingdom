import type Phaser from 'phaser';
import { Content, type Bundle } from '../core/types.ts';
import { S } from './state.ts';
import hero0 from './assets/hero0.png'; import hero1 from './assets/hero1.png'; import hero2 from './assets/hero2.png'; import hero3 from './assets/hero3.png';
import atk0 from './assets/hero0-atk.png'; import atk1 from './assets/hero1-atk.png'; import atk2 from './assets/hero2-atk.png'; import atk3 from './assets/hero3-atk.png';
export const HEROES = [hero0, hero1, hero2, hero3], SWINGS = [atk0, atk1, atk2, atk3];
/** แถวในภาพ LPC ของทิศ ลง ซ้าย ขวา ขึ้น */
export const ROW = [2, 1, 3, 0];

let resolveUrl = (kid: string, file: string) => `/content/${kid}/${file}`;
export async function loadContent(embedded?: { bundles: Bundle[]; images: Record<string, string> }) {
  if (embedded) { resolveUrl = (k, f) => embedded.images[`${k}/${f}`]; S.content = new Content(embedded.bundles); return; }
  const get = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Error(`โหลด ${u} ไม่ได้`); return r.json(); };
  const idx = await get('/content/index.json');
  S.content = new Content(await Promise.all(idx.kingdoms.map((k: { id: string }) => get(`/content/${k.id}/bundle.json`))));
}
export const imageUrl = (kid: string, file: string) => resolveUrl(kid, file);
const image = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('โหลดภาพไม่ได้')); i.src = src; });

/** โหลดภาพเฉพาะอาณาจักรที่กำลังเข้า; key ของ texture = "<kid>/<path>" */
export async function loadKingdomArt(game: Phaser.Game, kid: string) {
  const b = S.content.bundles.find((x) => x.kingdom.id === kid)!, frames = new Map<string, [number, number]>([['images/items.png', [32, 32]], ['images/crops.png', [32, 32]]]);
  for (const n of b.npcs) frames.set(`images/${n.sprite}`, [32, 48]);
  for (const m of b.monsters) frames.set(`images/${m.sprite}`, [m.frame, m.frame]);
  await Promise.all(b.images.map(async (f) => {
    const key = `${kid}/${f}`; if (game.textures.exists(key)) return;
    const im = await image(resolveUrl(kid, f)); if (game.textures.exists(key)) return;
    const fr = frames.get(f); if (fr) { const lpc = fr[1] === 48 && im.width === 576; game.textures.addSpriteSheet(key, im, { frameWidth: lpc ? 64 : fr[0], frameHeight: lpc ? 64 : fr[1] }); } else game.textures.addImage(key, im);
  }));
}
export async function loadHeroes(game: Phaser.Game) {
  await Promise.all(HEROES.map(async (u, i) => { const [a, b] = await Promise.all([image(u), image(SWINGS[i])]); game.textures.addSpriteSheet(`hero${i}`, a, { frameWidth: 64, frameHeight: 64 }); game.textures.addSpriteSheet(`swing${i}`, b, { frameWidth: 128, frameHeight: 128 }); }));
}
