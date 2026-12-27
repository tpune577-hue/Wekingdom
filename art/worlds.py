def kingdom(kid, ts, props, people, monsters, icon, crop, bgs):
    global PROPS, PIMG
    d = f'{OUT}/{kid}'; [os.makedirs(f'{d}/{x}', exist_ok=True) for x in ('images/props', 'maps')]
    PROPS = list(props); PIMG = props; ts.save(f'{d}/images/tileset.png')
    for n, b in props.items(): b.save(f'{d}/images/props/{n}.png')
    for n, b in {**people, **monsters}.items(): b.save(f'{d}/images/{n}.png')
    icon.save(f'{d}/images/items.png'); crop.save(f'{d}/images/crops.png')
    for n, b in bgs.items(): b.save(f'{d}/images/{n}.png', optimize=True)
    return d
seg = lambda pts, r: (lambda x, y: np.min([np.hypot(x-(a[0]+np.clip(((x-a[0])*(b[0]-a[0])+(y-a[1])*(b[1]-a[1]))/max(1e-6, (b[0]-a[0])**2+(b[1]-a[1])**2), 0, 1)*(b[0]-a[0])), y-(a[1]+np.clip(((x-a[0])*(b[0]-a[0])+(y-a[1])*(b[1]-a[1]))/max(1e-6, (b[0]-a[0])**2+(b[1]-a[1])**2), 0, 1)*(b[1]-a[1]))) for a, b in zip(pts, pts[1:])], axis=0) < r)

# ================= ทุ่งตะเกียง =================
tprops = dict(oak=tree('leaf', 3), oak2=tree('leaf', 21, 88, 116), autumn=tree('autumn', 8), house=house('cloth', 'roof', 4), lamp=lamp(), gate=gate('stone', 'teal'), crate=crate(), barrel=barrel(), fence=fence(), bush=bush('leaf', 5), rock=rock('stone', 6), well=well(), furnace=furnace(), bench=workbench())
d = kingdom('tune', tileset('dirt', 'grass', 'water', 'stone', 11, ('red', 'bone')), tprops,
  dict(somchai=person('gold', 'straw', 'red'), malee=person('red', 'long', 'bone'), elder=person('violet', 'beard', 'gold', 'bone'), krit=person('slate', 'beard', 'gold', 'autumn')), dict(slime=slime('lime'), boar=boar(), copper_node=orenode('autumn', 4)),
  icons([bag('gold'), wheat, bag('red'), fruit('red'), gel('lime'), tusk, sword('slate'), armor('wood'), charm('gold'), potion('red'), sword('gold'), herb('gold'), bag('leaf'), sprout, ore('autumn'), ingot('autumn'), idcard('autumn')]),
  crops([('gold', 'ear'), ('red', 'round'), ('gold', 'sprout')]), dict(battle=backdrop('5b5138 b99a5e', '8d7a4d 6c6440 4b4d33 32372a', 'grass', 'ffb45a', 5, 'round', (92, 318))))
m = Map(38, 26, 'หมู่บ้านทุ่งตะเกียง', dict(ambient='#918b6e', haze='#d9b26a', battleBg='battle.png', levelCap=30), 'tune'); m.hi[:] = True
m.hi &= ~(lambda y, x: seg([(-1, 14), (9, 14), (15, 13), (24, 14), (39, 14)], 1.35)(x, y) | seg([(15, 13), (15, 8)], 1.1)(x, y) | seg([(24, 14), (25, 22), (30, 22)], 1.1)(x, y) | seg([(25, 22), (25, 28)], 1.1)(x, y) | seg([(9, 14), (8, 8)], 1.1)(x, y) | (np.hypot((x-19.5)/4.2, (y-13)/2.9) < 1))(*np.mgrid[0:27, 0:39])
m.area(m.wa, lambda x, y: np.hypot((x-31.5)/4.2, (y-6)/2.7) < 1)
m.put('house', 8, 7); m.put('house', 15, 7, True); m.put('gate', 20, 9); m.put('well', 22, 16); m.scatter(3, .16)
for y in range(18, 23):
    for x in range(4, 13):
        if y in (19, 21) and 5 <= x <= 11 and x != 8: m.o('plot', '', x, y); m.dec[y, x] = G(11, 6)
        elif y in (18, 22) or x in (4, 12):
            if not (y == 18 and x == 8) and y != 22 and x not in (4, 12): m.put('fence', x, y)
