/** 狐狸勇士版：守门的大将每一轮顶着一个超长单词出场。只是名号，不出题。 */
export const LONG_WORDS = Object.freeze([
  ['pneumonoultramicroscopicsilicovolcanoconiosis', '火山矽肺病'],
  ['hippopotomonstrosesquippedaliophobia', '长单词恐惧症'],
  ['supercalifragilisticexpialidocious', '好得没话说'],
  ['pseudopseudohypoparathyroidism', '假性假甲状旁腺功能减退'],
  ['floccinaucinihilipilification', '把某事看得一文不值'],
  ['antidisestablishmentarianism', '反对政教分离主义'],
  ['honorificabilitudinitatibus', '担得起荣誉的状态'],
  ['electroencephalographically', '以脑电图的方式'],
  ['counterrevolutionaries', '反革命者'],
  ['incomprehensibilities', '难以理解的事'],
  ['uncharacteristically', '一反常态地'],
  ['internationalization', '国际化'],
]);

/** 不和上一轮重复。 */
export function pickLongWord(previous, random = Math.random) {
  const pool = LONG_WORDS.filter(([word]) => word !== previous);
  return pool[Math.floor(random() * pool.length)];
}
