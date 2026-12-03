import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Play, Pencil, Copy, Trash2, BarChart3, Search, Loader2, FolderOpen } from 'lucide-react';
import Navbar from '../components/Navbar';
import { apiRequest } from '../lib/api';
import { useToast } from '../components/ToastProvider';

export default function HostQuizzes() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [quizzes, setQuizzes] = useState([]);
  const [games, setGames] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [launchingId, setLaunchingId] = useState('');

  const loadData = async (q = '') => {
    setLoading(true);
    try {
      const [quizRes, gameRes] = await Promise.all([
        apiRequest(`/quizzes?search=${encodeURIComponent(q)}`),
        apiRequest('/games?limit=10'),
      ]);
      setQuizzes(quizRes.items || []);
      setGames(gameRes.items || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateBlank = async () => {
    try {
      const quiz = await apiRequest('/quizzes', {
        method: 'POST',
        body: {
          title: 'Untitled Quiz',
          subject: 'General',
          visibility: 'PRIVATE',
          questions: [
            {
              type: 'MCQ',
              text: 'Sample Question 1',
              options: [
                { id: 'a', text: 'Option A', isCorrect: true },
                { id: 'b', text: 'Option B', isCorrect: false },
              ],
              timeLimitSec: 20,
              pointsMultiplier: 1,
            },
          ],
        },
      });
      navigate(`/host/quizzes/${quiz._id}/edit`);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleHostLive = async (quizId) => {
    setLaunchingId(quizId);
    try {
      const data = await apiRequest('/games', {
        method: 'POST',
        body: { quizId },
      });
      navigate(`/host/game/${data.pin}`);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLaunchingId('');
    }
  };

  const handleDuplicate = async (quizId) => {
    try {
      await apiRequest(`/quizzes/${quizId}/duplicate`, { method: 'POST' });
      addToast('Quiz duplicated', 'success');
      loadData(search);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleDelete = async (quizId) => {
    if (!window.confirm('Delete this quiz?')) return;
    try {
      await apiRequest(`/quizzes/${quizId}`, { method: 'DELETE' });
      addToast('Quiz deleted', 'success');
      setQuizzes((prev) => prev.filter((q) => q._id !== quizId));
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-900">
              My Quizzes
            </h1>
            <p className="text-sm text-slate-500">
              Create, edit with AI, and launch live classroom battles
            </p>
          </div>
          <button
            onClick={handleCreateBlank}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#46178F] hover:bg-[#381075] text-white font-bold shadow-md transition"
          >
            <Plus className="w-5 h-5" /> Create Quiz
          </button>
        </div>

        {/* Search */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadData(search);
          }}
          className="flex gap-2 max-w-md"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search my quizzes..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-[#46178F] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold"
          >
            Search
          </button>
        </form>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-52 rounded-2xl bg-slate-200 animate-pulse" />
            ))}
          </div>
        ) : quizzes.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-white p-12 text-center">
            <FolderOpen className="w-12 h-12 mx-auto text-slate-400 mb-3" />
            <h2 className="font-display font-bold text-lg text-slate-800">No quizzes yet</h2>
            <p className="text-sm text-slate-500 mt-1 mb-4">
              Create your first quiz or copy one from the Public Library.
            </p>
            <button
              onClick={handleCreateBlank}
              className="px-5 py-2.5 rounded-xl bg-[#46178F] text-white font-bold text-sm"
            >
              Create First Quiz
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {quizzes.map((quiz) => (
              <div
                key={quiz._id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col"
              >
                <div className="h-28 bg-arena-gradient p-4 flex flex-col justify-between text-white relative">
                  {quiz.coverUrl && (
                    <img
                      src={quiz.coverUrl}
                      alt=""
                      className="absolute inset-0 w-full h-full object-cover opacity-30"
                    />
                  )}
                  <div className="relative flex items-center justify-between text-xs font-bold">
                    <span className="px-2.5 py-1 rounded-full bg-white/20 backdrop-blur-sm">
                      {quiz.subject}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-black/30">
                      {quiz.visibility}
                    </span>
                  </div>
                  <h3 className="relative font-display font-extrabold text-lg line-clamp-1">
                    {quiz.title}
                  </h3>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
                    <span>{quiz.questions?.length || 0} questions</span>
                    <span>Played {quiz.timesPlayed || 0}×</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleHostLive(quiz._id)}
                      disabled={launchingId === quiz._id}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#26890C] hover:bg-green-700 text-white text-sm font-bold transition disabled:opacity-50"
                    >
                      {launchingId === quiz._id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Play className="w-4 h-4 fill-white" />
                      )}
                      Host Live
                    </button>
                    <Link
                      to={`/host/quizzes/${quiz._id}/edit`}
                      className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                      title="Edit"
                    >
                      <Pencil className="w-4 h-4" />
                    </Link>
                    <button
                      onClick={() => handleDuplicate(quiz._id)}
                      className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                      title="Duplicate"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(quiz._id)}
                      className="p-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Recent Game Reports */}
        <section className="space-y-4">
          <h2 className="font-display font-black text-xl text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#46178F]" />
            Recent Hosted Games & Reports
          </h2>
          {games.length === 0 ? (
            <p className="text-sm text-slate-500">No games hosted yet.</p>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Quiz</th>
                    <th className="py-3 px-4">PIN</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Players</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {games.map((g) => (
                    <tr key={g._id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        {g.quizSnapshot?.title || 'Quiz'}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-[#46178F]">{g.pin}</td>
                      <td className="py-3 px-4">
                        <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                          {g.status}
                        </span>
                      </td>
                      <td className="py-3 px-4">{g.playerCount}</td>
                      <td className="py-3 px-4 text-right space-x-2">
                        {g.status !== 'ENDED' && (
                          <Link
                            to={`/host/game/${g.pin}`}
                            className="inline-block px-3 py-1.5 rounded-lg bg-[#26890C] text-white text-xs font-bold"
                          >
                            Resume
                          </Link>
                        )}
                        <Link
                          to={`/host/reports/${g._id}`}
                          className="inline-block px-3 py-1.5 rounded-lg bg-purple-50 text-[#46178F] text-xs font-bold hover:bg-purple-100"
                        >
                          View Report
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
