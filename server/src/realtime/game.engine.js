import { evaluateAnswer, sortLeaderboardPlayers } from '../services/scoring.service.js';

export const PHASES = {
  LOBBY: 'LOBBY',
  QUESTION: 'QUESTION',
  REVEAL: 'REVEAL',
  LEADERBOARD: 'LEADERBOARD',
  PODIUM: 'PODIUM',
  ENDED: 'ENDED',
};

export class LiveGame {
  /**
   * @param {Object} opts
   * @param {string} opts.gameId
   * @param {string} opts.pin
   * @param {string} opts.hostId
   * @param {Object} opts.quizSnapshot
   * @param {number} [opts.graceMs=500]
   * @param {number} [opts.maxPlayers=300]
   * @param {number} [opts.hostDisconnectGraceMs=60000]
   * @param {(target: string, event: string, payload: any) => void} opts.emit
   * @param {(snapshot: Object) => Promise<void>} [opts.onPersist]
   * @param {(gameId: string) => Promise<void>} [opts.onEnd]
   */
  constructor({
    gameId,
    pin,
    hostId,
    quizSnapshot,
    graceMs = 500,
    maxPlayers = 300,
    hostDisconnectGraceMs = 60000,
    emit,
    onPersist,
    onEnd,
  }) {
    this.gameId = String(gameId);
    this.pin = String(pin);
    this.hostId = String(hostId);
    this.quizSnapshot = quizSnapshot;
    this.questions = quizSnapshot?.questions || [];
    this.graceMs = graceMs;
    this.maxPlayers = maxPlayers;
    this.hostDisconnectGraceMs = hostDisconnectGraceMs;
    this.emit = emit;
    this.onPersist = onPersist || (async () => {});
    this.onEnd = onEnd || (async () => {});

    this.phase = PHASES.LOBBY;
    this.locked = false;
    this.paused = false;
    this.hostConnected = false;
    this.currentIndex = -1;
    this.startedAt = null;
    this.endedAt = null;

    this.players = new Map(); // playerId -> player state
    this.tokenIndex = new Map(); // tokenHash -> playerId
    this.currentAnswers = new Map(); // playerId -> answerRecord
    this.previousRanks = new Map(); // playerId -> rank (1-based)

    this.releasedAt = 0;
    this.questionTimer = null;
    this.remainingQuestionMs = 0;
    this.hostPauseTimer = null;

    // Throttled emitters
    this._lobbyTimer = null;
    this._countTimer = null;
    this._lastRevealPayload = null;
    this._lastLeaderboardPayload = null;
    this._lastPodiumPayload = null;
  }

  getActivePlayers() {
    const list = [];
    for (const p of this.players.values()) {
      if (!p.kicked) list.push(p);
    }
    return list;
  }

  getConnectedPlayers() {
    return this.getActivePlayers().filter((p) => p.connected);
  }

  addOrRestorePlayer(playerDoc) {
    const id = String(playerDoc._id);
    if (!this.players.has(id)) {
      if (this.getActivePlayers().length >= this.maxPlayers) {
        return { ok: false, code: 'GAME_FULL', message: 'Game is full' };
      }
      const playerState = {
        id,
        nickname: playerDoc.nickname,
        tokenHash: playerDoc.tokenHash,
        score: playerDoc.score || 0,
        streak: playerDoc.streak || 0,
        totalResponseMs: playerDoc.totalResponseMs || 0,
        joinedAt: playerDoc.createdAt ? new Date(playerDoc.createdAt).getTime() : Date.now(),
        answers: Array.isArray(playerDoc.answers) ? [...playerDoc.answers] : [],
        connected: false,
        kicked: Boolean(playerDoc.kicked),
        rtt: 0,
        dirty: false,
      };
      this.players.set(id, playerState);
      this.tokenIndex.set(playerState.tokenHash, id);
    }
    return { ok: true, player: this.players.get(id) };
  }

  findPlayerByTokenHash(tokenHash) {
    const id = this.tokenIndex.get(tokenHash);
    if (!id) return null;
    return this.players.get(id) || null;
  }

