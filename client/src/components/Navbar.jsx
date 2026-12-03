import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Sparkles, Library, LayoutGrid, Shield, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const navLinks = [
    { to: '/host/quizzes', label: 'My Quizzes', icon: LayoutGrid },
    { to: '/library', label: 'Public Library', icon: Library },
    ...(user?.role === 'ADMIN' ? [{ to: '/admin', label: 'Admin', icon: Shield }] : []),
  ];

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="bg-[#46178F] text-white shadow-md sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <Link to={user ? '/host/quizzes' : '/'} className="flex items-center gap-2.5 font-display font-extrabold text-xl tracking-tight">
          <span className="w-9 h-9 rounded-xl bg-white text-[#46178F] flex items-center justify-center shadow">
            <Sparkles className="w-5 h-5" />
          </span>
          <span>Quiz Arena</span>
        </Link>

        {user && (
          <>
            <nav className="hidden md:flex items-center gap-2">
              {navLinks.map(({ to, label, icon: Icon }) => {
                const active = location.pathname.startsWith(to);
                return (
                  <Link
                    key={to}
                    to={to}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition ${
                      active ? 'bg-white text-[#46178F]' : 'text-white/90 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </Link>
                );
              })}
            </nav>

            <div className="hidden md:flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm font-semibold leading-tight">{user.name}</p>
                <p className="text-xs text-purple-200 uppercase tracking-wider">{user.role}</p>
              </div>
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-sm font-semibold transition"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>

            <button
              onClick={() => setOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg hover:bg-white/10"
              aria-label="Toggle Menu"
            >
              {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </>
        )}
      </div>

      {user && open && (
        <div className="md:hidden border-t border-white/15 px-4 py-3 space-y-2 bg-[#381075]">
          {navLinks.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold hover:bg-white/10"
            >
              <Icon className="w-4 h-4" />
              {label}
            </Link>
          ))}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold bg-white/10 hover:bg-white/20"
          >
            <LogOut className="w-4 h-4" />
            Logout ({user.name})
          </button>
        </div>
      )}
    </header>
  );
}
