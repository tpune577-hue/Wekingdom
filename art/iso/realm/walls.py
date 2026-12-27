"""ความสูงของผนังแต่ละช่อง: สูงเต็มที่เฉพาะที่ไม่บังพื้นข้างหลัง นอกนั้นเตี้ยแค่ขอบ"""
from plan import *
cells, FULL = {}, dict(cave=2.1, dungeon=2.6, academy=3.0, throne=3.4).get(THEME, 2.6)
if INDOOR:
    yy, xx = np.mgrid[0:h, 0:w]; edge = (xx < 2) | (yy < 2) | (xx > w - 3) | (yy > h - 3)
    solid = ~reach & edge if THEME == 'cave' else ~FLOOR             # ถ้ำ: หินที่วางเรียงตามขอบแผนที่กลายเป็นผนัง
    s = np.pad(solid, 3, constant_values=True); op = ~s
    if THEME == 'cave':
        for o in objs:
            if o['type'] == 'portal' and o['ty'] == 0: s[:3, o['tx'] + 2:o['tx'] + 5] = False      # ปากทางออก
    for y in range(s.shape[0]):
        for x in range(s.shape[1]):
            r = 2 if THEME == 'cave' else 1
            if not s[y, x] or not op[max(0, y - r):y + r + 1, max(0, x - r):x + r + 1].any(): continue
            k = next((k for k in range(1, 7) if y - k >= 0 and x - k >= 0 and (op[y - k, x - k] or op[y - k, x - k + 1] or op[y - k + 1, x - k])), 9)      # พื้นช่องแรกข้างหลังตามแนวสายตา
            cells[(x - 3, y - 3)] = min(FULL, max(.34, (k - 1) * .82 - .1))
