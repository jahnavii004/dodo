import { hashToken } from '../utils/token.js';
import { gameManager } from './game.manager.js';

export function registerPlayerHandlers(_io, socket) {
  let answerWindowStart = Date.now();
  let answerCountInWindow = 0;

  socket.on('ping:rtt', (payload = {}, ack) => {
    if (typeof ack === 'function') {
      ack({ serverTime: Date.now(), clientTime: payload.clientTime });
    }
  });

  socket.on('rtt:update', ({ rtt } = {}) => {
    if (socket.data.pin && socket.data.playerId) {
      const engine = gameManager.getByPin(socket.data.pin);
      if (engine) engine.setPlayerRtt(socket.data.playerId, Number(rtt));
    }
  });

  socket.on('player:connect', async ({ pin, playerToken, rtt } = {}, ack) => {
    try {
      if (!pin || !playerToken) {
        const err = { ok: false, code: 'VALIDATION_ERROR', message: 'pin and playerToken are required' };
        if (typeof ack === 'function') ack(err);
        return socket.emit('player:error', err);
      }

      const engine = await gameManager.getOrRestoreByPin(pin);
      if (!engine) {
        const err = { ok: false, code: 'GAME_NOT_FOUND', message: 'Game not found or already ended' };
        if (typeof ack === 'function') ack(err);
        return socket.emit('player:error', err);
      }

      const tokenHash = hashToken(playerToken);
      const res = engine.connectPlayer(tokenHash, Number(rtt) || 0);
      if (!res.ok) {
        if (typeof ack === 'function') ack(res);
        return socket.emit('player:error', res);
      }

      socket.data.role = 'PLAYER';
      socket.data.pin = engine.pin;
      socket.data.gameId = engine.gameId;
      socket.data.playerId = res.player.id;

      socket.join(`game:${engine.pin}`);
      socket.join(`player:${res.player.id}`);

      socket.emit('player:state', res.snapshot);
      if (typeof ack === 'function') ack({ ok: true, state: res.snapshot });
    } catch (err) {
      const payload = { ok: false, code: 'SERVER_ERROR', message: err.message };
      if (typeof ack === 'function') ack(payload);
    }
  });

  socket.on('answer:submit', (payload = {}, ack) => {
    // Per-socket rate limit: max 6 answer submissions per 2 seconds
    const now = Date.now();
    if (now - answerWindowStart > 2000) {
      answerWindowStart = now;
      answerCountInWindow = 0;
    }
    answerCountInWindow++;
    if (answerCountInWindow > 6) {
      const rateErr = { accepted: false, code: 'RATE_LIMITED', message: 'Too many submissions' };
      socket.emit('answer:ack', rateErr);
      if (typeof ack === 'function') ack(rateErr);
      return;
    }

    const { pin, playerId } = socket.data;
    if (!pin || !playerId) {
      const err = { accepted: false, code: 'UNAUTHENTICATED', message: 'Player not connected to a game' };
      socket.emit('answer:ack', err);
      if (typeof ack === 'function') ack(err);
      return;
    }

    const engine = gameManager.getByPin(pin);
    if (!engine) {
      const err = { accepted: false, code: 'GAME_NOT_FOUND', message: 'Game not found' };
      socket.emit('answer:ack', err);
      if (typeof ack === 'function') ack(err);
      return;
    }

    const result = engine.submitAnswer(playerId, payload);
    socket.emit('answer:ack', result);
    if (typeof ack === 'function') ack(result);
  });

  socket.on('disconnect', () => {
    if (socket.data.role === 'PLAYER' && socket.data.pin && socket.data.playerId) {
      const engine = gameManager.getByPin(socket.data.pin);
      if (engine) {
        engine.disconnectPlayer(socket.data.playerId);
      }
    }
  });
}