for x, y in ((12, 12), (24, 12), (3, 12), (33, 16), (13, 19), (27, 20)): m.put('lamp', x, y); m.o('light', '', x, y-1, color='#ffb45a', radius=4.6, flicker=True)
for x, y in ((6, 5), (10, 5), (13, 5), (17, 5)): m.o('light', '', x, y, color='#ff9c48', radius=2.4)
m.o('light', '', 20, 7, color='#62d8b8', radius=3.6, flicker=True)
for x, y, n in ((27, 4, 'oak'), (3, 9, 'autumn'), (29, 11, 'oak2'), (36, 10, 'autumn'), (16, 20, 'oak'), (20, 22, 'autumn'), (35, 21, 'oak'), (24, 5, 'oak2')): m.put(n, x, y)
for x, y, n in ((11, 9, 'crate'), (12, 9, 'barrel'), (18, 7, 'barrel'), (28, 9, 'rock'), (18, 17, 'bush'), (32, 12, 'bush'), (2, 17, 'bush'), (15, 23, 'bush')): m.put(n, x, y)
border(m, ['oak', 'oak2', 'autumn'], 4, lambda x, y: 11 <= y <= 19 and (x < 2 or x > 35) or (y > 22 and 21 < x < 29))
m.o('spawn', 'start', 19, 13); m.o('spawn', 'east', 35, 14); m.o('worldgate', '', 20, 9); m.o('portal', '', 37, 14, to='tune:field', spawn='west')
m.o('npc', 'tune:somchai', 9, 17); m.o('npc', 'tune:malee', 14, 10); m.o('npc', 'tune:elder', 22, 12); m.o('sign', '', 34, 13, text='ทุ่งสไลม์อยู่ทางตะวันออก ไปกันหลายคนสนุกกว่า')
m.put('furnace', 28, 17); m.o('station', 'furnace', 28, 17, title='เตาหลอม'); m.o('light', '', 28, 17, color='#ff8a3c', radius=3.6, flicker=True); m.put('bench', 31, 17); m.o('station', 'workbench', 31, 17, title='โต๊ะช่าง')
m.o('npc', 'tune:krit', 29, 19); m.o('spawn', 'south', 25, 23); m.o('portal', '', 25, 25, to='tune:mine', spawn='north'); m.o('sign', '', 27, 23, text='ทางใต้คือเหมืองทองแดงเก่า ใครขุดก็ได้แร่ของตัวเอง ไม่ต้องแย่งกัน')
m.o('gather', '', 30, 23, item='tune:sun_herb', minutes=10); m.o('gather', '', 26, 8, item='tune:sun_herb', minutes=10)
m.save(d+'/maps/town.tmj')
m = Map(34, 24, 'ทุ่งสไลม์', dict(ambient='#868465', haze='#c9a765', battleBg='battle.png', levelCap=8), 'tune'); m.hi[:] = True
m.hi &= ~(lambda y, x: seg([(-1, 12), (8, 12), (14, 10), (21, 13), (27, 9)], 1.3)(x, y) | seg([(14, 10), (13, 19)], 1.1)(x, y))(*np.mgrid[0:25, 0:35])
m.area(m.wa, lambda x, y: np.hypot((x-22)/4.6, (y-19)/2.3) < 1); m.scatter(8, .24)
for x, y in ((5, 10), (17, 9), (27, 7)): m.put('lamp', x, y); m.o('light', '', x, y-1, color='#ffb45a', radius=4.4, flicker=True)
for x, y, n in ((9, 6, 'oak'), (19, 5, 'autumn'), (24, 6, 'oak2'), (8, 17, 'autumn'), (17, 16, 'oak2'), (29, 15, 'oak'), (4, 6, 'oak2'), (30, 6, 'autumn')): m.put(n, x, y)
for x, y, n in ((11, 8, 'rock'), (26, 14, 'rock'), (6, 14, 'bush'), (15, 13, 'bush'), (23, 9, 'bush'), (10, 20, 'bush')): m.put(n, x, y)
border(m, ['oak', 'oak2', 'autumn'], 9, lambda x, y: 9 <= y <= 17 and x < 2)
m.o('spawn', 'west', 2, 12); m.o('portal', '', 0, 12, to='tune:town', spawn='east')
for x, y, c in ((10, 14, 2), (14, 6, 2), (20, 11, 2), (12, 18, 2), (24, 12, 1)): m.o('monster', 'tune:slime', x, y, count=c)
m.o('monster', 'tune:boar', 27, 10); m.o('monster', 'tune:boar', 27, 18); m.o('gather', '', 21, 8, item='tune:sun_herb', minutes=10)
m.save(d+'/maps/field.tmj')
m = Map(26, 18, 'เหมืองทองแดงเก่า', dict(ambient='#6c6455', haze='#b98a5a', battleBg='battle.png', levelCap=8), 'tune')
m.hi |= (lambda y, x: (np.hypot((x-4)/4, (y-15)/3) < 1) | (np.hypot((x-22)/4.5, (y-3)/2.6) < 1))(*np.mgrid[0:19, 0:27]); m.scatter(6, .2)
for x, y in ((9, 3), (6, 9), (19, 10), (13, 15)): m.put('lamp', x, y); m.o('light', '', x, y-1, color='#ffab52', radius=4.6, flicker=True)
for x, y, n in ((3, 4, 'rock'), (17, 4, 'rock'), (22, 13, 'rock'), (8, 14, 'rock'), (15, 3, 'crate'), (16, 3, 'barrel'), (3, 15, 'bush'), (21, 4, 'bush')): m.put(n, x, y)
border(m, ['rock', 'rock', 'oak2'], 3, lambda x, y: y < 3 and 9 < x < 15)
m.o('spawn', 'north', 12, 2); m.o('portal', '', 12, 0, to='tune:town', spawn='south')
for x, y in ((5, 6), (9, 11), (13, 7), (16, 12), (20, 8), (18, 15), (6, 12), (22, 10)): m.o('gather', '', x, y, item='tune:copper_ore', minutes=5, verb='ขุด', image='copper_node.png'); m.o('light', '', x, y, color='#d98a4a', radius=1.6)
m.save(d+'/maps/mine.tmj')
dump(d+'/kingdom.json', dict(graduation='tune:copper_card', id='tune', name='ทุ่งตะเกียง', description='หมู่บ้านชาวไร่ที่จุดตะเกียงรอคนกลับบ้าน', author='เจ้าของอาณาจักร', core=1, start='tune:town', color='#d9923b', **{'pass': 'tune:copper_card'}))
I = lambda id, name, icon, price, level, kind, **k: dict(id=id, name=name, icon=icon, price=price, level=level, kind=kind, **k)
dump(d+'/items/items.json', [
  I('tune:wheat_seed', 'เมล็ดข้าวสาลีทอง', 0, 6, 1, 'seed', grows='tune:wheat', minutes=5, cropRow=0), I('tune:wheat', 'ข้าวสาลีทอง', 1, 9, 1, 'material'),
  I('tune:berry_seed', 'เมล็ดเบอร์รีแดง', 2, 14, 1, 'seed', grows='tune:berry', minutes=15, cropRow=1), I('tune:berry', 'เบอร์รีแดง', 3, 20, 1, 'material'),
  I('tune:slime_gel', 'เมือกสไลม์', 4, 5, 1, 'material'), I('tune:boar_tusk', 'เขี้ยวหมูป่า', 5, 18, 2, 'material'),
  I('tune:iron_sword', 'ดาบเหล็กชาวไร่', 6, 45, 1, 'gear', slot='weapon', stats=dict(atk=7)), I('tune:leather', 'เกราะหนังหมูป่า', 7, 60, 2, 'gear', slot='armor', stats={'def': 5, 'hp': 20}),
  I('tune:lantern_charm', 'จี้ตะเกียง', 8, 40, 1, 'gear', slot='charm', stats=dict(hp=25, spd=1), description='ของที่ระลึกจากผู้เฒ่า'), I('tune:potion', 'ยาเบอร์รี', 9, 15, 1, 'potion', heal=55),
  I('tune:fire_sword', 'ดาบเปลวตะวัน', 10, 120, 5, 'gear', slot='weapon', stats=dict(atk=13, spd=1)), I('tune:sun_herb', 'ดอกตะวันฉาย', 11, 12, 1, 'material'),
  I('tune:bean_seed', 'ถั่วเขียว', 12, 5, 1, 'seed', grows='tune:bean_sprout', minutes=1440, cropRow=2), I('tune:bean_sprout', 'ถั่วงอก', 13, 14, 1, 'material'),
  I('tune:copper_ore', 'แร่ทองแดง', 14, 6, 1, 'material', description='ถลุงที่เตาหลอมได้'), I('tune:copper_bar', 'แท่งทองแดง', 15, 24, 1, 'material'),
  I('tune:copper_card', 'บัตรประจำตัวทองแดง', 16, 0, 1, 'material', description='ใช้ผ่านประตูไปอาณาจักรอื่น')])
