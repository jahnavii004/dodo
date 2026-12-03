import { Game } from '../models/Game.js';
import { Player } from '../models/Player.js';
import { env } from '../config/env.js';
import { LiveGame } from './game.engine.js';

class GameManager {
  constructor() {
    this.gamesByPin = new Map(); // pin -> LiveGame
    this.gamesById = new Map(); // gameId -> LiveGame
    this.io = null;
  }

  setIo(io) {
    this.io = io;
  }

  createEmitter(pin, gameId) {
    return (target, event, payload) => {
      if (!this.io) return;
      if (target === 'room') {
        this.io.to(`game:${pin}`).emit(event, payload);
      } else if (target === 'host') {
        this.io.to(`host:${gameId}`).emit(event, payload);
      } else if (target.startsWith('player:')) {
        const playerId = target.slice(7);
        this.io.to(`player:${playerId}`).emit(event, payload);
      }
    };
  }

  async persistState({ gameId, phase, status, locked, currentIndex, startedAt, endedAt, dirtyPlayers }) {
    await Game.findByIdAndUpdate(gameId, {
      phase,
      status,
      locked,
      currentIndex,
      ...(startedAt ? { startedAt } : {}),
      ...(endedAt ? { endedAt } : {}),
    });

    if (dirtyPlayers && dirtyPlayers.length > 0) {
      const ops = dirtyPlayers.map((p) => ({
        updateOne: {
          filter: { _id: p.id },
          update: {
            $set: {
              nickname: p.nickname,
              score: p.score,
              streak: p.streak,
              totalResponseMs: p.totalResponseMs,
              answers: p.answers,
              kicked: p.kicked,
            },
          },
        },
      }));
      await Player.bulkWrite(ops, { ordered: false });
    }
  }

  createLiveGame(gameDoc) {
    const gameId = String(gameDoc._id);
    const pin = String(gameDoc.pin);
    if (this.gamesById.has(gameId)) {
      return this.gamesById.get(gameId);
    }

    const engine = new LiveGame({
      gameId,
      pin,
      hostId: String(gameDoc.hostId),
      quizSnapshot: gameDoc.quizSnapshot,
      graceMs: env.answerGraceMs,
      maxPlayers: env.maxPlayersPerGame,
      emit: this.createEmitter(pin, gameId),
      onPersist: (snapshot) => this.persistState(snapshot),
      onEnd: async (endedId) => {
        setTimeout(() => {
          const g = this.gamesById.get(endedId);
          if (g && g.phase === 'ENDED') {
            this.gamesById.delete(endedId);
            this.gamesByPin.delete(g.pin);
          }
        }, 60000);
      },
    });

    this.gamesById.set(gameId, engine);
    this.gamesByPin.set(pin, engine);
    return engine;
  }

  async getOrRestoreByPin(pin) {
    const existing = this.gamesByPin.get(String(pin));
    if (existing) return existing;

    const gameDoc = await Game.findOne({
      pin: String(pin),
      status: { $in: ['LOBBY', 'LIVE', 'PAUSED'] },
    }).lean();

    if (!gameDoc) return null;

    const engine = this.createLiveGame(gameDoc);
    engine.phase = gameDoc.phase || 'LOBBY';
    engine.locked = Boolean(gameDoc.locked);
    engine.currentIndex = typeof gameDoc.currentIndex === 'number' ? gameDoc.currentIndex : -1;
    engine.startedAt = gameDoc.startedAt || null;

    const players = await Player.find({ gameId: gameDoc._id }).lean();
    for (const p of players) {
      engine.addOrRestorePlayer(p);
    }

    return engine;
  }

  getByPin(pin) {
    return this.gamesByPin.get(String(pin)) || null;
  }

  getById(gameId) {
    return this.gamesById.get(String(gameId)) || null;
  }

  getLiveMetrics() {
    let liveGames = 0;
    let onlinePlayers = 0;
    const games = [];
    for (const g of this.gamesById.values()) {
      if (g.phase !== 'ENDED') {
        liveGames++;
        const connected = g.getConnectedPlayers().length;
        onlinePlayers += connected;
        games.push({
          gameId: g.gameId,
          pin: g.pin,
          title: g.quizSnapshot?.title || 'Untitled',
          phase: g.phase,
          playersCount: g.getActivePlayers().length,
          connectedCount: connected,
        });
      }
    }
    return { liveGames, onlinePlayers, games };
  }
}

export const gameManager = new GameManager();
