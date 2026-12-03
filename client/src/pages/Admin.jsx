import { useEffect, useState } from 'react';
import { Activity, Users, BookOpen, ShieldAlert, CheckCircle2, EyeOff } from 'lucide-react';
import Navbar from '../components/Navbar';
import { apiRequest } from '../lib/api';
import { useToast } from '../components/ToastProvider';

export default function Admin() {
  const { addToast } = useToast();
  const [metrics, setMetrics] = useState(null);
  const [users, setUsers] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [m, u, q] = await Promise.all([
        apiRequest('/admin/metrics'),
        apiRequest('/admin/users?limit=30'),
        apiRequest('/admin/quizzes?limit=30'),
      ]);
      setMetrics(m);
      setUsers(u.items || []);
      setQuizzes(q.items || []);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const toggleUserActive = async (user) => {
    try {
      const updated = await apiRequest(`/admin/users/${user._id}`, {
        method: 'PATCH',
        body: { isActive: !user.isActive },
      });
      setUsers((prev) => prev.map((u) => (u._id === user._id ? updated : u)));
      addToast(`User ${updated.isActive ? 'activated' : 'deactivated'}`, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const setModeration = async (quizId, moderationStatus) => {
    try {
      const updated = await apiRequest(`/admin/quizzes/${quizId}`, {
        method: 'PATCH',
        body: { moderationStatus, isFlagged: moderationStatus === 'HIDDEN' },
      });
      setQuizzes((prev) => prev.map((q) => (q._id === quizId ? { ...q, ...updated } : q)));
      addToast(`Quiz marked ${moderationStatus}`, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-900">
            Admin Console
          </h1>
          <p className="text-sm text-slate-500">
            Platform metrics, user access control, and public quiz moderation
          </p>
        </div>

        {/* Live Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Live Games', val: metrics?.liveGames ?? 0, icon: Activity, color: 'text-[#26890C] bg-green-100' },
            { label: 'Players Online', val: metrics?.onlinePlayers ?? 0, icon: Users, color: 'text-[#1368CE] bg-blue-100' },
            { label: 'Total Users', val: metrics?.totalUsers ?? 0, icon: Users, color: 'text-[#46178F] bg-purple-100' },
            { label: 'Total Quizzes', val: metrics?.totalQuizzes ?? 0, icon: BookOpen, color: 'text-[#D89E00] bg-amber-100' },
          ].map(({ label, val, icon: Icon, color }) => (
            <div key={label} className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${color}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase text-slate-500">{label}</p>
                <p className="font-display font-black text-2xl text-slate-900">
                  {loading ? '—' : val}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Users Management */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display font-bold text-lg text-slate-900">Users</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u._id}>
                    <td className="py-3 px-4 font-semibold text-slate-900">{u.name}</td>
                    <td className="py-3 px-4 text-slate-600">{u.email}</td>
                    <td className="py-3 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-50 text-[#46178F]">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          u.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => toggleUserActive(u)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold hover:bg-slate-100"
                      >
                        {u.isActive ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Public Quiz Moderation */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#46178F]" />
            <h2 className="font-display font-bold text-lg text-slate-900">
              Public Quiz Moderation
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-4">Author</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Moderation</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {quizzes.map((q) => (
                  <tr key={q._id}>
                    <td className="py-3 px-4 font-semibold text-slate-900">{q.title}</td>
                    <td className="py-3 px-4 text-slate-600">{q.ownerId?.name || 'Host'}</td>
                    <td className="py-3 px-4">{q.subject}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          q.moderationStatus === 'HIDDEN'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-green-100 text-green-700'
                        }`}
                      >
                        {q.moderationStatus || 'APPROVED'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        onClick={() => setModeration(q._id, 'APPROVED')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-green-50 text-green-700 text-xs font-bold hover:bg-green-100"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        onClick={() => setModeration(q._id, 'HIDDEN')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 text-red-700 text-xs font-bold hover:bg-red-100"
                      >
                        <EyeOff className="w-3.5 h-3.5" /> Hide
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