dump(d+'/recipes/recipes.json', [
  dict(id='tune:smelt_copper', name='ถลุงแท่งทองแดง', station='furnace', inputs={'tune:copper_ore': 3}, output='tune:copper_bar', count=1),
  dict(id='tune:make_card', name='ทำบัตรประจำตัวทองแดง', station='workbench', inputs={'tune:copper_bar': 2}, output='tune:copper_card', count=1, quest='tune:copper_card')])
dump(d+'/monsters/monsters.json', [
  dict(id='tune:slime', name='สไลม์ทุ่ง', level=1, hp=28, atk=8, **{'def': 1}, spd=7, exp=10, gold=8, sprite='slime.png', frame=64, drops=[dict(item='tune:slime_gel', chance=.8)]),
  dict(id='tune:boar', name='หมูป่าหลังดำ', level=3, hp=70, atk=15, **{'def': 7}, spd=13, exp=30, gold=22, sprite='boar.png', frame=64, drops=[dict(item='tune:boar_tusk', chance=.6)], phases=[dict(below=.4, action='rage', text='หมูป่าตะกุยดิน มันโกรธแล้ว!')])])
dump(d+'/npcs/npcs.json', [
  dict(id='tune:somchai', name='ลุงสมชาย', sprite='somchai.png', lines=['ดินดีต้องรดน้ำ เพื่อนดีต้องมาช่วยรด', 'เลือกเมล็ดในกระเป๋า แล้วกดที่แปลงดินได้เลย']),
  dict(id='tune:malee', name='มะลิ', sprite='malee.png', lines=['แวะดูของก่อนได้นะ ผลผลิตก็รับซื้อ'], shop=['tune:bean_seed', 'tune:wheat_seed', 'tune:berry_seed', 'tune:potion', 'tune:iron_sword', 'tune:leather']),
  dict(id='tune:elder', name='ผู้เฒ่าแสง', sprite='elder.png', lines=['ประตูหินพาไปได้ทุกอาณาจักร แต่ต้องมีบัตรประจำตัวทองแดงก่อน', 'ช่วยงานลุงสมชายกับช่างกริชให้ครบ แล้วกลับมาหาข้า']),
  dict(id='tune:krit', name='ช่างกริช', sprite='krit.png', lines=['แร่ 3 ก้อนถลุงได้ 1 แท่ง เตาอยู่ข้างหลังนี่เอง'])])
