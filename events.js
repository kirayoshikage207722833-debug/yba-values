// Стикеры событий. Ищем слова в названии скина (имя + сокращение).
// Чтобы добавить слово, допишите его через | в нужной строке.
// Второй список в ev(...) — исключения: если слово есть в названии, этого стикера не будет.
// Берётся первое подходящее событие сверху вниз.
const ev = (re, except) => ({ test: s => re.test(s) && !(except && except.test(s)) });

const EVENTS = [
  { icon: '🎃', label: 'Хэллоуин',
    re: ev(/pumpkin|jack-o|haunted|ghost|grim reaper|spooky|halloween|vampire|witch|devil'?s? moon|candy corn|undead|\bdead\b|jester crimson|hollow ace|vexus crimson|smell?ter chariot|[o0]5 keycard|tyrant crimson|fury nautilodaunt|wispy willow|bloodthirster|horseman of heaven|nether report|mirage of phantoms|wendigo|scp.?106|xenoraptor|crazy overseer|bride.?s requiem|bunny devil/i,
           /ghost chariot/i) },
  { icon: '🎄', label: 'Новый год / Рождество',
    re: ev(/christmas|festive|candy cane|peppermint|spearmint|merry|holiday|grinch|gifter|krampus|nutcracker|big nut|polar|frostbite|\bice\b|snow|winter|santa|new year|aerosleigh|\bfrost\b|\belf\b|cream nog|eggnog/i,
           /vanilla ice/i) },
  { icon: '🦃', label: 'День благодарения', re: /turkey|pilgrim|thanksgiving|scarecrow|harvest/i },
  { icon: '🐰', label: 'Пасха', re: /easter|\beggs?\b/i },
  { icon: '❤️', label: 'День святого Валентина', re: /valentine|cupid|\blove\b/i },
  { icon: '☀️', label: 'Лето', re: /summer|beach|tropical|luau|surf/i }
];
