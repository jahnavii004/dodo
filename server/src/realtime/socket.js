import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { gameManager } from './game.manager.js';
import { registerHostHandlers } from './host.handlers.js';
import { registerPlayerHandlers } from './player.handlers.js';

export function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingInterval: 10000,
    pingTimeout: 5000,
  });

  gameManager.setIo(io);

  io.on('connection', (socket) => {
    registerHostHandlers(io, socket);
    registerPlayerHandlers(io, socket);
  });

  return io;
}
