export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

export function normalizeTypeAnswer(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function computeResponseMs({ serverReceivedAt, releasedAt, playerRtt = 0, timeLimitMs }) {
  const raw = serverReceivedAt - releasedAt - playerRtt / 2;
  return clamp(Math.round(raw), 0, timeLimitMs);
}

export function evaluateAnswer({
  question,
  optionIds = [],
  text = '',
  serverReceivedAt,
  releasedAt,
  playerRtt = 0,
  currentStreak = 0,
}) {
  const timeLimitMs = (question.timeLimitSec || 20) * 1000;
  const responseMs = computeResponseMs({
    serverReceivedAt,
    releasedAt,
    playerRtt,
    timeLimitMs,
  });

  if (question.type === 'POLL') {
    return {
      isPoll: true,
      correct: false,
      points: 0,
      streakBonus: 0,
      totalPoints: 0,
      nextStreak: currentStreak, // Polls do not break or increment streaks
      responseMs,
    };
  }

  const multiplier = question.pointsMultiplier ?? 1;
  const basePoints = 1000 * multiplier;
  const speedPoints = Math.round(basePoints * (1 - responseMs / timeLimitMs / 2));

  let correct = false;
  let points = 0;

  if (question.type === 'MCQ' || question.type === 'TRUE_FALSE') {
    const selectedId = Array.isArray(optionIds) ? optionIds[0] : optionIds;
    const correctOption = (question.options || []).find((o) => o.isCorrect);
    correct = Boolean(correctOption && selectedId === correctOption.id);
    points = correct ? speedPoints : 0;
  } else if (question.type === 'MULTI') {
    const selectedSet = new Set(Array.isArray(optionIds) ? optionIds : []);
    const correctIds = new Set((question.options || []).filter((o) => o.isCorrect).map((o) => o.id));
    const totalCorrect = correctIds.size || 1;
    let correctChosen = 0;
    let wrongChosen = 0;
    for (const id of selectedSet) {
      if (correctIds.has(id)) correctChosen++;
      else wrongChosen++;
    }
    const rawMulti = Math.round((speedPoints * (correctChosen - wrongChosen)) / totalCorrect);
    points = Math.max(0, rawMulti);
    correct = correctChosen === totalCorrect && wrongChosen === 0;
  } else if (question.type === 'TYPE_ANSWER') {
    const normInput = normalizeTypeAnswer(text);
    const accepted = (question.acceptedAnswers || []).map(normalizeTypeAnswer).filter(Boolean);
    correct = normInput.length > 0 && accepted.includes(normInput);
    points = correct ? speedPoints : 0;
  }

  const nextStreak = correct ? currentStreak + 1 : 0;
  const streakBonus =
    correct && nextStreak >= 2 && multiplier > 0 ? Math.min(100 * (nextStreak - 1), 500) : 0;

  return {
    isPoll: false,
    correct,
    points,
    streakBonus,
    totalPoints: points + streakBonus,
    nextStreak,
    responseMs,
  };
}

export function sortLeaderboardPlayers(players) {
  return [...players].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const aTime = a.totalResponseMs || 0;
    const bTime = b.totalResponseMs || 0;
    if (aTime !== bTime) return aTime - bTime;
    const aJoin = new Date(a.joinedAt || a.createdAt || 0).getTime();
    const bJoin = new Date(b.joinedAt || b.createdAt || 0).getTime();
    return aJoin - bJoin;
  });
}
