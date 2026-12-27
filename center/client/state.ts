// สถานะร่วมของ client: ข้อมูลล่าสุดจาก hub + ตัวส่งข้อความ
import type { Battle } from '../core/battle.ts';
import type { Char, Plot, QuestView } from '../core/hub.ts';
import type { Content, Stats } from '../core/types.ts';
import type { Net } from './net.ts';
export const S = {
  content: null as unknown as Content, net: null as unknown as Net,
  account: null as string | null, // ชื่อผู้ใช้ GitHub
  id: '', timeScale: 1, skew: 0, // เวลา hub − เวลาเครื่อง
  me: null as Char | null, stats: null as Stats | null, quests: [] as QuestView[],
  plots: {} as Record<string, Plot>, gathered: {} as Record<string, number>, battle: null as Battle | null, deadline: 0,
};
export const hubNow = () => Date.now() + S.skew;
export const itemName = (id: string) => S.content.items.get(id)?.name ?? id;
