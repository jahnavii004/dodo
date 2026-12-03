import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Copy, Play, Eye, X } from 'lucide-react';
import Navbar from '../components/Navbar';
import { apiRequest } from '../lib/api';
import { useToast } from '../components/ToastProvider';

const SUBJECTS = ['ALL', 'Computer Science', 'Web Development', 'Science', 'Geography', 'General'];

export default function Library() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [quizzes, setQuizzes] = useState([]);
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState(null);

  const loadLibrary = async (q = search, subj = subject) => {
    setLoading(true);
    try {
      const data = await apiRequest(
        `/library?search=${encodeURIComponent(q)}&subject=${encodeURIComponent(subj)}`
      );
      setQuizzes(data.items || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLibrary('', 'ALL');
  }, []);

  const handleCopy = async (quizId) => {
    try {
      const copy = await apiRequest(`/quizzes/${quizId}/duplicate`, { method: 'POST' });
      addToast('Copied to My Quizzes!', 'success');
      navigate(`/host/quizzes/${copy._id}/edit`);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleHost = async (quizId) => {
    try {
      const game = await apiRequest('/games', { method: 'POST', body: { quizId } });
      navigate(`/host/game/${game.pin}`);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-900">
            Public Quiz Library
          </h1>
          <p className="text-sm text-slate-500">
            Discover community quizzes, preview questions, copy to customize, or host right away
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-3 md:items-center justify-between">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadLibrary(search, subject);
            }}
            className="flex gap-2 max-w-md w-full"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search public quizzes..."
                className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-[#46178F] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#46178F] text-white text-sm font-bold"
            >
              Search
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {SUBJECTS.map((s) => (
              <button
                key={s}
                onClick={() => {
                  setSubject(s);
                  loadLibrary(search, s);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition ${
                  subject === s
                    ? 'bg-[#46178F] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:border-[#46178F]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-48 rounded-2xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : quizzes.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
            No public quizzes match your search.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {quizzes.map((q) => (
              <div
                key={q._id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-[#46178F] mb-2">
                    <span className="px-2.5 py-1 rounded-full bg-purple-50">{q.subject}</span>
                    <span className="text-slate-400">{q.questions?.length || 0} Qs</span>
                  </div>
                  <h2 className="font-display font-bold text-lg text-slate-900">{q.title}</h2>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2">{q.description}</p>
                  <p className="text-xs text-slate-400 mt-2">
                    By {q.ownerId?.name || 'Community Host'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleHost(q._id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#26890C] hover:bg-green-700 text-white text-sm font-bold"
                  >
                    <Play className="w-4 h-4 fill-white" /> Host
                  </button>
                  <button
                    onClick={() => handleCopy(q._id)}
                    className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl bg-purple-50 text-[#46178F] hover:bg-purple-100 text-sm font-bold"
                  >
                    <Copy className="w-4 h-4" /> Copy
                  </button>
                  <button
                    onClick={() => setPreview(q)}
                    className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                    title="Preview"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {preview && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[80vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">{preview.title}</h3>
              <button onClick={() => setPreview(null)} className="p-1 rounded hover:bg-slate-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-3">
              {(preview.questions || []).map((q, idx) => (
                <div key={idx} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <p className="text-xs font-bold text-[#46178F] mb-1">
                    Q{idx + 1} • {q.type}
                  </p>
                  <p className="text-sm font-semibold text-slate-800">{q.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
