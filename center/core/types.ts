// ชนิดข้อมูลที่ทุกอาณาจักรและ hub ใช้ร่วมกัน
export type Stats = { hp: number; atk: number; def: number; spd: number };
export type Slot = 'weapon' | 'armor' | 'charm';
export type Point = { x: number; y: number };

export type Kingdom = { id: string; name: string; description: string; author: string; core: number; start: string; color?: string; pass?: string; graduation?: string };

export type Item = {
  id: string; name: string; description?: string; icon: number; price: number; level: number;
  kind: 'material' | 'seed' | 'gear' | 'potion';
  slot?: Slot; stats?: Partial<Stats>;          // gear
  grows?: string; minutes?: number; cropRow?: number; // seed
  heal?: number;                                // potion
};

export type Phase = { below: number; action: 'rage' | 'summon'; monster?: string; text?: string };
export type Drop = { item: string; chance: number };
/** ท่าโจมตีของมอนสเตอร์ ใช้วนตามลำดับ แรงเท่าโจมตีธรรมดา rage = ใช้ได้เมื่อเดือดดาลแล้ว */
export type Move = { name: string; fx?: string; sound?: string; rage?: boolean };
export type Monster = Stats & {
  id: string; name: string; level: number; exp: number; gold: number; sprite: string; frame: number;
  anim?: { idle: number; attack: number }; // จำนวนเฟรมในแถวภาพ: ยืนก่อน ต่อด้วยโจมตี ไม่ใส่ = วนทุกเฟรม
  boss?: boolean; drops?: Drop[]; phases?: Phase[]; moves?: Move[];
  sound?: string; fx?: string; // ID ในคลังกลาง library/ เล่นตอนมอนสเตอร์โจมตี
};

export type Npc = { id: string; name: string; sprite: string; lines: string[]; shop?: string[] };

export type Step =
  | { type: 'talk'; npc: string; text?: string }
  | { type: 'kill'; monster: string; count: number }
  | { type: 'collect'; item: string; count: number }
  | { type: 'deliver'; npc: string; item: string; count: number; text?: string }
  | { type: 'harvest'; item: string; count: number }
  | { type: 'craft'; item: string; count: number }
  | { type: 'visit'; map: string };
export type Quest = {
  id: string; name: string; description: string; giver: string; requires?: string | string[]; steps: Step[];
  rewards: { exp: number; gold: number; items?: string[]; skill?: string }; // skill = สกิลที่สอนเมื่อจบเควสต์
};

/** สูตรที่ทำได้ที่วัตถุ station; quest = ใช้ได้เมื่อรับหรือจบเควสต์นั้นแล้ว */
export type Recipe = { id: string; name: string; station: string; inputs: Record<string, number>; output: string; count: number; quest?: string };

export type MapObject = Point & { id: number; type: string; name: string; props: Record<string, string | number | boolean> };
export type GameMap = {
  id: string; name: string; w: number; h: number; levelCap: number;
  blocked: number[]; // 1 = เดินผ่านไม่ได้
  objects: MapObject[]; props: Record<string, string | number | boolean>;
  tiled: any;
  iso?: boolean; // มีฉากมุมเฉียงใน iso/<ชื่อแผนที่>/
};
export type Bundle = {
  kingdom: Kingdom; hash: string; images: string[]; scenes?: string[]; // scenes = ไฟล์ของฉากมุมเฉียง โหลดเมื่อเข้าแผนที่
  items: Item[]; monsters: Monster[]; npcs: Npc[]; quests: Quest[]; maps: GameMap[]; recipes?: Recipe[];
};

export class Content {
  bundles: Bundle[];
  items = new Map<string, Item>(); monsters = new Map<string, Monster>();
  npcs = new Map<string, Npc>(); quests = new Map<string, Quest>(); maps = new Map<string, GameMap>(); recipes = new Map<string, Recipe>();
  constructor(bundles: Bundle[]) {
    this.bundles = bundles;
    for (const b of bundles) {
      for (const v of b.items) this.items.set(v.id, v);
      for (const v of b.monsters) this.monsters.set(v.id, v);
      for (const v of b.npcs) this.npcs.set(v.id, v);
      for (const v of b.quests) this.quests.set(v.id, v);
      for (const v of b.maps) this.maps.set(v.id, v);
      for (const v of b.recipes ?? []) this.recipes.set(v.id, v);
    }
  }
}
export const kingdomOf = (id: string) => id.split(':')[0];
