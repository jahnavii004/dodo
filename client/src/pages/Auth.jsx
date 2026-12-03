import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastProvider';

export default function Auth({ mode = 'login' }) {
  const { login, register } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [isRegister, setIsRegister] = useState(mode === 'register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = isRegister
        ? await register(name, email, password)
        : await login(email, password);
      addToast(`Welcome back, ${user.name}!`, 'success');
      navigate(user.role === 'ADMIN' ? '/admin' : '/host/quizzes');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-arena-gradient flex flex-col items-center justify-center p-4">
      <Link
        to="/"
        className="flex items-center gap-2 font-display font-black text-2xl text-white mb-6"
      >
        <span className="w-9 h-9 rounded-xl bg-white text-[#46178F] flex items-center justify-center">
          <Sparkles className="w-5 h-5" />
        </span>
        Quiz Arena
      </Link>

      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl p-7 sm:p-8">
        <h1 className="font-display font-black text-2xl text-slate-900">
          {isRegister ? 'Create Host Account' : 'Host & Admin Sign In'}
        </h1>
        <p className="text-sm text-slate-500 mt-1 mb-6">
          {isRegister
            ? 'Build quizzes, generate with AI, and host live battles.'
            : 'Sign in to manage your quizzes and launch live games.'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ms. Sharma"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm focus:border-[#46178F] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="sharma@demo.com"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm focus:border-[#46178F] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm focus:border-[#46178F] focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-sm font-semibold text-[#E21B3C]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-[#46178F] hover:bg-[#381075] text-white font-display font-bold text-base flex items-center justify-center gap-2 transition disabled:opacity-60"
          >
            {loading && <Loader2 className="w-5 h-5 animate-spin" />}
            {isRegister ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <div className="mt-5 text-center text-sm text-slate-600">
          {isRegister ? 'Already have an account?' : 'New to Quiz Arena?'}{' '}
          <button
            type="button"
            onClick={() => {
              setIsRegister((v) => !v);
              setError('');
            }}
            className="font-bold text-[#46178F] hover:underline"
          >
            {isRegister ? 'Sign In' : 'Register as Host'}
          </button>
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-500 space-y-1">
          <p className="font-bold text-slate-700">Seeded Demo Accounts:</p>
          <p>Host: sharma@demo.com / Host@123</p>
          <p>Admin: admin@demo.com / Admin@123</p>
        </div>
      </div>
    </div>
  );
}
