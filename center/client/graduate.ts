// จบด่านเริ่มเกม → หน้าฉลอง พร้อมทางไปสร้างอาณาจักรของตัวเอง (repo บน GitHub → ให้ Claude ทำ → ส่งเข้าเกม)
import { HEROES } from './assets.ts';
import { S } from './state.ts';
import { h } from './ui.ts';

const CENTER = 'https://github.com/tpune577-hue/Wekingdom', ID = /^[a-z][a-z0-9-]{1,19}$/;
const quest = () => S.content.bundles[0].kingdom.graduation;
/** จบด่านเริ่มเกมของอาณาจักรแรกแล้วหรือยัง */
export const graduated = () => { const q = quest(); return !!q && !!S.me?.done.includes(q); };
export const dialogOpen = () => !!document.querySelector('dialog[open]');

const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* โหมดส่วนตัว */ } } };
let timer = 0;
/** เรียกทุกครั้งที่ข้อมูลตัวละครเปลี่ยน เปิดเองครั้งเดียวต่อตัวละคร */
export function checkGraduation() {
  const key = `realm:graduated:${S.id}`; if (timer || !graduated() || store.get(key)) return;
  const show = () => { if (S.battle) { timer = window.setTimeout(show, 1000); return; } timer = 0; store.set(key, '1'); openGraduation(); };
  timer = window.setTimeout(show, 1400); // ให้ได้อ่านคำพูดผู้เฒ่าก่อน
}

async function copy(text: string, b: HTMLButtonElement) {
  const label = b.dataset.label ??= b.textContent!;
  try { await navigator.clipboard.writeText(text); b.textContent = 'คัดลอกแล้ว'; }
  catch { // บางหน้าไม่ให้เขียนคลิปบอร์ด: เลือกข้อความไว้ให้กดคัดลอกเอง
    const box = b.closest('li')!.querySelector('textarea')!; box.closest('details')?.setAttribute('open', ''); box.focus(); box.select(); b.textContent = 'กดคัดลอกจากช่องด้านล่าง';
  }
  setTimeout(() => { b.textContent = label; }, 2500);
}

