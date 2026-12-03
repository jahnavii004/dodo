import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download, Users, HelpCircle, Target, AlertTriangle, ArrowLeft, Loader2 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import Navbar from '../components/Navbar';
import { apiRequest } from '../lib/api';
import { useToast } from '../components/ToastProvider';

export default function Report() {
  const { gameId } = useParams();
  const { addToast } = useToast();
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest(`/games/${gameId}/report`)
      .then(setReport)
      .catch((err) => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [gameId, addToast]);

  const handleExportCsv = async () => {
    try {
      const csv = await apiRequest(`/games/${gameId}/report.csv`);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quiz-arena-report-${report?.pin || gameId}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      addToast('CSV exported!', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="p-12 flex justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#46178F]" />
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="max-w-3xl mx-auto p-8 text-center">
          <p className="text-slate-600 mb-4">Report unavailable.</p>
          <Link to="/host/quizzes" className="text-[#46178F] font-bold">
            Back to My Quizzes
          </Link>
        </div>
      </div>
    );
  }

  const chartData = (report.questionStats || []).map((q) => ({
    name: `Q${q.qIndex + 1}`,
    accuracy: q.accuracy ?? 0,
    avgMs: q.avgResponseMs,
  }));

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/host/quizzes" className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="font-display font-black text-2xl sm:text-3xl text-slate-900">
                {report.title}
              </h1>
              <p className="text-sm text-slate-500">Game Report • PIN #{report.pin}</p>
            </div>
          </div>

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#46178F] hover:bg-[#381075] text-white font-bold shadow-md transition"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-purple-100 text-[#46178F] flex items-center justify-center">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-slate-500">Total Players</p>
              <p className="font-display font-black text-3xl text-slate-900">
                {report.summary.totalPlayers}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-blue-100 text-[#1368CE] flex items-center justify-center">
              <HelpCircle className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-slate-500">Total Questions</p>
              <p className="font-display font-black text-3xl text-slate-900">
                {report.summary.totalQuestions}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4 shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-green-100 text-[#26890C] flex items-center justify-center">
              <Target className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-slate-500">Average Accuracy</p>
              <p className="font-display font-black text-3xl text-slate-900">
                {report.summary.averageAccuracy}%
              </p>
            </div>
          </div>
        </div>

        {/* Chart + Hardest 3 Questions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
            <h2 className="font-display font-bold text-lg text-slate-900 mb-4">
              Accuracy Per Question (%)
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" />
                  <YAxis domain={[0, 100]} unit="%" />
                  <Tooltip />
                  <Bar dataKey="accuracy" fill="#46178F" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="font-display font-bold text-lg text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-[#E21B3C]" />
              Hardest 3 Questions
            </h2>
            {report.hardestQuestions.length === 0 ? (
              <p className="text-sm text-slate-500">No graded question responses yet.</p>
            ) : (
              <div className="space-y-3">
                {report.hardestQuestions.map((hq) => (
                  <div key={hq.qIndex} className="rounded-xl bg-red-50/60 border border-red-100 p-3.5">
                    <div className="flex items-center justify-between text-xs font-bold text-[#E21B3C] mb-1">
                      <span>Question {hq.qIndex + 1}</span>
                      <span>{hq.accuracy}% correct</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-800">{hq.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Player Performance Table */}
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display font-bold text-lg text-slate-900">
              Player Performance ({report.playerTable.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Rank</th>
                  <th className="py-3 px-4">Nickname</th>
                  <th className="py-3 px-4">Score</th>
                  <th className="py-3 px-4">Correct</th>
                  <th className="py-3 px-4">Accuracy</th>
                  <th className="py-3 px-4">Avg Speed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.playerTable.map((row) => (
                  <tr key={row.playerId} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-display font-bold text-[#46178F]">#{row.rank}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{row.nickname}</td>
                    <td className="py-3 px-4 font-bold tabular-nums">{row.score.toLocaleString()}</td>
                    <td className="py-3 px-4">{row.correctAnswers}</td>
                    <td className="py-3 px-4">{row.accuracy}%</td>
                    <td className="py-3 px-4">{(row.avgResponseMs / 1000).toFixed(2)}s</td>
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
