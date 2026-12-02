// Стикеры событий. Ищем слова в названии скина.
// Чтобы добавить слово, допишите его через | внутри скобок.
// Берётся первое подходящее событие сверху вниз.
const EVENTS = [
  { icon: '🎃', label: 'Хэллоуин', re: /pumpkin|jack-o|haunted|scary|ghost|booette|grim reaper|spooky|cursed|halloween|vampire|witch/i },
  { icon: '🎄', label: 'Новый год / Рождество', re: /christmas|festive|candy cane|peppermint|spearmint|merry|holiday|grinch|gifter|krampus|nutcracker|big nut|polar|frostbite|\bice\b|snow|winter|santa|new year/i },
  { icon: '🦃', label: 'День благодарения', re: /turkey|pilgrim|thanksgiving|scarecrow|autumn|harvest/i },
  { icon: '🐰', label: 'Пасха', re: /easter|\beggs?\b/i },
  { icon: '❤️', label: 'День святого Валентина', re: /valentine|cupid|\blove\b/i },
  { icon: '☀️', label: 'Лето', re: /summer|beach|tropical|luau|surf/i }
];
