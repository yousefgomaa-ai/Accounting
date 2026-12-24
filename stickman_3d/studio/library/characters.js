// CHARACTER LOOKS. Body is locked (engine/figure.js) – a look only changes palette + accessories.
// In a story:  "characters": { "hero": { "look": "hero_white", "acc": ["cape"], "scale": 1.05 } }
const P = (base, mid, hi, h0, h1, o = '#04040a') => ({ base, mid, hi, head: [h0, h1], o });
const PG = (base, mid, hi, h0, h1, o = 'rgba(8,16,44,.55)', rimc) => ({ base, mid, hi, head: [h0, h1], o, gloss: true, rimc });
export const LOOKS = {
  glossy_white: { name: 'Glossy White 3D (AI-matched)', pal: PG([168, 176, 202], [236, 240, 250], [255, 255, 255], [255, 255, 255], [150, 158, 186]), thin: 1.9, headK: 1.35 },
  glossy_phone: { name: 'Glossy White + phone', pal: PG([168, 176, 202], [236, 240, 250], [255, 255, 255], [255, 255, 255], [150, 158, 186]), acc: ['phone'], thin: 1.9, headK: 1.35 },
  glossy_demon: { name: 'Glossy Black Demon', pal: { ...PG([4, 4, 8], [34, 36, 50], [175, 185, 220], [70, 72, 90], [3, 3, 6], 'rgba(0,0,0,.6)', 'rgb(110,150,255)'), hiA: 0.5 }, thin: 2.25, headK: 1.45, belly: 1.0, acc: ['demon'], scale: 1.0, hiA: 0.5 },
  hero_white:   { name: 'Hero – Glossy White (reference body)', pal: P([150, 156, 176], [226, 229, 238], [255, 255, 255], [255, 255, 255], [143, 149, 168]) },
  hero_gold:    { name: 'Hero – Gold', pal: P([150, 105, 30], [255, 205, 90], [255, 246, 205], [255, 238, 175], [165, 115, 38]) },
  hero_crimson: { name: 'Hero – Crimson', pal: P([105, 14, 26], [232, 56, 70], [255, 175, 180], [255, 205, 205], [145, 38, 50]) },
  hero_cyan:    { name: 'Hero – Cyan', pal: P([16, 92, 124], [64, 196, 228], [210, 250, 255], [215, 250, 255], [40, 130, 160]) },
  hero_caped:   { name: 'Hero – White + Red Cape', pal: P([150, 156, 176], [226, 229, 238], [255, 255, 255], [255, 255, 255], [143, 149, 168]), acc: ['cape'], capeColor: [196, 28, 42] },
  worker_navy:  { name: 'Worker – Dark Navy', pal: P([14, 17, 32], [44, 52, 82], [96, 106, 142], [78, 88, 126], [10, 12, 24], '#020207'), thin: 0.95 },
  suit_black:   { name: 'Manager – Black Suit', pal: P([10, 11, 16], [30, 33, 48], [74, 80, 104], [238, 216, 178], [128, 108, 80], '#020207'), shirt: true, tie: [190, 40, 50] },
  boss_crown:   { name: 'CEO – Suit + Crown', pal: P([10, 11, 16], [30, 33, 48], [74, 80, 104], [238, 216, 178], [128, 108, 80], '#020207'), shirt: true, tie: [255, 190, 70], acc: ['crown'], scale: 1.08 },
  gentleman:    { name: 'Gentleman – Top Hat', pal: P([18, 18, 26], [52, 54, 74], [120, 124, 156], [240, 220, 186], [132, 112, 84], '#020207'), shirt: true, tie: [120, 30, 40], acc: ['tophat'] },
  rival_red:    { name: 'Rival – Red', pal: P([70, 8, 14], [170, 30, 40], [255, 120, 120], [230, 120, 120], [90, 14, 22], '#1a0206'), acc: ['scarf'], scarfColor: [20, 20, 28] },
  ghost_grey:   { name: 'Quitter – Grey', pal: P([66, 68, 78], [112, 115, 128], [168, 172, 186], [150, 154, 168], [70, 72, 84], '#0a0a10') },
  robot_steel:  { name: 'Robot – Steel', pal: P([70, 78, 92], [150, 162, 182], [225, 235, 250], [190, 200, 216], [76, 84, 100], '#06080c'), acc: ['glasses'] },
  hero_banded:  { name: 'Hero – White + Red Headband', pal: P([150, 156, 176], [226, 229, 238], [255, 255, 255], [255, 255, 255], [143, 149, 168]), acc: ['headband'], hatColor: [214, 32, 44] },
  hero_phone:   { name: 'Hero – White, holding phone', pal: P([150, 156, 176], [226, 229, 238], [255, 255, 255], [255, 255, 255], [143, 149, 168]), acc: ['phone'] },
  shadow_king:  { name: 'Shadow King – Black + violet glow', pal: P([6, 6, 10], [28, 22, 42], [130, 80, 190], [52, 40, 74], [8, 8, 14], '#000') },
  crowd_phone:  { name: 'Crowd – Shadow, holding phone', pal: P([22, 24, 34], [48, 52, 72], [92, 98, 128], [58, 62, 84], [14, 16, 26], '#020207'), acc: ['phone'] },
  crowd_shadow: { name: 'Crowd – Shadow + Red Headband', pal: P([22, 24, 34], [48, 52, 72], [92, 98, 128], [58, 62, 84], [14, 16, 26], '#020207'), acc: ['headband'], hatColor: [210, 30, 40] },
  crowd_white:  { name: 'Crowd – Grey + Headband', pal: P([96, 100, 118], [170, 174, 190], [225, 228, 240], [190, 194, 208], [96, 100, 118]), acc: ['headband'], hatColor: [60, 90, 200] },
  fireman:      { name: 'Fireman – Red Turnout Gear + White Helmet', pal: P([70, 12, 20], [168, 34, 44], [236, 110, 100], [255, 255, 255], [196, 202, 222], '#0a0406'), acc: ['firehelmet'], hatColor: [238, 240, 246], trim: [232, 182, 62], lamp: true },
  fireman_bare: { name: 'Fireman – Red Gear, no helmet', pal: P([70, 12, 20], [168, 34, 44], [236, 110, 100], [255, 255, 255], [196, 202, 222], '#0a0406') },
  dad_home:     { name: 'Dad – Home Sweater + phone', pal: P([40, 30, 22], [150, 96, 52], [220, 168, 110], [255, 255, 255], [196, 202, 222], '#0a0608'), acc: ['phone', 'hair'], hairColor: [60, 44, 32] },
  dad_old:      { name: 'Dad – Older, grey hair', pal: P([40, 30, 22], [150, 96, 52], [220, 168, 110], [255, 255, 255], [196, 202, 222], '#0a0608'), acc: ['hair'], hairColor: [196, 198, 204] },
  dad_suit:     { name: 'Dad – Charcoal Suit', pal: P([26, 28, 36], [62, 66, 82], [128, 134, 156], [255, 255, 255], [196, 202, 222], '#05060a'), shirt: true, tie: [70, 190, 170] },
  kid_blue:     { name: 'Kid – Teal', pal: P([14, 84, 72], [36, 160, 136], [120, 222, 200], [255, 255, 255], [196, 202, 222], '#03080a'), acc: ['hair'] },
  kid_bag:      { name: 'Kid – Teal + hand bag', pal: P([14, 84, 72], [36, 160, 136], [120, 222, 200], [255, 255, 255], [196, 202, 222], '#03080a'), acc: ['hair', 'bag'] },
  kid_draw: { name: 'Kid – Teal + drawing', pal: P([14, 84, 72], [36, 160, 136], [120, 222, 200], [255, 255, 255], [196, 202, 222], '#03080a'), acc: ['hair', 'drawing'] },
  kid_trophy: { name: 'Kid – Teal + trophy', pal: P([14, 84, 72], [36, 160, 136], [120, 222, 200], [255, 255, 255], [196, 202, 222], '#03080a'), acc: ['hair', 'trophy'] },
  kid_helmet:   { name: 'Kid – Teal + Fire Helmet', pal: P([14, 84, 72], [36, 160, 136], [120, 222, 200], [255, 255, 255], [196, 202, 222], '#03080a'), acc: ['hair', 'firehelmet'], hatColor: [238, 240, 246], trim: [232, 182, 62] },
  barista:      { name: 'Barista – White + apron', pal: P([150, 156, 176], [226, 229, 238], [255, 255, 255], [255, 255, 255], [143, 149, 168]), acc: ['apron'], apronColor: [224, 138, 46] },
  climber:      { name: 'Climber – yellow jacket, red helmet, crampons', pal: P([176, 116, 8], [246, 186, 32], [255, 232, 138], [255, 255, 255], [143, 149, 168]), legs: { base: [22, 28, 52], mid: [46, 56, 92], hi: [112, 126, 176] }, gloves: [34, 36, 50], belt: [226, 60, 52], crampons: true, acc: ['climbhelmet'], hatColor: [226, 60, 52], shoe: { base: [28, 24, 30], mid: [66, 56, 60], hi: [130, 116, 116], o: '#04040a' } },
  jumper:       { name: 'Boy – yellow T-shirt, navy trousers', pal: P([176, 116, 8], [246, 186, 32], [255, 232, 138], [255, 255, 255], [143, 149, 168]), legs: { base: [22, 28, 52], mid: [46, 56, 92], hi: [112, 126, 176] }, skin: { base: [150, 156, 176], mid: [226, 229, 238], hi: [255, 255, 255] } },
  racer:        { name: 'Racer – White suit, red F, helmet', pal: P([150, 156, 176], [226, 229, 238], [255, 255, 255], [255, 255, 255], [143, 149, 168]), acc: ['racehelmet'], chest: 'F', emblem: 'F', gloves: [44, 46, 60], shoe: { base: [22, 23, 32], mid: [50, 52, 66], hi: [104, 108, 130], o: '#04040a' } },
  racer_bare:   { name: 'Racer – White suit, no helmet', pal: P([150, 156, 176], [226, 229, 238], [255, 255, 255], [255, 255, 255], [143, 149, 168]), chest: 'F', gloves: [44, 46, 60], shoe: { base: [22, 23, 32], mid: [50, 52, 66], hi: [104, 108, 130], o: '#04040a' } },
  student:      { name: 'Student – Cap', pal: P([40, 70, 120], [80, 130, 200], [170, 205, 245], [244, 224, 190], [140, 116, 86], '#050810'), acc: ['cap'], hatColor: [220, 70, 50] },
  geek:         { name: 'Geek – Glasses', pal: P([60, 90, 60], [110, 160, 110], [190, 230, 190], [244, 224, 190], [140, 116, 86], '#050a05'), acc: ['glasses'] },
};
export function resolveLook(spec) {
  const s = typeof spec === 'string' ? { look: spec } : spec; const base = LOOKS[s.look || 'hero_white']; if (!base) throw new Error('unknown look: ' + s.look);
  const l = { ...base, ...(s.look ? {} : {}) };
  if (s.acc) l.acc = s.acc; if (s.scale) l.scale = s.scale; if (s.tie) l.tie = s.tie; if (s.capeColor) l.capeColor = s.capeColor; if (s.hairColor) l.hairColor = s.hairColor; if (s.apronColor) l.apronColor = s.apronColor; if (s.hatColor) l.hatColor = s.hatColor; if (s.scarfColor) l.scarfColor = s.scarfColor; if (s.thin) l.thin = s.thin;
  if (s.palette) l.pal = { ...l.pal, ...s.palette };
  return l;
}