  connectPlayer(tokenHash, rtt = 0) {
    const player = this.findPlayerByTokenHash(tokenHash);
    if (!player) {
      return { ok: false, code: 'INVALID_PLAYER_TOKEN', message: 'Invalid player token' };
    }
    if (player.kicked) {
      return { ok: false, code: 'PLAYER_KICKED', message: 'You have been removed from this game' };
    }

    player.connected = true;
    player.rtt = Number.isFinite(rtt) ? Math.max(0, Math.min(2000, rtt)) : 0;

    if (this.phase === PHASES.LOBBY) {
      this._scheduleLobbyBroadcast();
    }

    return {
      ok: true,
      player,
      snapshot: this.getPlayerSnapshot(player),
    };
  }

  disconnectPlayer(playerId) {
    const player = this.players.get(String(playerId));
    if (!player) return;
    player.connected = false;
    if (this.phase === PHASES.LOBBY) {
      this._scheduleLobbyBroadcast();
    }
  }

  setPlayerRtt(playerId, rtt) {
    const player = this.players.get(String(playerId));
    if (!player) return;
    if (Number.isFinite(rtt)) {
      player.rtt = Math.max(0, Math.min(2000, rtt));
    }
  }

  connectHost() {
    this.hostConnected = true;
    if (this.hostPauseTimer) {
      clearTimeout(this.hostPauseTimer);
      this.hostPauseTimer = null;
    }

    if (this.paused) {
      this.paused = false;
      if (this.phase === PHASES.QUESTION && this.remainingQuestionMs > 0) {
        const q = this.questions[this.currentIndex];
        const totalMs = (q?.timeLimitSec || 20) * 1000;
        // Shift releasedAt so remaining time equals remainingQuestionMs
        this.releasedAt = Date.now() - (totalMs - this.remainingQuestionMs);
        this._startQuestionTimer(this.remainingQuestionMs + this.graceMs);
      }
      this.emit('room', 'game:resumed', {
        phase: this.phase,
        remainingMs: this.remainingQuestionMs,
      });
    }

    return this.getHostSnapshot();
  }

  disconnectHost() {
    this.hostConnected = false;
    if (this.phase === PHASES.LOBBY || this.phase === PHASES.ENDED || this.phase === PHASES.PODIUM) {
      return;
    }
    if (!this.paused) {
      this.paused = true;
      if (this.phase === PHASES.QUESTION) {
        const q = this.questions[this.currentIndex];
        const totalMs = (q?.timeLimitSec || 20) * 1000;
        const elapsed = Date.now() - this.releasedAt;
        this.remainingQuestionMs = Math.max(0, totalMs - elapsed);
        this._clearQuestionTimer();
      }
      this.emit('room', 'game:paused', {
        reason: 'HOST_DISCONNECTED',
        pauseTimeoutSec: Math.round(this.hostDisconnectGraceMs / 1000),
      });

      this.hostPauseTimer = setTimeout(() => {
        if (this.paused && this.phase !== PHASES.ENDED) {
          this.endGame('HOST_TIMEOUT');
        }
      }, this.hostDisconnectGraceMs);
    }
  }

  toggleLock(locked) {
    this.locked = typeof locked === 'boolean' ? locked : !this.locked;
    this.emit('host', 'host:state', this.getHostSnapshot());
    return this.locked;
  }

  kickPlayer(playerId) {
    const player = this.players.get(String(playerId));
    if (!player) return false;
    player.kicked = true;
    player.connected = false;
    this.emit(`player:${player.id}`, 'player:kicked', {
      message: 'You were removed by the host',
    });
    this._scheduleLobbyBroadcast();
    return true;
  }

  renamePlayer(playerId, newNickname) {
    const player = this.players.get(String(playerId));
    if (!player || player.kicked) return false;
    player.nickname = newNickname;
    player.dirty = true;
    this._scheduleLobbyBroadcast();
    this.emit(`player:${player.id}`, 'player:state', this.getPlayerSnapshot(player));
    return true;
  }