dump(d+'/quests/quests.json', [
  dict(id='tune:sprout', name='1. เพาะถั่วงอก', description='ซื้อถั่วเขียวจากมะลิ ปลูกลงแปลง แล้วกลับมาเก็บเมื่อครบ 1 วัน', giver='tune:somchai', steps=[dict(type='collect', item='tune:bean_seed', count=1), dict(type='harvest', item='tune:bean_sprout', count=2), dict(type='talk', npc='tune:somchai', text='งอกอวบเชียว มือปลูกผักของแท้')], rewards=dict(exp=60, gold=40, items=['tune:berry_seed'])),
  dict(id='tune:slime_hunt', name='2. ล่าสไลม์ 10 ตัว', description='สไลม์เต็มทุ่งตะวันออก ชวนเพื่อนไปช่วยกันได้ นับให้ทุกคนในตี้', giver='tune:somchai', steps=[dict(type='kill', monster='tune:slime', count=10), dict(type='talk', npc='tune:somchai', text='ทุ่งโล่งขึ้นเยอะ ขอบใจมาก')], rewards=dict(exp=100, gold=80, items=['tune:potion', 'tune:potion'])),
  dict(id='tune:mine_copper', name='3. ขุดแร่ทองแดง', description='เหมืองเก่าอยู่ใต้หมู่บ้าน ขุดมาให้ครบ 6 ก้อน', giver='tune:krit', steps=[dict(type='collect', item='tune:copper_ore', count=6), dict(type='talk', npc='tune:krit', text='แร่ดีทั้งนั้น เก็บไว้ถลุงเองได้เลย')], rewards=dict(exp=50, gold=30)),
  dict(id='tune:smelt_copper', name='4. ถลุงแท่งทองแดง', description='เอาแร่ใส่เตาหลอมข้างโต๊ะช่าง', giver='tune:krit', requires='tune:mine_copper', steps=[dict(type='craft', item='tune:copper_bar', count=2), dict(type='talk', npc='tune:krit', text='เนื้อแน่นดี เอาแท่งนี้ไปทำบัตรได้ ลองถามผู้เฒ่าแสงดู')], rewards=dict(exp=60, gold=30)),
  dict(id='tune:copper_card', name='5. บัตรประจำตัวทองแดง', description='ทำบัตรที่โต๊ะช่าง แล้วประตูจะเปิดให้', giver='tune:elder', requires=['tune:sprout', 'tune:slime_hunt', 'tune:smelt_copper'], steps=[dict(type='craft', item='tune:copper_card', count=1), dict(type='talk', npc='tune:elder', text='ชื่อเจ้าอยู่บนบัตรแล้ว ไปสร้างอาณาจักรของเจ้าเถอะ')], rewards=dict(exp=100, gold=100)),
  dict(id='tune:light_beyond', name='แสงอีกฟากประตู', description='ผู้เฒ่าอยากรู้ว่าป่าหมอกสนยังมีแสงอยู่ไหม', giver='tune:elder', requires='tune:copper_card', steps=[dict(type='visit', map='mira:woods'), dict(type='collect', item='mira:mist_ore', count=1), dict(type='deliver', npc='tune:elder', item='mira:mist_ore', count=1, text='แร่ยังเรืองแสง... แปลว่าเพื่อนเรายังอยู่ดี')], rewards=dict(exp=150, gold=120, items=['tune:lantern_charm']))])

