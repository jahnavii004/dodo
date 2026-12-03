import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '../..');
const serverDir = path.resolve(__dirname, '..');

function runCommand(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: 'inherit', shell: false });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`));
    });
  });
}

async function main() {
  console.log('[RUNNER] Starting mongod...');
  const mongo = spawn(
    'mongod',
    ['--dbpath', path.join(rootDir, 'data', 'db'), '--port', '27017', '--bind_ip', '127.0.0.1'],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  let mongoExited = false;
  mongo.on('exit', (c) => {
    mongoExited = true;
    if (c && c !== 0) console.error(`[MONGO] exited with code ${c}`);
  });

  await new Promise((r) => setTimeout(r, 2500));

  console.log('[RUNNER] Starting Quiz Arena server...');
  const server = spawn('node', ['src/index.js'], {
    cwd: serverDir,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Server startup timed out')), 15000);
    server.stdout.on('data', (chunk) => {
      const text = chunk.toString();
      process.stdout.write(text);
      if (text.includes('listening on')) {
        clearTimeout(timer);
        resolve();
      }
    });
    server.stderr.on('data', (chunk) => {
      process.stderr.write(chunk.toString());
    });
    server.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited prematurely with code ${code}`));
    });
  });

  try {
    console.log('\n[RUNNER] Running E2E verification...');
    await runCommand('node', ['tests/e2e-verify.js'], serverDir);

    console.log('\n[RUNNER] Running 300-player Socket.IO load test...');
    await runCommand('node', [path.join(rootDir, 'loadtest', 'join-and-answer.js'), '300'], rootDir);
  } finally {
    server.kill('SIGTERM');
    if (!mongoExited) mongo.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error('[RUNNER] Failed:', err);
  process.exit(1);
});