export function openGraduation() {
  document.getElementById('grad')?.remove();
  const me = S.me!, key = `realm:mine:${S.id}`, saved = JSON.parse(store.get(key) ?? 'null') as { name: string; id: string } | null;
  const guess = (S.account ?? '').toLowerCase().replace(/^[^a-z]+/, '').slice(0, 20);
  const name = h('input', { id: 'kname', maxlength: 40, autocomplete: 'off', placeholder: 'เช่น ทุ่งขอนแก่น', value: saved?.name ?? '' });
  const id = h('input', { id: 'kid', maxlength: 20, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', 'aria-describedby': 'kidmsg', placeholder: 'เช่น kaen', value: saved?.id ?? (ID.test(guess) ? guess : '') });
  const msg = h('p', { id: 'kidmsg', class: 'hint', role: 'status' });
  const link = (text: string) => h('a', { class: 'btn', target: '_blank', rel: 'noopener' }, text);
  const text = (label: string, rows: number) => h('textarea', { readonly: true, rows, 'aria-label': label });
  const make = link('สร้าง repo บน GitHub'), send = h('a', { class: 'btn', target: '_blank', rel: 'noopener', href: `${CENTER}/edit/main/center/realm.json` }, 'เปิด realm.json');
  const prompt = text('คำสั่งสำหรับ Claude', 7), line = text('บรรทัดที่ใช้ลงทะเบียน', 3);
  const copyPrompt = h('button', { type: 'button', class: 'primary', onclick: () => copy(prompt.value, copyPrompt) }, 'คัดลอกคำสั่ง'), copyLine = h('button', { type: 'button', onclick: () => copy(line.value, copyLine) }, 'คัดลอกบรรทัดลงทะเบียน');
  const steps = h('ol', { class: 'steps' },
    h('li', {}, h('b', {}, 'สร้างบ้านให้อาณาจักร'), h('p', {}, 'กดแล้วเลือก Public และปล่อยให้ repo ว่างไว้'), h('div', { class: 'acts' }, make)),
    h('li', {}, h('b', {}, 'ให้ Claude Code ช่วยสร้าง'), h('p', {}, 'วางคำสั่งนี้ แล้วเล่าโลกที่อยากได้ให้ Claude ฟัง'), h('div', { class: 'acts' }, copyPrompt, h('a', { class: 'btn', target: '_blank', rel: 'noopener', href: 'https://claude.ai/code' }, 'เปิด Claude Code')), h('details', {}, h('summary', {}, 'ดูคำสั่ง'), prompt)),
    h('li', {}, h('b', {}, 'ส่งเข้าเกม'), h('p', {}, 'ทำเสร็จแล้ววางบรรทัดนี้ต่อจากรายการสุดท้าย แล้วเปิด Pull request ให้เจ้าของเกมรวม'), h('div', { class: 'acts' }, copyLine, send), h('details', {}, h('summary', {}, 'ดูบรรทัด'), line)));
  const update = () => {
    const kid = id.value.trim(), kname = name.value.trim(), taken = S.content.bundles.some((b) => b.kingdom.id === kid), ok = ID.test(kid) && !taken;
    msg.textContent = !kid ? 'ใช้ a-z 0-9 และ - ยาว 2–20 ตัว' : taken ? 'ID นี้อยู่ในเกมแล้ว ถ้าเป็นของคุณ ข้ามไปได้จากประตู' : ok ? 'ใช้ได้' : 'ขึ้นต้นด้วย a-z แล้วใช้ a-z 0-9 - รวม 2–20 ตัว';
    msg.classList.toggle('bad', !!kid && !ok); id.setAttribute('aria-invalid', String(!!kid && !ok));
    steps.classList.toggle('wait', !ok); steps.inert = !ok;
    const repo = `https://github.com/${S.account ?? '<บัญชี GitHub ของฉัน>'}/${kid}`;
    make.href = `https://github.com/new?${new URLSearchParams({ name: kid, description: `อาณาจักร${kname || kid} ในแดนตะเกียง`, visibility: 'public' })}`;
    prompt.value = `ช่วยสร้างอาณาจักรของฉันในเกมแดนตะเกียง ทำตามคู่มือนี้:\nhttps://raw.githubusercontent.com/tpune577-hue/Wekingdom/main/KINGDOM_GUIDE.md\n\n- ชื่ออาณาจักร: ${kname || '(ช่วยเสนอให้หน่อย)'}\n- ID: ${kid}\n- ชื่อผู้สร้างที่จะโชว์ในเกม: ${me.name}\n- repo ของฉัน (สร้างไว้แล้ว ยังว่าง): ${repo}\n- ธีม NPC มอนสเตอร์ และของเด่น: ถามฉันก่อนเริ่มทำ`;
    line.value = `,\n    { "id": "${kid}", "repo": "${repo}" }`;
    if (kid || kname) store.set(key, JSON.stringify({ name: kname, id: kid }));
  };
  for (const i of [name, id]) i.addEventListener('input', update);
  const close = () => d.close();
  const d = h('dialog', { id: 'grad', 'aria-labelledby': 'gradh' },
    h('div', { class: 'pass' }, h('span', { class: 'face', style: `background-image:url("${HEROES[me.look]}")`, 'aria-hidden': 'true' }), h('div', {}, h('span', {}, 'บัตรประจำตัวทองแดง'), h('b', {}, me.name), h('span', {}, `เลเวล ${me.level}  ออกให้ที่${S.content.bundles[0].kingdom.name}`))),
    h('h2', { id: 'gradh' }, 'จบบทฝึกหัดแล้ว ไปสร้างอาณาจักรของคุณกัน'),
    h('p', {}, 'ประตูข้ามอาณาจักรเปิดให้คุณแล้ว และโลกใบต่อไปเป็นของคุณเอง'),
    h('div', { class: 'fields' }, h('label', { for: 'kname' }, 'ชื่ออาณาจักร'), name, h('label', { for: 'kid' }, 'ID ภาษาอังกฤษ'), id, msg), steps,
    h('footer', {}, h('span', {}, 'เปิดหน้านี้ได้อีกจากประตูข้ามอาณาจักร'), h('button', { type: 'button', onclick: close }, 'ปิด')));
  d.addEventListener('close', () => d.remove()); update(); document.body.append(d); d.showModal(); d.scrollTop = 0;
}