  startGame() {
    if (this.phase !== PHASES.LOBBY) {
      return { ok: false, code: 'INVALID_PHASE', message: 'Game has already started' };
    }
    if (this.getActivePlayers().length < 1) {
      return { ok: false, code: 'NO_PLAYERS', message: 'Wait for at least 1 player to join' };
    }
    if (this.questions.length === 0) {
      return { ok: false, code: 'NO_QUESTIONS', message: 'Quiz has no questions' };
    }

    this.startedAt = new Date();
    this._advanceToQuestion(0);
    return { ok: true };
  }

  nextPhase() {
    if (this.paused) {
      return { ok: false, code: 'GAME_PAUSED', message: 'Game is paused' };
    }
    if (this.phase === PHASES.REVEAL) {
      const hasMore = this.currentIndex + 1 < this.questions.length;
      if (hasMore) {
        this._enterLeaderboard();
      } else {
        this._enterPodium();
      }
      return { ok: true, phase: this.phase };
    }
    if (this.phase === PHASES.LEADERBOARD) {
      const nextIdx = this.currentIndex + 1;
      if (nextIdx < this.questions.length) {
        this._advanceToQuestion(nextIdx);
      } else {
        this._enterPodium();
      }
      return { ok: true, phase: this.phase };
    }
    if (this.phase === PHASES.PODIUM) {
      this.endGame('HOST_ENDED');
      return { ok: true, phase: this.phase };
    }
    return { ok: false, code: 'INVALID_PHASE', message: `Cannot advance from phase ${this.phase}` };
  }

  skipQuestion() {
    if (this.phase !== PHASES.QUESTION) {
      return { ok: false, code: 'INVALID_PHASE', message: 'No active question to skip' };
    }
    this._revealCurrentQuestion();
    return { ok: true };
  }

  endGame(reason = 'HOST_ENDED') {
    this._clearQuestionTimer();
    if (this.hostPauseTimer) {
      clearTimeout(this.hostPauseTimer);
      this.hostPauseTimer = null;
    }
    if (this._lobbyTimer) clearTimeout(this._lobbyTimer);
    if (this._countTimer) clearTimeout(this._countTimer);

    if (this.phase !== PHASES.PODIUM && this.phase !== PHASES.ENDED && this.currentIndex >= 0) {
      this._enterPodium();
    }

    this.phase = PHASES.ENDED;
    this.paused = false;
    this.endedAt = new Date();
    this.emit('room', 'game:ended', {
      gameId: this.gameId,
      reason,
      podium: this._lastPodiumPayload,
    });
    this._persistBatch();
    this.onEnd(this.gameId);
    return { ok: true };
  }

