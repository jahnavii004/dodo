import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Sparkles, ArrowRight, Smartphone, Tv, Trophy, Loader2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useToast } from '../components/ToastProvider';

export default function Join() {
  const { pin: routePin } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [step, setStep] = useState(routePin ? 'NICKNAME' : 'PIN');
  const [pin, setPin] = useState(routePin || '');
  const [gameInfo, setGameInfo] = useState(null);
  const [nickname, setNickname] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (routePin) {
      setPin(routePin);
      setStep('NICKNAME');
      apiRequest(`/games/${routePin}/info`)
        .then((info) => {
          setGameInfo(info);
          setError('');
        })
        .catch((err) => {
          setError(err.message);
        });
    } else {
      setStep('PIN');
    }
  }, [routePin]);

  const handlePinSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const cleanPin = pin.replace(/\s+/g, '');
    if (!/^\d{6}$/.test(cleanPin)) {
      setError('Enter a valid 6-digit Game PIN');
      return;
    }
    setLoading(true);
    try {
      const info = await apiRequest(`/games/${cleanPin}/info`);
      setGameInfo(info);
      navigate(`/join/${cleanPin}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleNicknameSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuggestions([]);
    const cleanNick = nickname.trim();
    if (cleanNick.length < 2 || cleanNick.length > 15) {
      setError('Nickname must be 2–15 characters');
      return;
    }

    setLoading(true);
    try {
      const data = await apiRequest(`/games/${pin}/join`, {
        method: 'POST',
        body: { nickname: cleanNick },
      });
      localStorage.setItem(
        'qa_player_session',
        JSON.stringify({
          gameId: data.gameId,
          pin: data.pin,
          playerId: data.playerId,
          nickname: data.nickname,
          playerToken: data.playerToken,
        })
      );
      addToast(`Joined as ${data.nickname}!`, 'success');
      navigate('/play');
    } catch (err) {
      setError(err.message);
      if (err.details?.suggestions) {
        setSuggestions(err.details.suggestions);
      }
    } finally {
      setLoading(false);
    }
  };

  const savedSession = (() => {
    try {
      return JSON.parse(localStorage.getItem('qa_player_session') || 'null');
    } catch {
      return null;
    }
  })();

  return (
    <div className="min-h-screen bg-arena-gradient text-white flex flex-col">
      <header className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 font-display font-black text-xl sm:text-2xl">
          <span className="w-9 h-9 rounded-xl bg-white text-[#46178F] flex items-center justify-center shadow-lg">
            <Sparkles className="w-5 h-5" />
          </span>
          Quiz Arena
        </Link>
        <div className="flex items-center gap-2 sm:gap-3">
          {savedSession?.pin && (
            <Link
              to="/play"
              className="px-3.5 py-2 rounded-xl bg-amber-400 text-slate-900 font-bold text-xs sm:text-sm hover:bg-amber-300 transition"
            >
              Rejoin #{savedSession.pin}
            </Link>
          )}
          <Link
            to="/login"
            className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 font-bold text-sm transition"
          >
            Host Login
          </Link>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-md bg-white text-slate-900 rounded-3xl shadow-2xl p-6 sm:p-8">
          {step === 'PIN' ? (
            <form onSubmit={handlePinSubmit} className="space-y-4">
              <div className="text-center mb-2">
                <h1 className="font-display font-black text-2xl sm:text-3xl text-[#46178F]">
                  Join a Live Quiz
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Enter the 6-digit Game PIN shown on the host screen
                </p>
              </div>

              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Game PIN"
                className="w-full text-center font-display font-black text-3xl tracking-[0.25em] rounded-2xl border-2 border-slate-300 focus:border-[#46178F] focus:outline-none py-4 px-4 bg-slate-50"
              />

              {error && (
                <p className="text-sm font-semibold text-[#E21B3C] text-center bg-red-50 rounded-xl py-2 px-3">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 rounded-2xl bg-[#46178F] hover:bg-[#381075] text-white font-display font-bold text-lg shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Enter Arena'}
                {!loading && <ArrowRight className="w-5 h-5" />}
              </button>
            </form>
          ) : (
            <form onSubmit={handleNicknameSubmit} className="space-y-4">
              <div className="text-center">
                <span className="inline-block px-3 py-1 rounded-full bg-purple-100 text-[#46178F] font-bold text-xs tracking-wider mb-2">
                  PIN #{pin}
                </span>
                <h1 className="font-display font-black text-2xl text-slate-900">
                  {gameInfo?.title || 'Ready to Play?'}
                </h1>
                <p className="text-sm text-slate-500 mt-1">Pick a nickname (2–15 characters)</p>
              </div>

              <input
                type="text"
                maxLength={15}
                autoFocus
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Your nickname"
                className="w-full text-center font-display font-bold text-2xl rounded-2xl border-2 border-slate-300 focus:border-[#46178F] focus:outline-none py-3.5 px-4 bg-slate-50"
              />

              {error && (
                <div className="text-sm font-semibold text-[#E21B3C] text-center bg-red-50 rounded-xl py-2.5 px-3 space-y-2">
                  <p>{error}</p>
                  {suggestions.length > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <span className="text-xs text-slate-600">Try:</span>
                      {suggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setNickname(s)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-800 text-xs font-bold hover:border-[#46178F]"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 rounded-2xl bg-[#26890C] hover:bg-green-700 text-white font-display font-bold text-lg shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-60"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "OK, Let's Go!"}
              </button>

              <button
                type="button"
                onClick={() => navigate('/')}
                className="w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Use a different PIN
              </button>
            </form>
          )}
        </div>

        {/* How it works */}
        <div className="max-w-3xl w-full grid grid-cols-1 sm:grid-cols-3 gap-4 mt-10">
          {[
            { icon: Tv, title: '1. Project the PIN', desc: 'Host launches a quiz and shares the 6-digit PIN or QR code.' },
            { icon: Smartphone, title: '2. Tap on Mobile', desc: 'Players join with a nickname and answer with shapes & colors.' },
            { icon: Trophy, title: '3. Race the Clock', desc: 'Speed, accuracy, and answer streaks decide the live podium.' },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-2xl bg-white/10 backdrop-blur-sm border border-white/15 p-4 text-center sm:text-left">
              <Icon className="w-6 h-6 text-amber-300 mb-2 mx-auto sm:mx-0" />
              <h2 className="font-display font-bold text-base">{title}</h2>
              <p className="text-xs text-purple-100 mt-1">{desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
