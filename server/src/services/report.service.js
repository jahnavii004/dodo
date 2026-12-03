import { sortLeaderboardPlayers } from './scoring.service.js';

export function buildGameReport(game, players) {
  const questions = game.quizSnapshot?.questions || [];
  const totalQuestions = questions.length;
  const activePlayers = players.filter((p) => !p.kicked);
  const totalPlayers = activePlayers.length;

  const questionStats = questions.map((q, qIndex) => {
    const answersForQ = [];
    for (const p of activePlayers) {
      const ans = (p.answers || []).find((a) => a.qIndex === qIndex);
      if (ans) answersForQ.push(ans);
    }

    const totalAnswered = answersForQ.length;
    const correctCount = answersForQ.filter((a) => a.correct).length;
    const isPoll = q.type === 'POLL';
    const accuracy =
      !isPoll && totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : null;
    const avgResponseMs =
      totalAnswered > 0
        ? Math.round(answersForQ.reduce((sum, a) => sum + (a.responseMs || 0), 0) / totalAnswered)
        : 0;

    return {
      qIndex,
      text: q.text,
      type: q.type,
      totalAnswered,
      correctCount,
      accuracy,
      avgResponseMs,
    };
  });

  const gradedQuestions = questionStats.filter((qs) => qs.accuracy !== null && qs.totalAnswered > 0);
  const averageAccuracy =
    gradedQuestions.length > 0
      ? Math.round(
          gradedQuestions.reduce((sum, qs) => sum + qs.accuracy, 0) / gradedQuestions.length
        )
      : 0;

  const hardestQuestions = [...gradedQuestions]
    .sort((a, b) => a.accuracy - b.accuracy || b.avgResponseMs - a.avgResponseMs)
    .slice(0, 3);

  const sortedPlayers = sortLeaderboardPlayers(activePlayers);
  const playerTable = sortedPlayers.map((p, idx) => {
    const gradedAnswers = (p.answers || []).filter((a) => {
      const q = questions[a.qIndex];
      return q && q.type !== 'POLL';
    });
    const correctAnswers = gradedAnswers.filter((a) => a.correct).length;
    const accuracy =
      gradedAnswers.length > 0 ? Math.round((correctAnswers / gradedAnswers.length) * 100) : 0;

    return {
      rank: idx + 1,
      playerId: String(p._id),
      nickname: p.nickname,
      score: p.score,
      correctAnswers,
      answeredCount: (p.answers || []).length,
      accuracy,
      avgResponseMs:
        (p.answers || []).length > 0
          ? Math.round((p.totalResponseMs || 0) / p.answers.length)
          : 0,
    };
  });

  return {
    gameId: String(game._id),
    pin: game.pin,
    title: game.quizSnapshot?.title || 'Untitled Quiz',
    status: game.status,
    startedAt: game.startedAt,
    endedAt: game.endedAt,
    summary: {
      totalPlayers,
      totalQuestions,
      averageAccuracy,
    },
    questionStats,
    hardestQuestions,
    playerTable,
  };
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildReportCsv(report) {
  const lines = [];
  lines.push(['Quiz Title', report.title].map(escapeCsvCell).join(','));
  lines.push(['PIN', report.pin].map(escapeCsvCell).join(','));
  lines.push(['Total Players', report.summary.totalPlayers].map(escapeCsvCell).join(','));
  lines.push(['Total Questions', report.summary.totalQuestions].map(escapeCsvCell).join(','));
  lines.push(['Average Accuracy (%)', report.summary.averageAccuracy].map(escapeCsvCell).join(','));
  lines.push('');

  lines.push(
    ['Rank', 'Nickname', 'Score', 'Correct Answers', 'Questions Answered', 'Accuracy (%)', 'Avg Response (ms)']
      .map(escapeCsvCell)
      .join(',')
  );
  for (const row of report.playerTable) {
    lines.push(
      [
        row.rank,
        row.nickname,
        row.score,
        row.correctAnswers,
        row.answeredCount,
        row.accuracy,
        row.avgResponseMs,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  lines.push('');
  lines.push(
    ['Question #', 'Question Text', 'Type', 'Answered', 'Correct', 'Accuracy (%)', 'Avg Response (ms)']
      .map(escapeCsvCell)
      .join(',')
  );
  for (const q of report.questionStats) {
    lines.push(
      [
        q.qIndex + 1,
        q.text,
        q.type,
        q.totalAnswered,
        q.correctCount,
        q.accuracy ?? 'N/A (Poll)',
        q.avgResponseMs,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return lines.join('\r\n');
}