# ================= ป่าหมอกสน =================
mprops = dict(pine=pine(3), pine2=pine(14, 64, 116), lamp=lamp(), gate=gate('slate', 'teal'), pillar=pillar(False, 3), broken=pillar(True, 8), rock=rock('slate', 5), bush=bush('moss', 9), tent=tent(), crate=crate())
d = kingdom('mira', tileset('stone', 'moss', 'water', 'slate', 31, ('violet', 'teal')), mprops,
  dict(fern=person('teal', 'long', 'bone', 'red'), oran=person('slate', 'beard', 'teal', 'wood')), dict(wisp=wisp(), warden=warden()),
  icons([bag('teal'), herb('violet'), ore('teal'), core, sword('teal'), armor('slate'), charm('teal'), potion('teal')]), crops([('violet', 'round')]),
  dict(battle=backdrop('26363a 7f9684', '6f877a 4f685f 364c47 243531', 'moss', 'ffb45a', 12, 'pine', (110, 300)), shrine=backdrop('17252a 4f7470', '456560 34504d 243a39 1a2a2a', 'slate', '62d8b8', 15, 'pine', (70, 330))))
m = Map(36, 26, 'ป่าหมอกสน', dict(ambient='#71857c', haze='#a9c7b6', battleBg='battle.png', levelCap=12), 'mira'); m.hi[:] = True
m.hi &= ~(lambda y, x: seg([(9, 14), (18, 14), (24, 10), (30, 9), (30, -1)], 1.25)(x, y) | seg([(18, 14), (17, 22)], 1.1)(x, y) | (np.hypot((x-9)/4.5, (y-14)/3) < 1))(*np.mgrid[0:27, 0:37])
m.area(m.wa, lambda x, y: seg([(-1, 22), (8, 20), (13, 22), (22, 20), (28, 16), (37, 16)], 1.15)(x, y))
for y in range(19, 24): [m.bridge.__setitem__((y, x), True) for x in (16, 17)]
m.put('gate', 8, 11); m.put('tent', 13, 11); m.scatter(5, .2)
for x, y in ((12, 13), (20, 12), (28, 8), (15, 18)): m.put('lamp', x, y); m.o('light', '', x, y-1, color='#ffab52', radius=4.4, flicker=True)
m.o('light', '', 8, 9, color='#62d8b8', radius=4., flicker=True)
for x, y, n in ((4, 7, 'pine'), (18, 7, 'pine'), (22, 6, 'pine2'), (26, 14, 'pine'), (3, 16, 'pine2'), (32, 13, 'pine'), (12, 6, 'pine2'), (15, 5, 'pine'), (23, 16, 'pine2'), (26, 5, 'pine'), (34, 7, 'pine2'), (6, 24, 'pine'), (24, 23, 'pine'), (30, 21, 'pine')): m.put(n, x, y)
for x, y, n in ((28, 6, 'broken'), (33, 5, 'pillar'), (27, 3, 'pillar'), (33, 2, 'broken'), (15, 11, 'crate'), (21, 15, 'rock'), (6, 17, 'bush'), (24, 13, 'bush'), (20, 24, 'rock')): m.put(n, x, y)
border(m, ['pine', 'pine2'], 6, lambda x, y: (y < 4 and 27 < x < 34) or 19 <= y <= 24 and x < 2)
m.o('spawn', 'start', 9, 14); m.o('spawn', 'north', 30, 2); m.o('worldgate', '', 8, 11); m.o('portal', '', 30, 0, to='mira:shrine', spawn='south')
m.o('npc', 'mira:fern', 12, 15); m.o('npc', 'mira:oran', 28, 10); m.o('sign', '', 32, 4, text='ศาลเจ้าหินอยู่ข้างหน้า ผู้พิทักษ์แข็งแกร่งมาก ชวนเพื่อนมาด้วย')
for x in range(4, 8): m.o('plot', '', x, 18); m.dec[18, x] = G(11, 6)
for x, y, c in ((22, 9, 1), (16, 16, 1), (20, 22, 2), (31, 11, 1)): m.o('monster', 'mira:wisp', x, y, count=c)
for x, y in ((25, 7), (12, 24), (32, 23)): m.o('gather', '', x, y, item='mira:mist_ore', minutes=10); m.o('light', '', x, y, color='#62d8b8', radius=1.8)
m.save(d+'/maps/woods.tmj')
m = Map(24, 20, 'ศาลเจ้าหิน', dict(ambient='#637572', haze='#7fb3a4', battleBg='shrine.png', levelCap=12), 'mira'); m.hi[:] = True
yy, xx = np.mgrid[0:20, 0:24]; m.floor[(np.hypot((xx-11.5)/6.4, (yy-7.5)/4.6) < 1) | ((abs(xx-11.5) < 1.6) & (yy > 9))] = True; m.scatter(2, .12)
for x, y, n in ((6, 5, 'pillar'), (17, 5, 'pillar'), (5, 9, 'broken'), (18, 9, 'pillar'), (8, 12, 'pillar'), (15, 12, 'broken')): m.put(n, x, y)
for x, y in ((9, 14), (14, 14)): m.put('lamp', x, y); m.o('light', '', x, y-1, color='#ffab52', radius=4.2, flicker=True)
m.o('light', '', 11, 6, color='#62d8b8', radius=5.6, flicker=True)
for x, y, n in ((3, 12, 'pine'), (20, 13, 'pine2'), (5, 16, 'pine2'), (18, 17, 'pine'), (3, 5, 'pine2'), (21, 6, 'pine')): m.put(n, x, y)
border(m, ['pine', 'pine2'], 12, lambda x, y: y > 16 and 8 < x < 15)
m.o('spawn', 'south', 11, 17); m.o('portal', '', 11, 19, to='mira:woods', spawn='north'); m.o('monster', 'mira:warden', 11, 7)
m.save(d+'/maps/shrine.tmj')
dump(d+'/kingdom.json', dict(id='mira', name='ป่าหมอกสน', description='ซากศาลเจ้าโบราณใต้หมอก มีแร่เรืองแสงที่หาที่อื่นไม่ได้', author='เพื่อน (ตัวอย่าง)', core=1, start='mira:woods', color='#4f9c8c'))
dump(d+'/items/items.json', [
  I('mira:mist_seed', 'เมล็ดผลหมอก', 0, 16, 1, 'seed', grows='mira:mist_fruit', minutes=20, cropRow=0), I('mira:mist_fruit', 'ผลหมอก', 1, 26, 1, 'material'), I('mira:mist_ore', 'แร่หมอกเรือง', 2, 24, 2, 'material', description='พบเฉพาะในป่าหมอกสน'),
  I('mira:warden_core', 'แก่นผู้พิทักษ์', 3, 150, 6, 'material'), I('mira:mist_blade', 'ดาบหมอก', 4, 110, 4, 'gear', slot='weapon', stats=dict(atk=9, spd=2)), I('mira:slate_mail', 'เกราะหินชนวน', 5, 130, 5, 'gear', slot='armor', stats={'def': 9, 'hp': 30}),
  I('mira:warden_charm', 'ตราผู้พิทักษ์', 6, 150, 6, 'gear', slot='charm', stats={'hp': 50, 'def': 3, 'spd': 2}), I('mira:tonic', 'น้ำค้างเยียวยา', 7, 30, 3, 'potion', heal=85)])
