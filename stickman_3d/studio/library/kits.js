// Finished stories the app can open and restyle. Their worlds are hand-drawn decors, so the app needs to know
// which looks play in them (CAST: [look ids], name) and where the impacts are (HITS, seconds inside the scene).
export const KITS = [
  { id: 'go_first', ar: 'القائد يمشي الأول', desc: 'الـ Boss بعتهم وهرب، والـ Leader مشي قدامهم', at: 21.9, music: 'epic' },
  { id: 'x_rescue', ar: 'من X للإنقاذ', desc: 'المدرّسة شطبت حلمه، وبعد سنين هو اللي أنقذها', at: 16.7, music: 'hope' },
  { id: 'weak_link', ar: 'الحلقة الضعيفة', desc: 'كل ليلة بيضرب السلسلة لحد ما تتكسر', at: 13.75, music: 'epic' },
  { id: 'no_call', ar: 'ماما اتصلت', desc: 'مبيردش على أمه لحد ما فات الأوان', at: 9.6, music: 'sad' },
  { id: 'fall_999', ar: 'الوقعة رقم 999', desc: 'متسلق جليد وقع كتير وكمّل للقمة', at: 21.5, music: 'epic' },
  { id: 'f_to_first', ar: 'من F للمركز الأول', desc: 'المدرّس شتمه، فبنى موتوسيكل وكسب', at: 21.3, music: 'hope' },
  { id: 'no_tomorrow', ar: 'مفيش بكرة: حلم الكافيه', desc: 'بطّل يأجّل وفتح الكافيه بتاعه', at: 27, music: 'hope' },
];
export const CAST = {
  w_: [[['w_leader'], 'القائد'], [['w_boss'], 'الـ Boss']],
  x_: [[['x_pilot'], 'البطل وهو طيار'], [['x_teacher'], 'المدرّسة']],
  link_: [[['weak_link'], 'البطل'], [['link_double'], 'نسخته الشريرة'], [['link_awake'], 'اللي صحي في الآخر']],
  mom_: [[['son'], 'الابن'], [['mom_rose'], 'الأم'], [['mom_gown'], 'الأم في المستشفى']],
  ice_: [[['climber'], 'المتسلق']], yard_: [[['jumper'], 'الولد وهو صغير']], summit_: [[['climber'], 'المتسلق']],
  gp_: [[['racer', 'racer_bare'], 'المتسابق']], class_: [[['racer', 'racer_bare'], 'المتسابق']], sunny_: [[['racer', 'racer_bare'], 'المتسابق']],
};
const M = (a, v) => a.map(t => [t, 'metal', v]);
export const HITS = {
  w_ambush: [[0.02, 'boom', 0.8], [1.05, 'boom', 0.5], [2.0, 'boom', 0.7]],
  w_follow: [[0.45, 'hit', 1], [0.75, 'boom', 0.6], [1.45, 'boom', 0.7]],
  w_blast: [[0.45, 'boom', 1]],
  w_rise: [[1.62, 'hit', 0.7], [2.0, 'boom', 0.9]],
  w_charge: [[0.75, 'boom', 0.9]],
  x_land: [[0.1, 'hit', 0.6]],
  x_fair: [[1.45, 'metal', 0.8], [1.9, 'boom', 0.8]],
  x_takeoff: [[0.3, 'whoosh', 0.6]],
  x_winch2: [[1.0, 'boom', 0.9]],
  link_drag: [[0.02, 'whoosh', 0.6], [1.1, 'hit', 1], [2.2, 'whoosh', 0.5]],
  link_nights: [...M([0.62, 1.02, 1.43, 1.95, 2.24, 2.52], 0.75), [2.75, 'hit', 0.6], ...M([4.14, 4.4], 0.9), ...M([4.6, 4.72, 4.83, 4.95, 5.06, 5.18, 5.29, 5.41], 0.7), [5.54, 'boom', 0.6]],
  link_break: [[0.8, 'riser', 0.9], [1.86, 'boom', 1], [1.9, 'metal', 1]],
  link_escape: [[1.0, 'whoosh', 0.8], [2.4, 'boom', 0.6]],
  link_self: [[2.08, 'hit', 1], [2.8, 'hit', 1], [3.0, 'hit', 1], [5.35, 'hit', 1], [5.6, 'boom', 1]],
  link_end: [...M([1.72, 2.16, 2.6], 0.8), [3.65, 'ding', 0.6]],
};