  submitAnswer(playerId, payload = {}) {
    const serverReceivedAt = Date.now();
    const player = this.players.get(String(playerId));
    if (!player || player.kicked) {
      return { accepted: false, code: 'INVALID_PLAYER', message: 'Player not found' };
    }
    if (this.paused) {
      return { accepted: false, code: 'GAME_PAUSED', message: 'Game is paused' };
    }
    if (this.phase !== PHASES.QUESTION) {
      return { accepted: false, code: 'ANSWER_WINDOW_CLOSED', message: "Time's up" };
    }

    const qIndex = Number(payload.questionIndex);
    if (qIndex !== this.currentIndex) {
      return { accepted: false, code: 'ANSWER_WINDOW_CLOSED', message: 'Question mismatch' };
    }

    const question = this.questions[this.currentIndex];
    const timeLimitMs = (question.timeLimitSec || 20) * 1000;
    const deadline = this.releasedAt + timeLimitMs + this.graceMs;

    if (serverReceivedAt > deadline) {
      return { accepted: false, code: 'ANSWER_WINDOW_CLOSED', message: "Time's up" };
    }

    if (this.currentAnswers.has(player.id)) {
      return { accepted: false, code: 'DUPLICATE_ANSWER', message: 'Answer already submitted' };
    }

    const optionIds = Array.isArray(payload.optionIds)
      ? payload.optionIds.map(String)
      : payload.optionId
      ? [String(payload.optionId)]
      : [];
    const text = typeof payload.text === 'string' ? payload.text : '';

    const result = evaluateAnswer({
      question,
      optionIds,
      text,
      serverReceivedAt,
      releasedAt: this.releasedAt,
      playerRtt: player.rtt,
      currentStreak: player.streak,
    });

    const answerRecord = {
      qIndex: this.currentIndex,
      optionIds,
      text,
      correct: result.correct,
      points: result.points,
      streakBonus: result.streakBonus,
      totalPoints: result.totalPoints,
      responseMs: result.responseMs,
      isPoll: result.isPoll,
    };

    this.currentAnswers.set(player.id, answerRecord);
    player.score += result.totalPoints;
    player.streak = result.nextStreak;
    player.totalResponseMs += result.responseMs;
    player.answers.push({
      qIndex: answerRecord.qIndex,
      optionIds: answerRecord.optionIds,
      text: answerRecord.text,
      correct: answerRecord.correct,
      points: answerRecord.totalPoints,
      streakBonus: answerRecord.streakBonus,
      responseMs: answerRecord.responseMs,
    });
    player.dirty = true;

    this._scheduleCountBroadcast();

    // Early reveal when all connected active players have answered
    const connected = this.getConnectedPlayers();
    if (connected.length > 0 && connected.every((p) => this.currentAnswers.has(p.id))) {
      this._revealCurrentQuestion();
    }

    return { accepted: true, receivedAt: serverReceivedAt };
  }

  _advanceToQuestion(index) {
    this._clearQuestionTimer();
    this.currentIndex = index;
    this.phase = PHASES.QUESTION;
    this.currentAnswers.clear();
    this._lastRevealPayload = null;
    this.releasedAt = Date.now();

    const question = this.questions[index];
    const timeLimitMs = (question.timeLimitSec || 20) * 1000;
    this.remainingQuestionMs = timeLimitMs;

    // CRITICAL: NEVER expose isCorrect or acceptedAnswers to players before REVEAL
    const sanitizedQuestion = this._sanitizeQuestionForPlayers(question, index);
    this.emit('room', 'question:show', sanitizedQuestion);
    this.emit('host', 'answer:count', {
      answered: 0,
      total: this.getConnectedPlayers().length,
    });

    this._startQuestionTimer(timeLimitMs + this.graceMs);
    this._persistBatch();
  }

  _sanitizeQuestionForPlayers(question, index) {
    return {
      index,
      total: this.questions.length,
      type: question.type,
      text: question.text,
      image: question.imageUrl || '',
      options: (question.options || []).map((o) => ({
        id: o.id,
        text: o.text,
      })),
      timeLimit: question.timeLimitSec || 20,
      pointsMultiplier: question.pointsMultiplier ?? 1,
      releasedAt: this.releasedAt,
    };
  }

  _startQuestionTimer(delayMs) {
    this._clearQuestionTimer();
    this.questionTimer = setTimeout(() => {
      if (this.phase === PHASES.QUESTION && !this.paused) {
        this._revealCurrentQuestion();
      }
    }, delayMs);
  }

  _clearQuestionTimer() {
    if (this.questionTimer) {
      clearTimeout(this.questionTimer);
      this.questionTimer = null;
    }
  }

