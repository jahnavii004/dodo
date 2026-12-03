import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Quiz } from '../src/models/Quiz.js';
import { Game } from '../src/models/Game.js';
import { Player } from '../src/models/Player.js';
import { hashToken, generatePlayerToken } from '../src/utils/token.js';

async function seed() {
  await connectDB();

  console.log('[SEED] Clearing existing collections...');
  await Promise.all([
    User.deleteMany({}),
    Quiz.deleteMany({}),
    Game.deleteMany({}),
    Player.deleteMany({}),
  ]);

  const [adminHash, hostHash] = await Promise.all([
    bcrypt.hash('Admin@123', 10),
    bcrypt.hash('Host@123', 10),
  ]);

  const [admin, host1, host2] = await User.create([
    {
      name: 'Platform Admin',
      email: 'admin@demo.com',
      passwordHash: adminHash,
      role: 'ADMIN',
    },
    {
      name: 'Ms. Sharma',
      email: 'sharma@demo.com',
      passwordHash: hostHash,
      role: 'HOST',
    },
    {
      name: 'Prof. Alex Rivera',
      email: 'alex@demo.com',
      passwordHash: hostHash,
      role: 'HOST',
    },
  ]);

  const quizzesData = [
    {
      ownerId: host1._id,
      title: 'Operating Systems — Deadlocks & Scheduling',
      description: 'Core OS concepts covering Coffman conditions, banker algorithm, and CPU scheduling.',
      visibility: 'PUBLIC',
      subject: 'Computer Science',
      timesPlayed: 3,
      questions: [
        {
          type: 'MCQ',
          text: 'Which of the following is NOT one of the four Coffman conditions for deadlock?',
          options: [
            { id: 'a', text: 'Mutual Exclusion', isCorrect: false },
            { id: 'b', text: 'Hold and Wait', isCorrect: false },
            { id: 'c', text: 'Preemptive Allocation', isCorrect: true },
            { id: 'd', text: 'Circular Wait', isCorrect: false },
          ],
          timeLimitSec: 20,
          pointsMultiplier: 1,
          order: 0,
        },
        {
          type: 'TRUE_FALSE',
          text: "Banker's Algorithm is used for deadlock avoidance rather than deadlock detection.",
          options: [
            { id: 't', text: 'True', isCorrect: true },
            { id: 'f', text: 'False', isCorrect: false },
          ],
          timeLimitSec: 15,
          pointsMultiplier: 1,
          order: 1,
        },
        {
          type: 'MULTI',
          text: 'Select ALL scheduling algorithms that can suffer from starvation:',
          options: [
            { id: 'a', text: 'Shortest Job First (SJF)', isCorrect: true },
            { id: 'b', text: 'Round Robin (RR)', isCorrect: false },
            { id: 'c', text: 'Priority Scheduling', isCorrect: true },
            { id: 'd', text: 'First Come First Served (FCFS)', isCorrect: false },
          ],
          timeLimitSec: 25,
          pointsMultiplier: 2,
          order: 2,
        },
        {
          type: 'TYPE_ANSWER',
          text: 'What data structure is used to detect cycles in a single-instance resource allocation graph?',
          acceptedAnswers: ['wait-for graph', 'wait for graph', 'rag', 'directed graph'],
          timeLimitSec: 25,
          pointsMultiplier: 1,
          order: 3,
        },
        {
          type: 'POLL',
          text: 'Which OS topic would you like to review next week?',
          options: [
            { id: 'a', text: 'Virtual Memory & Paging', isCorrect: false },
            { id: 'b', text: 'File Systems', isCorrect: false },
            { id: 'c', text: 'Concurrency & Mutexes', isCorrect: false },
          ],
          timeLimitSec: 15,
          pointsMultiplier: 0,
          order: 4,
        },
      ],
    },
    {
      ownerId: host1._id,
      title: 'Modern Web Engineering & HTTP',
      description: 'REST APIs, WebSockets, caching headers, and browser security fundamentals.',
      visibility: 'PUBLIC',
      subject: 'Web Development',
      timesPlayed: 2,
      questions: [
        {
          type: 'MCQ',
          text: 'Which HTTP status code indicates a request succeeded and created a new resource?',
          options: [
            { id: 'a', text: '200 OK', isCorrect: false },
            { id: 'b', text: '201 Created', isCorrect: true },
            { id: 'c', text: '204 No Content', isCorrect: false },
            { id: 'd', text: '301 Moved Permanently', isCorrect: false },
          ],
          timeLimitSec: 15,
          pointsMultiplier: 1,
          order: 0,
        },
        {
          type: 'TYPE_ANSWER',
          text: 'Which protocol upgrades an HTTP/1.1 connection to full-duplex real-time messaging?',
          acceptedAnswers: ['websocket', 'websockets', 'ws'],
          timeLimitSec: 20,
          pointsMultiplier: 1,
          order: 1,
        },
        {
          type: 'TRUE_FALSE',
          text: 'JWT payloads are encrypted by default so clients cannot read their claims.',
          options: [
            { id: 't', text: 'True', isCorrect: false },
            { id: 'f', text: 'False', isCorrect: true },
          ],
          timeLimitSec: 15,
          pointsMultiplier: 2,
          order: 2,
        },
      ],
    },
    {
      ownerId: host1._id,
      title: 'Database Internals & MongoDB',
      description: 'Indexing, aggregation pipelines, ACID vs BASE, and sharding.',
      visibility: 'PRIVATE',
      subject: 'Databases',
      timesPlayed: 1,
      questions: [
        {
          type: 'MCQ',
          text: 'Which index type allows a PIN to be unique ONLY while a game status is active?',
          options: [
            { id: 'a', text: 'Sparse Index', isCorrect: false },
            { id: 'b', text: 'Partial Filter Index', isCorrect: true },
            { id: 'c', text: 'Text Index', isCorrect: false },
            { id: 'd', text: 'Hashed Index', isCorrect: false },
          ],
          timeLimitSec: 20,
          pointsMultiplier: 1,
          order: 0,
        },
        {
          type: 'TRUE_FALSE',
          text: 'MongoDB ObjectIds contain an embedded 4-byte timestamp.',
          options: [
            { id: 't', text: 'True', isCorrect: true },
            { id: 'f', text: 'False', isCorrect: false },
          ],
          timeLimitSec: 15,
          pointsMultiplier: 1,
          order: 1,
        },
      ],
    },
    {
      ownerId: host2._id,
      title: 'Space Exploration & Astrophysics',
      description: 'Solar system, exoplanets, James Webb Space Telescope, and orbital mechanics.',
      visibility: 'PUBLIC',
      subject: 'Science',
      timesPlayed: 4,
      questions: [
        {
          type: 'MCQ',
          text: 'At which Lagrange point does the James Webb Space Telescope orbit?',
          options: [
            { id: 'a', text: 'L1', isCorrect: false },
            { id: 'b', text: 'L2', isCorrect: true },
            { id: 'c', text: 'L4', isCorrect: false },
            { id: 'd', text: 'L5', isCorrect: false },
          ],
          timeLimitSec: 20,
          pointsMultiplier: 1,
          order: 0,
        },
        {
          type: 'MULTI',
          text: 'Which planets in our solar system have ring systems?',
          options: [
            { id: 'a', text: 'Saturn', isCorrect: true },
            { id: 'b', text: 'Jupiter', isCorrect: true },
            { id: 'c', text: 'Uranus', isCorrect: true },
            { id: 'd', text: 'Mars', isCorrect: false },
          ],
          timeLimitSec: 25,
          pointsMultiplier: 2,
          order: 1,
        },
        {
          type: 'TYPE_ANSWER',
          text: 'What is the closest star to Earth after the Sun?',
          acceptedAnswers: ['proxima centauri', 'alpha centauri'],
          timeLimitSec: 20,
          pointsMultiplier: 1,
          order: 2,
        },
      ],
    },
    {
      ownerId: host2._id,
      title: 'Algorithms & Complexity Blitz',
      description: 'Big-O analysis, graph traversal, and dynamic programming.',
      visibility: 'PUBLIC',
      subject: 'Computer Science',
      timesPlayed: 1,
      questions: [
        {
          type: 'MCQ',
          text: 'What is the worst-case time complexity of binary search on a sorted array of N elements?',
          options: [
            { id: 'a', text: 'O(1)', isCorrect: false },
            { id: 'b', text: 'O(log n)', isCorrect: true },
            { id: 'c', text: 'O(n)', isCorrect: false },
            { id: 'd', text: 'O(n log n)', isCorrect: false },
          ],
          timeLimitSec: 15,
          pointsMultiplier: 1,
          order: 0,
        },
        {
          type: 'TRUE_FALSE',
          text: 'Dijkstra algorithm works correctly on graphs with negative edge weights.',
          options: [
            { id: 't', text: 'True', isCorrect: false },
            { id: 'f', text: 'False', isCorrect: true },
          ],
          timeLimitSec: 15,
          pointsMultiplier: 1,
          order: 1,
        },
      ],
    },
    {
      ownerId: host2._id,
      title: 'World Geography & Landmarks',
      description: 'Quick warm-up trivia on capitals, rivers, and famous landmarks.',
      visibility: 'PUBLIC',
      subject: 'Geography',
      timesPlayed: 0,
      questions: [
        {
          type: 'MCQ',
          text: 'Which river flows through Cairo?',
          options: [
            { id: 'a', text: 'Amazon', isCorrect: false },
            { id: 'b', text: 'Nile', isCorrect: true },
            { id: 'c', text: 'Danube', isCorrect: false },
            { id: 'd', text: 'Tigris', isCorrect: false },
          ],
          timeLimitSec: 15,
          pointsMultiplier: 1,
          order: 0,
        },
        {
          type: 'POLL',
          text: 'Which continent would you most like to visit?',
          options: [
            { id: 'a', text: 'Asia', isCorrect: false },
            { id: 'b', text: 'Europe', isCorrect: false },
            { id: 'c', text: 'South America', isCorrect: false },
            { id: 'd', text: 'Antarctica', isCorrect: false },
          ],
          timeLimitSec: 15,
          pointsMultiplier: 0,
          order: 1,
        },
      ],
    },
  ];

  const quizzes = await Quiz.create(quizzesData);

  // Create 3 completed games with realistic player results for reports
  const now = Date.now();

  const game1 = await Game.create({
    quizId: quizzes[0]._id,
    hostId: host1._id,
    pin: '482913',
    status: 'ENDED',
    phase: 'ENDED',
    quizSnapshot: {
      title: quizzes[0].title,
      subject: quizzes[0].subject,
      questions: quizzes[0].questions.map((q) => q.toObject()),
    },
    currentIndex: 4,
    startedAt: new Date(now - 3600 * 1000 * 5),
    endedAt: new Date(now - 3600 * 1000 * 4.8),
  });

  await Player.create([
    {
      gameId: game1._id,
      nickname: 'Aditya',
      tokenHash: hashToken(generatePlayerToken()),
      score: 4320,
      streak: 3,
      totalResponseMs: 18500,
      answers: [
        { qIndex: 0, optionIds: ['c'], correct: true, points: 895, streakBonus: 0, responseMs: 4200 },
        { qIndex: 1, optionIds: ['t'], correct: true, points: 960, streakBonus: 100, responseMs: 2400 },
        { qIndex: 2, optionIds: ['a', 'c'], correct: true, points: 1640, streakBonus: 200, responseMs: 4500 },
        { qIndex: 3, text: 'wait-for graph', correct: true, points: 825, streakBonus: 300, responseMs: 5200 },
        { qIndex: 4, optionIds: ['a'], correct: false, points: 0, streakBonus: 0, responseMs: 2200 },
      ],
    },
    {
      gameId: game1._id,
      nickname: 'Meera',
      tokenHash: hashToken(generatePlayerToken()),
      score: 3180,
      streak: 2,
      totalResponseMs: 24100,
      answers: [
        { qIndex: 0, optionIds: ['c'], correct: true, points: 700, streakBonus: 0, responseMs: 12000 },
        { qIndex: 1, optionIds: ['f'], correct: false, points: 0, streakBonus: 0, responseMs: 3100 },
        { qIndex: 2, optionIds: ['a', 'c'], correct: true, points: 1580, streakBonus: 0, responseMs: 5000 },
        { qIndex: 3, text: 'wait for graph', correct: true, points: 800, streakBonus: 100, responseMs: 2500 },
        { qIndex: 4, optionIds: ['c'], correct: false, points: 0, streakBonus: 0, responseMs: 1500 },
      ],
    },
    {
      gameId: game1._id,
      nickname: 'Kunal',
      tokenHash: hashToken(generatePlayerToken()),
      score: 1720,
      streak: 0,
      totalResponseMs: 29400,
      answers: [
        { qIndex: 0, optionIds: ['a'], correct: false, points: 0, streakBonus: 0, responseMs: 2100 },
        { qIndex: 1, optionIds: ['t'], correct: true, points: 880, streakBonus: 0, responseMs: 3600 },
        { qIndex: 2, optionIds: ['a', 'b'], correct: false, points: 840, streakBonus: 0, responseMs: 8500 },
        { qIndex: 3, text: 'tree', correct: false, points: 0, streakBonus: 0, responseMs: 12000 },
        { qIndex: 4, optionIds: ['b'], correct: false, points: 0, streakBonus: 0, responseMs: 3200 },
      ],
    },
    {
      gameId: game1._id,
      nickname: 'Riya',
      tokenHash: hashToken(generatePlayerToken()),
      score: 1540,
      streak: 0,
      totalResponseMs: 31000,
      answers: [
        { qIndex: 0, optionIds: ['c'], correct: true, points: 790, streakBonus: 0, responseMs: 8400 },
        { qIndex: 1, optionIds: ['t'], correct: true, points: 750, streakBonus: 0, responseMs: 7500 },
        { qIndex: 2, optionIds: ['b'], correct: false, points: 0, streakBonus: 0, responseMs: 6100 },
        { qIndex: 3, text: 'cycle graph', correct: false, points: 0, streakBonus: 0, responseMs: 7000 },
        { qIndex: 4, optionIds: ['a'], correct: false, points: 0, streakBonus: 0, responseMs: 2000 },
      ],
    },
  ]);

  const game2 = await Game.create({
    quizId: quizzes[1]._id,
    hostId: host1._id,
    pin: '739204',
    status: 'ENDED',
    phase: 'ENDED',
    quizSnapshot: {
      title: quizzes[1].title,
      subject: quizzes[1].subject,
      questions: quizzes[1].questions.map((q) => q.toObject()),
    },
    currentIndex: 2,
    startedAt: new Date(now - 86400 * 1000),
    endedAt: new Date(now - 86400 * 1000 + 600000),
  });

  await Player.create([
    {
      gameId: game2._id,
      nickname: 'DevOpsDan',
      tokenHash: hashToken(generatePlayerToken()),
      score: 3650,
      streak: 3,
      totalResponseMs: 9200,
      answers: [
        { qIndex: 0, optionIds: ['b'], correct: true, points: 920, streakBonus: 0, responseMs: 2400 },
        { qIndex: 1, text: 'websocket', correct: true, points: 890, streakBonus: 100, responseMs: 4400 },
        { qIndex: 2, optionIds: ['f'], correct: true, points: 1740, streakBonus: 200, responseMs: 2400 },
      ],
    },
    {
      gameId: game2._id,
      nickname: 'FrontendFay',
      tokenHash: hashToken(generatePlayerToken()),
      score: 2680,
      streak: 1,
      totalResponseMs: 14500,
      answers: [
        { qIndex: 0, optionIds: ['b'], correct: true, points: 860, streakBonus: 0, responseMs: 4200 },
        { qIndex: 1, text: 'sse', correct: false, points: 0, streakBonus: 0, responseMs: 7200 },
        { qIndex: 2, optionIds: ['f'], correct: true, points: 1820, streakBonus: 0, responseMs: 3100 },
      ],
    },
    {
      gameId: game2._id,
      nickname: 'ByteNinja',
      tokenHash: hashToken(generatePlayerToken()),
      score: 1620,
      streak: 0,
      totalResponseMs: 16300,
      answers: [
        { qIndex: 0, optionIds: ['a'], correct: false, points: 0, streakBonus: 0, responseMs: 5300 },
        { qIndex: 1, text: 'websockets', correct: true, points: 820, streakBonus: 0, responseMs: 7200 },
        { qIndex: 2, optionIds: ['t'], correct: false, points: 0, streakBonus: 0, responseMs: 3800 },
      ],
    },
  ]);

  const game3 = await Game.create({
    quizId: quizzes[3]._id,
    hostId: host2._id,
    pin: '510847',
    status: 'ENDED',
    phase: 'ENDED',
    quizSnapshot: {
      title: quizzes[3].title,
      subject: quizzes[3].subject,
      questions: quizzes[3].questions.map((q) => q.toObject()),
    },
    currentIndex: 2,
    startedAt: new Date(now - 86400 * 1000 * 2),
    endedAt: new Date(now - 86400 * 1000 * 2 + 480000),
  });

  await Player.create([
    {
      gameId: game3._id,
      nickname: 'AstroNerd',
      tokenHash: hashToken(generatePlayerToken()),
      score: 3640,
      streak: 3,
      totalResponseMs: 10100,
      answers: [
        { qIndex: 0, optionIds: ['b'], correct: true, points: 930, streakBonus: 0, responseMs: 2800 },
        { qIndex: 1, optionIds: ['a', 'b', 'c'], correct: true, points: 1780, streakBonus: 100, responseMs: 5500 },
        { qIndex: 2, text: 'proxima centauri', correct: true, points: 930, streakBonus: 200, responseMs: 1800 },
      ],
    },
    {
      gameId: game3._id,
      nickname: 'StarGazer',
      tokenHash: hashToken(generatePlayerToken()),
      score: 1680,
      streak: 0,
      totalResponseMs: 18400,
      answers: [
        { qIndex: 0, optionIds: ['b'], correct: true, points: 810, streakBonus: 0, responseMs: 7600 },
        { qIndex: 1, optionIds: ['a', 'c'], correct: false, points: 870, streakBonus: 0, responseMs: 6800 },
        { qIndex: 2, text: 'sirius', correct: false, points: 0, streakBonus: 0, responseMs: 4000 },
      ],
    },
  ]);

  console.log('[SEED] Seeded successfully:');
  console.log('  Admin : admin@demo.com / Admin@123');
  console.log('  Host 1: sharma@demo.com / Host@123');
  console.log('  Host 2: alex@demo.com / Host@123');
  console.log(`  Quizzes: ${quizzes.length}, Completed Games: 3`);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('[SEED] Failed:', err);
  process.exit(1);
});