dump(d+'/monsters/monsters.json', [
  dict(id='mira:wisp', name='ดวงไฟหลงป่า', level=3, hp=52, atk=14, **{'def': 4}, spd=16, exp=30, gold=20, sprite='wisp.png', frame=64, drops=[dict(item='mira:mist_seed', chance=.4)]),
  dict(id='mira:warden', name='ผู้พิทักษ์หิน', level=8, boss=True, hp=300, atk=46, **{'def': 14}, spd=12, exp=380, gold=300, sprite='warden.png', frame=128, drops=[dict(item='mira:warden_core', chance=1), dict(item='mira:warden_charm', chance=.5)],
       phases=[dict(below=.7, action='summon', monster='mira:wisp', text='ผู้พิทักษ์เรียกดวงไฟมาช่วย!'), dict(below=.35, action='rage', text='แก่นหินลุกโชน ผู้พิทักษ์คลุ้มคลั่ง!')])])
dump(d+'/npcs/npcs.json', [
  dict(id='mira:fern', name='เฟิร์น', sprite='fern.png', lines=['หมอกวันนี้บางกว่าทุกวัน สงสัยเพราะมีแขก'], shop=['mira:mist_seed', 'mira:tonic', 'mira:mist_blade', 'mira:slate_mail']),
  dict(id='mira:oran', name='โอรัน', sprite='oran.png', lines=['ข้างหน้าคือศาลเจ้า อย่าไปคนเดียว'])])
