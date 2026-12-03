import http from 'http';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import app from './app.js';
import { initSocketServer } from './realtime/socket.js';

async function bootstrap() {
  await connectDB();

  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  httpServer.listen(env.port, () => {
    console.log(`[SERVER] Quiz Arena listening on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('[SERVER] Failed to start:', err);
  process.exit(1);
});