  _revealCurrentQuestion() {
    if (this.phase !== PHASES.QUESTION) return;
    this._clearQuestionTimer();
    this.phase = PHASES.REVEAL;

    const question = this.questions[this.currentIndex];
    const distribution = {};
    for (const opt of question.options || []) {
      distribution[opt.id] = 0;
    }

    for (const ans of this.currentAnswers.values()) {
      if (question.type === 'TYPE_ANSWER') {
        const key = ans.correct ? 'CORRECT' : 'INCORRECT';
        distribution[key] = (distribution[key] || 0) + 1;
      } else {
        for (const optId of ans.optionIds || []) {
          if (distribution[optId] !== undefined) {
            distribution[optId] += 1;
          }
        }
      }
    }

    const correctIds = (question.options || [])
      .filter((o) => o.isCorrect)
      .map((o) => o.id);

    const sorted = sortLeaderboardPlayers(this.getActivePlayers());
    const rankMap = new Map();
    sorted.forEach((p, idx) => rankMap.set(p.id, idx + 1));

    const sharedReveal = {
      index: this.currentIndex,
      type: question.type,
      correctIds,
      acceptedAnswers: question.type === 'TYPE_ANSWER' ? question.acceptedAnswers || [] : [],
      distribution,
      answeredCount: this.currentAnswers.size,
      totalPlayers: this.getActivePlayers().length,
    };
    this._lastRevealPayload = sharedReveal;

    // Broadcast shared reveal to room
    this.emit('room', 'question:reveal', sharedReveal);

    // Send private personal result to each connected player
    for (const p of this.getActivePlayers()) {
      const ans = this.currentAnswers.get(p.id);
      const personalResult = {
        index: this.currentIndex,
        isPoll: question.type === 'POLL',
        answered: Boolean(ans),
        correct: ans ? ans.correct : false,
        points: ans ? ans.totalPoints : 0,
        basePoints: ans ? ans.points : 0,
        streakBonus: ans ? ans.streakBonus : 0,
        streak: p.streak,
        score: p.score,
        rank: rankMap.get(p.id) || null,
      };
      this.emit(`player:${p.id}`, 'player:result', personalResult);
    }

    this._persistBatch();
  }

  _enterLeaderboard() {
    this.phase = PHASES.LEADERBOARD;
    const sorted = sortLeaderboardPlayers(this.getActivePlayers());
    const top5 = sorted.slice(0, 5).map((p, idx) => {
      const rank = idx + 1;
      const prevRank = this.previousRanks.get(p.id);
      const delta = prevRank ? prevRank - rank : 0;
      return {
        playerId: p.id,
        nickname: p.nickname,
        score: p.score,
        streak: p.streak,
        rank,
        delta,
      };
    });

    // Save current ranks for next question's delta
    this.previousRanks.clear();
    sorted.forEach((p, idx) => this.previousRanks.set(p.id, idx + 1));

    this._lastLeaderboardPayload = {
      index: this.currentIndex,
      total: this.questions.length,
      top5,
    };
    this.emit('room', 'leaderboard', this._lastLeaderboardPayload);
    this._persistBatch();
  }

  _enterPodium() {
    this.phase = PHASES.PODIUM;
    const sorted = sortLeaderboardPlayers(this.getActivePlayers());
    const top3 = sorted.slice(0, 3).map((p, idx) => ({
      rank: idx + 1,
      playerId: p.id,
      nickname: p.nickname,
      score: p.score,
      correctCount: p.answers.filter((a) => a.correct).length,
    }));

    this._lastPodiumPayload = {
      gameId: this.gameId,
      title: this.quizSnapshot?.title || 'Quiz Arena',
      top3,
      totalPlayers: sorted.length,
    };

    this.emit('room', 'game:podium', this._lastPodiumPayload);

    // Send each player their personal final rank
    sorted.forEach((p, idx) => {
      this.emit(`player:${p.id}`, 'player:finalRank', {
        rank: idx + 1,
        totalPlayers: sorted.length,
        score: p.score,
        correctCount: p.answers.filter((a) => a.correct).length,
      });
    });

    this._persistBatch();
  }

  _scheduleLobbyBroadcast() {
    if (this._lobbyTimer) return;
    this._lobbyTimer = setTimeout(() => {
      this._lobbyTimer = null;
      const players = this.getActivePlayers().map((p) => ({
        id: p.id,
        nickname: p.nickname,
        connected: p.connected,
      }));
      this.emit('host', 'lobby:players', {
        players,
        count: players.length,
        locked: this.locked,
      });
    }, 500);
  }