dump(d+'/quests/quests.json', [
  dict(id='mira:lost_lights', name='ส่งดวงไฟกลับบ้าน', description='ดวงไฟหลงทางวนอยู่ในป่า ต้องมีคนช่วยให้มันสงบ', giver='mira:fern', steps=[dict(type='kill', monster='mira:wisp', count=3), dict(type='talk', npc='mira:oran', text='เฟิร์นส่งมาสินะ ป่าเงียบลงเยอะเลย')], rewards=dict(exp=120, gold=150, items=['mira:tonic'])),
  dict(id='mira:stone_warden', name='ผู้พิทักษ์ที่ตื่นขึ้น', description='ผู้พิทักษ์หินตื่นแล้วและไม่จำใครเลย ชวนเพื่อนไปหยุดมัน', giver='mira:oran', requires='mira:lost_lights', steps=[dict(type='kill', monster='mira:warden', count=1), dict(type='talk', npc='mira:oran', text='มันหลับแล้ว... ขอบคุณพวกเธอทุกคน')], rewards=dict(exp=120, gold=200, items=['mira:slate_mail']))])

# ---------------- ตัวผู้เล่น (ของ center) ----------------
os.makedirs(f'{OUT}/../center/client/assets', exist_ok=True)
for i, c in enumerate(('red', 'blue', 'leaf', 'violet')): person(c, 'hood', 'gold').save(f'{OUT}/../center/client/assets/hero{i}.png')
