const BANNED_WORDS = [
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'dick',
  'cunt',
  'slut',
  'whore',
  'nigger',
  'faggot',
  'retard',
];

export function sanitizeNickname(raw) {
  return String(raw || '')
    .trim()
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ');
}

export function containsProfanity(nickname) {
  const normalized = String(nickname || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
  return BANNED_WORDS.some((w) => normalized.includes(w));
}

export function suggestNicknames(base, existingSet) {
  const clean = base.slice(0, 11);
  const suggestions = [];
  let attempt = 1;
  while (suggestions.length < 3 && attempt < 50) {
    const suffix = String(Math.floor(10 + Math.random() * 89));
    const candidate = `${clean}${suffix}`.slice(0, 15);
    if (!existingSet.has(candidate.toLowerCase()) && !suggestions.includes(candidate)) {
      suggestions.push(candidate);
    }
    attempt++;
  }
  return suggestions;
}
