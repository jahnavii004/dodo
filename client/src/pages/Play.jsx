import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flame, CheckCircle2, XCircle, Clock, Trophy, WifiOff, Loader2, Send } from 'lucide-react';
import { createSocket } from '../lib/socket';
import AnswerButton from '../components/AnswerButton';
import TimerRing from '../components/TimerRing';
import { useToast } from '../components/ToastProvider';

export default function Play() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const socketRef = useRef(null);

  const session = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('qa_player_session') || 'null');
    } catch {
      return null;
    }
  }, []);

  const [state, setState] = useState(null);
  const [question, setQuestion] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [typedText, setTypedText] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [ackError, setAckError] = useState('');
  const [personalResult, setPersonalResult] = useState(null);
  const [finalRank, setFinalRank] = useState(null);
  const [kickedMsg, setKickedMsg] = useState('');
  const [connError, setConnError] = useState('');

  useEffect(() => {
    if (!session?.pin || !session?.playerToken) {
      navigate('/');
      return;
    }

    const socket = createSocket();
    socketRef.current = socket;

    const connectWithRtt = () => {
      const start = Date.now();
      socket.emit('ping:rtt', { clientTime: start }, () => {
        const rtt = Date.now() - start;
        socket.emit('player:connect', {
          pin: session.pin,
          playerToken: session.playerToken,
          rtt,
        });
      });
    };

    socket.on('connect', connectWithRtt);

    socket.on('player:state', (snapshot) => {
      setConnError('');
      setState(snapshot);
      if (snapshot.question) {
        setQuestion(snapshot.question);
        setSubmitted(Boolean(snapshot.hasAnswered));
      }
      if (snapshot.reveal?.personalResult) {
        setPersonalResult(snapshot.reveal.personalResult);
      }
    });

    socket.on('player:error', (err) => {
      setConnError(err.message || 'Connection error');
    });

    socket.on('question:show', (q) => {
      setQuestion(q);
      setSelectedIds([]);
      setTypedText('');
      setSubmitted(false);
      setAckError('');
      setPersonalResult(null);
      setState((prev) => (prev ? { ...prev, phase: 'QUESTION', paused: false } : prev));
    });

    socket.on('answer:ack', (ack) => {
      if (!ack.accepted) {
        setAckError(ack.message || 'Answer rejected');
        if (ack.code === 'ANSWER_WINDOW_CLOSED') {
          setSubmitted(false);
        }
      }
    });

    socket.on('question:reveal', () => {
      setState((prev) => (prev ? { ...prev, phase: 'REVEAL' } : prev));
    });

    socket.on('player:result', (res) => {
      setPersonalResult(res);
      setState((prev) =>
        prev
          ? {
              ...prev,
              phase: 'REVEAL',
              score: res.score,
              streak: res.streak,
              rank: res.rank,
            }
          : prev
      );
    });

    socket.on('leaderboard', () => {
      setState((prev) => (prev ? { ...prev, phase: 'LEADERBOARD' } : prev));
    });

    socket.on('game:podium', (podium) => {
      setState((prev) => (prev ? { ...prev, phase: 'PODIUM', podium } : prev));
    });

    socket.on('player:finalRank', (info) => {
      setFinalRank(info);
    });

    socket.on('game:paused', () => {
      setState((prev) => (prev ? { ...prev, paused: true } : prev));
    });

    socket.on('game:resumed', () => {
      setState((prev) => (prev ? { ...prev, paused: false } : prev));
    });

    socket.on('game:ended', () => {
      setState((prev) => (prev ? { ...prev, phase: 'ENDED' } : prev));
    });

    socket.on('player:kicked', (payload) => {
      setKickedMsg(payload?.message || 'You were removed by the host');
      localStorage.removeItem('qa_player_session');
    });

    return () => {
      socket.disconnect();
    };
  }, [navigate, session]);

  const submitAnswer = (optionIdsOverride = null) => {
    if (!socketRef.current || !question || submitted) return;
    const optionIds = optionIdsOverride ?? selectedIds;
    setSubmitted(true); // Immediate optimistic lock (<200ms feedback)
    setAckError('');
    socketRef.current.emit('answer:submit', {
      questionIndex: question.index,
      optionIds,
      text: typedText,
      clientElapsedMs: Date.now() - (question.releasedAt || Date.now()),
    });
  };

  const handleOptionTap = (optId) => {
    if (submitted) return;
    if (question.type === 'MULTI') {
      setSelectedIds((prev) =>
        prev.includes(optId) ? prev.filter((x) => x !== optId) : [...prev, optId]
      );
    } else {
      setSelectedIds([optId]);
      submitAnswer([optId]);
    }
  };

  if (kickedMsg) {
    return (
      <div className="min-h-screen bg-[#E21B3C] text-white flex flex-col items-center justify-center p-6 text-center">
        <XCircle className="w-16 h-16 mb-4" />
        <h1 className="font-display font-black text-2xl mb-2">Removed from Game</h1>
        <p className="text-white/90 mb-6">{kickedMsg}</p>
        <button
          onClick={() => navigate('/')}
          className="px-6 py-3 rounded-2xl bg-white text-[#E21B3C] font-bold"
        >
          Back to Home
        </button>
      </div>
    );
  }

  if (connError) {
    return (
      <div className="min-h-screen bg-arena-purple text-white flex flex-col items-center justify-center p-6 text-center">
        <WifiOff className="w-14 h-14 mb-4 text-amber-300" />
        <h1 className="font-display font-black text-2xl mb-2">Game Unavailable</h1>
        <p className="text-purple-200 mb-6">{connError}</p>
        <button
          onClick={() => {
            localStorage.removeItem('qa_player_session');
            navigate('/');
          }}
          className="px-6 py-3 rounded-2xl bg-white text-[#46178F] font-bold"
        >
          Join Another Game
        </button>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen bg-arena-purple text-white flex flex-col items-center justify-center p-6">
        <Loader2 className="w-10 h-10 animate-spin mb-3" />
        <p className="font-semibold">Connecting to Arena...</p>
      </div>
    );
  }

  const phase = state.phase;

  return (
    <div className="min-h-screen bg-arena-purple text-white flex flex-col">
      {/* Top compact player bar */}
      <header className="px-4 py-3 bg-black/20 flex items-center justify-between">
        <div className="min-w-0">
          <p className="font-display font-bold text-base truncate">{state.nickname}</p>
          <p className="text-xs text-purple-200">PIN #{state.pin}</p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {state.streak >= 2 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-500 text-white text-xs font-bold">
              <Flame className="w-3.5 h-3.5 fill-white" />
              {state.streak}
            </span>
          )}
          <span className="px-3 py-1 rounded-xl bg-white text-[#46178F] font-display font-black text-sm tabular-nums">
            {(state.score || 0).toLocaleString()} pts
          </span>
        </div>
      </header>

      {state.paused && (
        <div className="bg-amber-400 text-slate-900 text-center py-2.5 px-4 font-bold text-sm">
          Waiting for host to reconnect... Timer paused.
        </div>
      )}

      <main className="flex-1 flex flex-col items-center justify-center p-4">
        {phase === 'LOBBY' && (
          <div className="text-center max-w-sm space-y-4">
            <div className="w-20 h-20 rounded-3xl bg-white/15 flex items-center justify-center mx-auto animate-bounce">
              <CheckCircle2 className="w-11 h-11 text-green-300" />
            </div>
            <h1 className="font-display font-black text-3xl">You&apos;re in!</h1>
            <p className="text-purple-100">
              See your nickname <span className="font-bold text-white">{state.nickname}</span> on the
              host screen? Get ready!
            </p>
          </div>
        )}

        {phase === 'QUESTION' && question && (
          <div className="w-full max-w-lg space-y-4">
            <div className="flex items-center justify-between bg-white/10 rounded-2xl px-4 py-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-purple-200">
                  Question {question.index + 1} of {question.total}
                </p>
                <p className="text-sm font-semibold text-white">
                  {question.type === 'MULTI'
                    ? 'Select all correct answers'
                    : question.type === 'POLL'
                    ? 'Poll — share your opinion'
                    : question.pointsMultiplier === 2
                    ? 'Double Points!'
                    : 'Look at the screen & tap fast!'}
                </p>
              </div>
              <TimerRing
                releasedAt={question.releasedAt}
                timeLimitSec={question.timeLimit}
                paused={state.paused}
                size={64}
              />
            </div>

            {ackError && (
              <div className="rounded-xl bg-[#E21B3C] px-4 py-3 text-center font-bold text-sm">
                {ackError}
              </div>
            )}

            {submitted ? (
              <div className="rounded-3xl bg-white/15 border border-white/20 p-8 text-center space-y-3">
                <Clock className="w-12 h-12 mx-auto text-amber-300 animate-pulse" />
                <h2 className="font-display font-black text-2xl">Answer Locked!</h2>
                <p className="text-sm text-purple-100">Waiting for other players...</p>
              </div>
            ) : question.type === 'TYPE_ANSWER' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (typedText.trim()) submitAnswer([]);
                }}
                className="space-y-3"
              >
                <input
                  type="text"
                  autoFocus
                  value={typedText}
                  onChange={(e) => setTypedText(e.target.value)}
                  placeholder="Type your answer..."
                  className="w-full rounded-2xl bg-white text-slate-900 font-bold text-xl px-5 py-4 focus:outline-none shadow-lg"
                />
                <button
                  type="submit"
                  disabled={!typedText.trim()}
                  className="w-full min-h-[64px] rounded-2xl bg-[#26890C] hover:bg-green-700 disabled:opacity-50 font-display font-black text-lg flex items-center justify-center gap-2 shadow-lg"
                >
                  <Send className="w-5 h-5" /> Submit Answer
                </button>
              </form>
            ) : (
              <div className="space-y-3">
                {(question.options || []).map((opt, idx) => (
                  <AnswerButton
                    key={opt.id}
                    index={idx}
                    text={opt.text}
                    selected={selectedIds.includes(opt.id)}
                    onClick={() => handleOptionTap(opt.id)}
                  />
                ))}

                {question.type === 'MULTI' && (
                  <button
                    type="button"
                    disabled={selectedIds.length === 0}
                    onClick={() => submitAnswer(selectedIds)}
                    className="w-full min-h-[64px] rounded-2xl bg-white text-[#46178F] disabled:opacity-50 font-display font-black text-lg shadow-lg mt-2"
                  >
                    Submit Selection ({selectedIds.length})
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {phase === 'REVEAL' && (
          <div
            className={`w-full max-w-md rounded-3xl p-8 text-center shadow-2xl space-y-4 ${
              personalResult?.isPoll
                ? 'bg-[#1368CE]'
                : personalResult?.correct
                ? 'bg-[#26890C]'
                : 'bg-[#E21B3C]'
            }`}
          >
            {personalResult?.isPoll ? (
              <>
                <CheckCircle2 className="w-16 h-16 mx-auto" />
                <h2 className="font-display font-black text-3xl">Vote Recorded!</h2>
                <p className="text-white/90">Polls keep your streak intact.</p>
              </>
            ) : personalResult?.correct ? (
              <>
                <CheckCircle2 className="w-16 h-16 mx-auto" />
                <h2 className="font-display font-black text-3xl">Correct!</h2>
                <div className="inline-block px-5 py-2 rounded-2xl bg-black/20 font-display font-black text-2xl">
                  +{personalResult.points} pts
                </div>
                {personalResult.streakBonus > 0 && (
                  <p className="text-amber-200 font-bold text-sm">
                    Includes +{personalResult.streakBonus} streak bonus!
                  </p>
                )}
              </>
            ) : (
              <>
                <XCircle className="w-16 h-16 mx-auto" />
                <h2 className="font-display font-black text-3xl">
                  {personalResult?.answered ? 'Not Quite!' : "Time's Up!"}
                </h2>
                <p className="text-white/90">Stay sharp for the next question!</p>
              </>
            )}

            {personalResult?.rank && (
              <p className="text-sm font-bold pt-2 text-white/90">
                Current Rank: #{personalResult.rank} • Total: {personalResult.score?.toLocaleString()} pts
              </p>
            )}
          </div>
        )}

        {phase === 'LEADERBOARD' && (
          <div className="text-center max-w-sm space-y-4">
            <Trophy className="w-16 h-16 mx-auto text-amber-300" />
            <h2 className="font-display font-black text-3xl">Check the Leaderboard!</h2>
            <div className="rounded-2xl bg-white/15 px-6 py-4 space-y-1">
              <p className="text-sm text-purple-200">Your Score</p>
              <p className="font-display font-black text-3xl">
                {(state.score || 0).toLocaleString()} pts
              </p>
              {state.rank && <p className="text-sm font-bold text-amber-300">Rank #{state.rank}</p>}
            </div>
          </div>
        )}

        {(phase === 'PODIUM' || phase === 'ENDED') && (
          <div className="text-center max-w-sm space-y-5">
            <Trophy className="w-20 h-20 mx-auto text-amber-300" />
            <h1 className="font-display font-black text-3xl">Game Over!</h1>
            <div className="rounded-3xl bg-white text-slate-900 p-6 shadow-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Final Standing
              </p>
              <p className="font-display font-black text-5xl text-[#46178F]">
                #{finalRank?.rank || state.rank || '-'}
              </p>
              <p className="font-bold text-lg text-slate-700">
                {(finalRank?.score ?? state.score ?? 0).toLocaleString()} points
              </p>
              {finalRank?.correctCount !== undefined && (
                <p className="text-xs text-slate-500">
                  {finalRank.correctCount} correct answers
                </p>
              )}
            </div>
            <button
              onClick={() => {
                localStorage.removeItem('qa_player_session');
                navigate('/');
              }}
              className="w-full py-3.5 rounded-2xl bg-white/15 hover:bg-white/25 font-bold"
            >
              Play Another Game
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