  _scheduleCountBroadcast() {
    if (this._countTimer) return;
    this._countTimer = setTimeout(() => {
      this._countTimer = null;
      this.emit('host', 'answer:count', {
        answered: this.currentAnswers.size,
        total: this.getConnectedPlayers().length,
      });
    }, 250);
  }

  _persistBatch() {
    const dirtyPlayers = [];
    for (const p of this.players.values()) {
      if (p.dirty) {
        dirtyPlayers.push({
          id: p.id,
          nickname: p.nickname,
          score: p.score,
          streak: p.streak,
          totalResponseMs: p.totalResponseMs,
          answers: p.answers,
          kicked: p.kicked,
        });
        p.dirty = false;
      }
    }

    this.onPersist({
      gameId: this.gameId,
      phase: this.phase,
      status:
        this.phase === PHASES.ENDED
          ? 'ENDED'
          : this.phase === PHASES.LOBBY
          ? 'LOBBY'
          : this.paused
          ? 'PAUSED'
          : 'LIVE',
      locked: this.locked,
      currentIndex: this.currentIndex,
      startedAt: this.startedAt,
      endedAt: this.endedAt,
      dirtyPlayers,
    }).catch((err) => {
      console.error('[GameEngine] Batch persist failed:', err);
    });
  }

  getHostSnapshot() {
    const question =
      this.currentIndex >= 0 && this.questions[this.currentIndex]
        ? this._sanitizeQuestionForPlayers(this.questions[this.currentIndex], this.currentIndex)
        : null;

    return {
      gameId: this.gameId,
      pin: this.pin,
      title: this.quizSnapshot?.title || '',
      phase: this.phase,
      paused: this.paused,
      locked: this.locked,
      currentIndex: this.currentIndex,
      totalQuestions: this.questions.length,
      players: this.getActivePlayers().map((p) => ({
        id: p.id,
        nickname: p.nickname,
        score: p.score,
        connected: p.connected,
      })),
      answeredCount: this.currentAnswers.size,
      connectedCount: this.getConnectedPlayers().length,
      question,
      reveal: this._lastRevealPayload,
      leaderboard: this._lastLeaderboardPayload,
      podium: this._lastPodiumPayload,
    };
  }

  getPlayerSnapshot(player) {
    const sorted = sortLeaderboardPlayers(this.getActivePlayers());
    const rank = sorted.findIndex((p) => p.id === player.id) + 1;
    const currentQ =
      this.currentIndex >= 0 && this.questions[this.currentIndex]
        ? this._sanitizeQuestionForPlayers(this.questions[this.currentIndex], this.currentIndex)
        : null;

    const currentAns = this.currentAnswers.get(player.id);
    const q = this.questions[this.currentIndex];

    return {
      gameId: this.gameId,
      pin: this.pin,
      title: this.quizSnapshot?.title || '',
      playerId: player.id,
      nickname: player.nickname,
      score: player.score,
      streak: player.streak,
      rank: rank || null,
      totalPlayers: sorted.length,
      phase: this.phase,
      paused: this.paused,
      currentIndex: this.currentIndex,
      totalQuestions: this.questions.length,
      question: this.phase === PHASES.QUESTION ? currentQ : null,
      hasAnswered: Boolean(currentAns),
      reveal:
        this.phase === PHASES.REVEAL && this._lastRevealPayload
          ? {
              ...this._lastRevealPayload,
              personalResult: {
                index: this.currentIndex,
                isPoll: q?.type === 'POLL',
                answered: Boolean(currentAns),
                correct: currentAns ? currentAns.correct : false,
                points: currentAns ? currentAns.totalPoints : 0,
                streakBonus: currentAns ? currentAns.streakBonus : 0,
                streak: player.streak,
                score: player.score,
                rank,
              },
            }
          : null,
      leaderboard: this.phase === PHASES.LEADERBOARD ? this._lastLeaderboardPayload : null,
      podium:
        this.phase === PHASES.PODIUM || this.phase === PHASES.ENDED
          ? this._lastPodiumPayload
          : null,
    };
  }
}
