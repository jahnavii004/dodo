import { useState } from 'react';
import { Sparkles, Upload, X, Trash2, Check, Loader2, AlertTriangle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useToast } from './ToastProvider';

export default function AiDrawer({ open, onClose, onAcceptDrafts }) {
  const { addToast } = useToast();
  const [mode, setMode] = useState('TOPIC');
  const [topic, setTopic] = useState('');
  const [pdfFile, setPdfFile] = useState(null);
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState('MEDIUM');
  const [types, setTypes] = useState(['MCQ']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [drafts, setDrafts] = useState([]);

  if (!open) return null;

  const toggleType = (t) => {
    setTypes((prev) =>
      prev.includes(t) ? (prev.length > 1 ? prev.filter((x) => x !== t) : prev) : [...prev, t]
    );
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const fd = new FormData();
      if (mode === 'PDF' && pdfFile) {
        fd.append('pdf', pdfFile);
      } else {
        fd.append('topic', topic);
      }
      fd.append('count', String(count));
      fd.append('difficulty', difficulty);
      fd.append('types', types.join(','));

      const data = await apiRequest('/ai/generate', {
        method: 'POST',
        body: fd,
        isFormData: true,
      });
      setDrafts(data.draftQuestions || []);
      addToast(`Generated ${data.draftQuestions?.length || 0} drafts for review`, 'success');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const updateDraftText = (idx, text) => {
    setDrafts((prev) => prev.map((d, i) => (i === idx ? { ...d, text } : d)));
  };

  const deleteDraft = (idx) => {
    setDrafts((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleAddSelected = () => {
    if (drafts.length === 0) return;
    onAcceptDrafts(drafts);
    setDrafts([]);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex justify-end">
      <div className="bg-white w-full max-w-xl h-full flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-[#46178F] text-white">
          <div className="flex items-center gap-2 font-display font-bold text-lg">
            <Sparkles className="w-5 h-5 text-amber-300" />
            AI Quiz Generator
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/15">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              onClick={() => setMode('TOPIC')}
              className={`py-2 rounded-lg text-sm font-bold transition ${
                mode === 'TOPIC' ? 'bg-white shadow text-[#46178F]' : 'text-slate-600'
              }`}
            >
              From Topic
            </button>
            <button
              type="button"
              onClick={() => setMode('PDF')}
              className={`py-2 rounded-lg text-sm font-bold transition ${
                mode === 'PDF' ? 'bg-white shadow text-[#46178F]' : 'text-slate-600'
              }`}
            >
              From PDF (max 10MB)
            </button>
          </div>

          <form onSubmit={handleGenerate} className="space-y-4">
            {mode === 'TOPIC' ? (
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  Topic or Syllabus Notes
                </label>
                <textarea
                  rows={3}
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Operating Systems — Deadlocks, Coffman conditions, Banker's Algorithm"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#46178F] focus:outline-none"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                  Upload Text-Based PDF (max 10 MB, ~12k chars extracted)
                </label>
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-purple-300 rounded-xl p-6 cursor-pointer hover:bg-purple-50/50 transition">
                  <Upload className="w-7 h-7 text-[#46178F] mb-2" />
                  <span className="text-sm font-semibold text-slate-700">
                    {pdfFile ? pdfFile.name : 'Click to choose a PDF file'}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Count</label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={count}
                  onChange={(e) => setCount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Difficulty
                </label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                >
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1.5">
                Question Types
              </label>
              <div className="flex flex-wrap gap-2">
                {['MCQ', 'MULTI', 'TRUE_FALSE', 'TYPE_ANSWER', 'POLL'].map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleType(t)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                      types.includes(t)
                        ? 'bg-[#46178F] text-white border-[#46178F]'
                        : 'bg-white text-slate-600 border-slate-300'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-sm text-red-800 flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || (mode === 'PDF' && !pdfFile)}
              className="w-full py-3 rounded-xl bg-[#46178F] hover:bg-[#381075] disabled:opacity-50 text-white font-bold flex items-center justify-center gap-2 transition"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-5 h-5" />}
              {loading ? 'Generating Drafts...' : 'Generate Draft Questions'}
            </button>
          </form>

          {drafts.length > 0 && (
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-slate-900">
                  Review Drafts ({drafts.length})
                </h3>
                <button
                  type="button"
                  onClick={handleAddSelected}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#26890C] hover:bg-green-700 text-white text-sm font-bold"
                >
                  <Check className="w-4 h-4" /> Add to Quiz
                </button>
              </div>

              {drafts.map((d, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 p-3.5 space-y-2 bg-slate-50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-purple-100 text-[#46178F]">
                      {d.type} • {d.bloomTag || d.difficulty}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteDraft(idx)}
                      className="text-red-600 hover:bg-red-100 p-1 rounded"
                      title="Delete draft"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={d.text}
                    onChange={(e) => updateDraftText(idx, e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold"
                  />
                  {d.options?.length > 0 && (
                    <ul className="text-xs text-slate-600 space-y-1 pl-1">
                      {d.options.map((o) => (
                        <li key={o.id} className={o.isCorrect ? 'text-green-700 font-bold' : ''}>
                          {o.isCorrect ? '✓ ' : '• '}
                          {o.text}
                        </li>
                      ))}
                    </ul>
                  )}
                  {d.acceptedAnswers?.length > 0 && (
                    <p className="text-xs text-green-700 font-semibold">
                      Accepted: {d.acceptedAnswers.join(', ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
