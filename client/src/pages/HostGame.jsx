import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import {
  Lock,
  Unlock,
  Play,
  SkipForward,
  ArrowRight,
  Users,
  Volume2,
  VolumeX,
  UserX,
  BarChart3,
  Check,
  Loader2,
  StopCircle,
} from 'lucide-react';
import { createSocket } from '../lib/socket';
import { getToken } from '../lib/api';
import { OPTION_THEMES, ShapeIcon } from '../components/AnswerButton';
import TimerRing from '../components/TimerRing';
import Leaderboard from '../components/Leaderboard';
import Podium from '../components/Podium';
import { soundFX } from '../lib/sound';
import { useToast } from '../components/ToastProvider';

export default function HostGame() {
  const { pin } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const socketRef = useRef(null);

  const [state, setState] = useState(null);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [connectedCount, setConnectedCount] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const token = getToken();
    if (!token) {
      navigate('/login');
      return;
    }

    const socket = createSocket({ token });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('host:connect', { pin, token });
    });

    socket.on('host:state', (snapshot) => {
      setError('');
      setState(snapshot);
      setAnsweredCount(snapshot.answeredCount || 0);
      setConnectedCount(snapshot.connectedCount || 0);
    });

    socket.on('host:error', (err) => {
      setError(err.message || 'Host connection error');
    });

    socket.on('lobby:players', ({ players, locked }) => {
      setState((prev) => (prev ? { ...prev, players, locked } : prev));
    });

    socket.on('question:show', (question) => {
      setAnsweredCount(0);
      setState((prev) =>
        prev
          ? {
              ...prev,
              phase: 'QUESTION',
              currentIndex: question.index,
              question,
              reveal: null,
            }
          : prev
      );
    });

    socket.on('answer:count', ({ answered, total }) => {
      setAnsweredCount(answered);
      setConnectedCount(total);
    });

    socket.on('question:reveal', (reveal) => {
      soundFX.reveal(soundEnabled);
      setState((prev) => (prev ? { ...prev, phase: 'REVEAL', reveal } : prev));
    });

    socket.on('leaderboard', (leaderboard) => {
      setState((prev) => (prev ? { ...prev, phase: 'LEADERBOARD', leaderboard } : prev));
    });

    socket.on('game:podium', (podium) => {
      setState((prev) => (prev ? { ...prev, phase: 'PODIUM', podium } : prev));
    });

    socket.on('game:ended', (payload) => {
      setState((prev) =>
        prev
          ? {
              ...prev,
              phase: 'ENDED',
              podium: payload?.podium || prev.podium,
            }
          : prev
      );
    });

    return () => {
      socket.disconnect();
    };
  }, [pin, navigate]);

  const emitHost = (event, payload = {}) => {
    socketRef.current?.emit(event, { pin, ...payload }, (ack) => {
      if (ack && ack.ok === false && ack.message) {
        addToast(ack.message, 'error');
      }
    });
  };

  if (error) {
    return (
      <div className="min-h-screen bg-arena-purple text-white flex flex-col items-center justify-center p-6 text-center">
        <h1 className="font-display font-black text-3xl mb-2">Cannot Connect Host Screen</h1>
        <p className="text-purple-200 mb-6">{error}</p>
        <Link to="/host/quizzes" className="px-6 py-3 rounded-xl bg-white text-[#46178F] font-bold">
          Back to My Quizzes
        </Link>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen bg-arena-purple text-white flex flex-col items-center justify-center p-6">
        <Loader2 className="w-10 h-10 animate-spin mb-3" />
        <p className="font-semibold text-lg">Launching Arena #{pin}...</p>
      </div>
    );
  }

  const joinUrl = `${window.location.origin}/join/${state.pin}`;
  const phase = state.phase;
  const q = state.question;

  return (
    <div className="min-h-screen bg-arena-gradient text-white flex flex-col">
      {/* Projector Top Controls Bar */}
      <header className="px-6 py-3.5 bg-black/25 backdrop-blur-sm flex flex-wrap items-center justify-between gap-4 border-b border-white/10">
        <div className="flex items-center gap-4">
          <span className="font-display font-black text-xl tracking-tight">Quiz Arena</span>
          <span className="px-3 py-1 rounded-lg bg-white/15 font-mono font-bold text-sm">
            PIN: {state.pin}
          </span>
          <span className="hidden sm:inline text-sm text-purple-200 font-semibold truncate max-w-xs">
            {state.title}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setSoundEnabled((v) => !v)}
            className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 transition"
            title={soundEnabled ? 'Mute sound' : 'Unmute sound'}
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>

          {phase === 'LOBBY' && (
            <>
              <button
                onClick={() => emitHost('host:lock', { locked: !state.locked })}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 font-bold text-sm"
              >
                {state.locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                {state.locked ? 'Locked' : 'Lock Lobby'}
              </button>
              <button
                onClick={() => emitHost('host:start')}
                disabled={(state.players || []).length === 0}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#26890C] hover:bg-green-700 disabled:opacity-50 font-display font-bold text-sm shadow-lg"
              >
                <Play className="w-4 h-4 fill-white" /> Start Game
              </button>
            </>
          )}

          {phase === 'QUESTION' && (
            <button
              onClick={() => emitHost('host:skip')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-[#46178F] font-bold text-sm shadow"
            >
              <SkipForward className="w-4 h-4" /> Skip Timer
            </button>
          )}

          {(phase === 'REVEAL' || phase === 'LEADERBOARD') && (
            <button
              onClick={() => emitHost('host:next')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-white text-[#46178F] font-display font-bold text-sm shadow-lg"
            >
              Next <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {phase !== 'ENDED' && (
            <button
              onClick={() => {
                if (window.confirm('End this live game now?')) emitHost('host:end');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E21B3C] hover:bg-red-700 font-bold text-sm"
            >
              <StopCircle className="w-4 h-4" /> End
            </button>
          )}

          {(phase === 'PODIUM' || phase === 'ENDED') && (
            <Link
              to={`/host/reports/${state.gameId}`}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-300 text-slate-900 font-display font-bold text-sm shadow-lg"
            >
              <BarChart3 className="w-4 h-4" /> Full Report
            </Link>
          )}
        </div>
      </header>

      {/* Main Projector Canvas */}
      <main className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10">
        {phase === 'LOBBY' && (
          <div className="max-w-5xl w-full space-y-8">
            <div className="bg-white text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-8">
              <div className="space-y-2 text-center md:text-left">
                <p className="text-sm font-bold uppercase tracking-widest text-slate-500">
                  Join at {window.location.host} with Game PIN:
                </p>
                <div className="font-display font-black text-5xl sm:text-7xl tracking-[0.12em] text-[#46178F]">
                  {state.pin.slice(0, 3)} {state.pin.slice(3)}
                </div>
                <p className="text-sm font-semibold text-slate-500">
                  {state.locked ? 'Lobby is currently locked' : 'Waiting for players to join...'}
                </p>
              </div>

              <div className="p-3 bg-white rounded-2xl border-2 border-slate-200 shadow-inner">
                <QRCodeCanvas value={joinUrl} size={156} />
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 font-display font-bold text-xl">
                  <Users className="w-6 h-6 text-amber-300" />
                  {(state.players || []).length} Players Joined
                </span>
              </div>

              {(state.players || []).length === 0 ? (
                <div className="rounded-2xl bg-white/10 border border-white/15 p-10 text-center text-purple-200 font-semibold text-lg">
                  Share the PIN or QR code — nicknames will appear here live!
                </div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {(state.players || []).map((p) => (
                    <div
                      key={p.id}
                      className="group inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 font-display font-bold text-lg"
                    >
                      <span>{p.nickname}</span>
                      <button
                        onClick={() => emitHost('host:kick', { playerId: p.id })}
                        title={`Kick ${p.nickname}`}
                        className="opacity-60 hover:opacity-100 text-red-300 hover:text-red-200"
                      >
                        <UserX className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {(phase === 'QUESTION' || phase === 'REVEAL') && q && (
          <div className="max-w-6xl w-full space-y-8">
            <div className="flex items-center justify-between gap-4">
              <span className="px-4 py-1.5 rounded-full bg-white/15 font-bold text-sm">
                Question {q.index + 1} of {q.total} • {q.type}
              </span>
              {q.pointsMultiplier === 2 && (
                <span className="px-4 py-1.5 rounded-full bg-amber-400 text-slate-900 font-display font-black text-sm">
                  2× DOUBLE POINTS
                </span>
              )}
            </div>

            {/* Big Projector Question Card */}
            <div className="bg-white text-slate-900 rounded-3xl p-8 sm:p-10 shadow-2xl text-center space-y-5">
              <h1 className="font-display font-black text-3xl sm:text-5xl leading-tight">
                {q.text}
              </h1>
              {q.image && (
                <img
                  src={q.image}
                  alt="Question visual"
                  className="max-h-64 mx-auto rounded-2xl object-contain"
                />
              )}
            </div>

            {phase === 'QUESTION' ? (
              <div className="flex items-center justify-between gap-6">
                <TimerRing releasedAt={q.releasedAt} timeLimitSec={q.timeLimit} size={108} />

                <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(q.options || []).map((opt, idx) => {
                    const theme = OPTION_THEMES[idx % OPTION_THEMES.length];
                    return (
                      <div
                        key={opt.id}
                        className={`${theme.bg} rounded-2xl px-6 py-5 flex items-center gap-4 shadow-xl`}
                      >
                        <span className="w-10 h-10 rounded-xl bg-black/20 flex items-center justify-center shrink-0">
                          <ShapeIcon shape={theme.shape} className="w-6 h-6 text-white" />
                        </span>
                        <span className="font-display font-bold text-xl sm:text-2xl text-white">
                          {opt.text}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="text-center bg-white/15 rounded-2xl px-6 py-4 shrink-0">
                  <div className="font-display font-black text-4xl tabular-nums">
                    {answeredCount}
                    <span className="text-lg text-purple-200 font-bold">
                      /{connectedCount || state.players?.length || 0}
                    </span>
                  </div>
                  <div className="text-xs font-bold uppercase tracking-wider text-purple-200 mt-1">
                    Answered
                  </div>
                </div>
              </div>
            ) : (
              /* REVEAL DISTRIBUTION BAR CHART */
              <div className="bg-white/10 backdrop-blur-sm border border-white/15 rounded-3xl p-6 sm:p-8 space-y-5">
                {q.type === 'TYPE_ANSWER' ? (
                  <div className="text-center space-y-3">
                    <p className="text-sm uppercase font-bold tracking-wider text-purple-200">
                      Accepted Answers
                    </p>
                    <div className="flex flex-wrap justify-center gap-2">
                      {(state.reveal?.acceptedAnswers || []).map((ans) => (
                        <span
                          key={ans}
                          className="px-4 py-2 rounded-xl bg-[#26890C] text-white font-display font-bold text-xl"
                        >
                          ✓ {ans}
                        </span>
                      ))}
                    </div>
                    <p className="text-lg font-bold">
                      Correct: {state.reveal?.distribution?.CORRECT || 0} • Incorrect:{' '}
                      {state.reveal?.distribution?.INCORRECT || 0}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                    {(q.options || []).map((opt, idx) => {
                      const theme = OPTION_THEMES[idx % OPTION_THEMES.length];
                      const count = state.reveal?.distribution?.[opt.id] || 0;
                      const maxCount = Math.max(
                        1,
                        ...Object.values(state.reveal?.distribution || { a: 1 })
                      );
                      const pct = Math.round((count / maxCount) * 100);
                      const isCorrect = (state.reveal?.correctIds || []).includes(opt.id);

                      return (
                        <div key={opt.id} className="space-y-2">
                          <div className="h-36 bg-black/20 rounded-2xl flex items-end p-2">
                            <div
                              style={{ height: `${Math.max(12, pct)}%` }}
                              className={`w-full ${theme.bg} rounded-xl transition-all duration-500 flex items-start justify-center pt-2 font-display font-black text-xl`}
                            >
                              {count}
                            </div>
                          </div>
                          <div
                            className={`rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 font-bold text-sm ${
                              isCorrect
                                ? 'bg-[#26890C] text-white ring-2 ring-white'
                                : q.type === 'POLL'
                                ? 'bg-white/20 text-white'
                                : 'bg-white/10 text-white/60'
                            }`}
                          >
                            <span className="truncate">{opt.text}</span>
                            {isCorrect && <Check className="w-5 h-5 shrink-0 stroke-[3]" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {phase === 'LEADERBOARD' && (
          <div className="w-full max-w-3xl space-y-6 text-center">
            <h2 className="font-display font-black text-3xl sm:text-5xl">Top 5 Leaderboard</h2>
            <Leaderboard top5={state.leaderboard?.top5 || []} />
          </div>
        )}

        {(phase === 'PODIUM' || phase === 'ENDED') && (
          <Podium podium={state.podium} soundEnabled={soundEnabled} />
        )}
      </main>
    </div>
  );
}
