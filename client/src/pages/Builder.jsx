import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Save,
  Sparkles,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Play,
  ArrowLeft,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import QuestionEditor from '../components/QuestionEditor';
import AiDrawer from '../components/AiDrawer';
import { apiRequest } from '../lib/api';
import { useToast } from '../components/ToastProvider';

function makeDefaultQuestion(type = 'MCQ') {
  if (type === 'TRUE_FALSE') {
    return {
      type: 'TRUE_FALSE',
      text: 'True or False statement',
      imageUrl: '',
      options: [
        { id: 't', text: 'True', isCorrect: true },
        { id: 'f', text: 'False', isCorrect: false },
      ],
      acceptedAnswers: [],
      timeLimitSec: 15,
      pointsMultiplier: 1,
    };
  }
  if (type === 'TYPE_ANSWER') {
    return {
      type: 'TYPE_ANSWER',
      text: 'Type the correct answer',
      imageUrl: '',
      options: [],
      acceptedAnswers: ['answer'],
      timeLimitSec: 25,
      pointsMultiplier: 1,
    };
  }
  if (type === 'POLL') {
    return {
      type: 'POLL',
      text: 'Quick poll question',
      imageUrl: '',
      options: [
        { id: 'a', text: 'Choice 1', isCorrect: false },
        { id: 'b', text: 'Choice 2', isCorrect: false },
      ],
      acceptedAnswers: [],
      timeLimitSec: 15,
      pointsMultiplier: 0,
    };
  }
  return {
    type,
    text: 'New question',
    imageUrl: '',
    options: [
      { id: `a_${Date.now().toString(36)}`, text: 'Option 1', isCorrect: true },
      { id: `b_${Date.now().toString(36)}`, text: 'Option 2', isCorrect: false },
      { id: `c_${Date.now().toString(36)}`, text: 'Option 3', isCorrect: false },
      { id: `d_${Date.now().toString(36)}`, text: 'Option 4', isCorrect: false },
    ],
    acceptedAnswers: [],
    timeLimitSec: 20,
    pointsMultiplier: 1,
  };
}

export default function Builder() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [quiz, setQuiz] = useState(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState('Saved');
  const [aiOpen, setAiOpen] = useState(false);
  const [dragIdx, setDragIdx] = useState(null);
  const autosaveTimer = useRef(null);
  const loadedRef = useRef(false);

  useEffect(() => {
    apiRequest(`/quizzes/${id}`)
      .then((data) => {
        setQuiz(data);
        loadedRef.current = true;
      })
      .catch((err) => {
        addToast(err.message, 'error');
        navigate('/host/quizzes');
      })
      .finally(() => setLoading(false));
  }, [id, navigate, addToast]);

  const validateClientQuiz = (qObj) => {
    if (!qObj.title || qObj.title.trim().length < 2) return 'Quiz title must be at least 2 characters';
    for (let i = 0; i < qObj.questions.length; i++) {
      const q = qObj.questions[i];
      if (!q.text || q.text.trim().length < 2) return `Q${i + 1}: Question text is required`;
      if (q.type === 'MCQ' || q.type === 'TRUE_FALSE') {
        const correct = (q.options || []).filter((o) => o.isCorrect).length;
        if (correct !== 1) return `Q${i + 1}: Select exactly 1 correct answer`;
      }
      if (q.type === 'MULTI') {
        const correct = (q.options || []).filter((o) => o.isCorrect).length;
        if (correct < 1) return `Q${i + 1}: Select at least 1 correct answer`;
      }
      if (q.type === 'TYPE_ANSWER') {
        const valid = (q.acceptedAnswers || []).filter((a) => a.trim().length > 0);
        if (valid.length < 1) return `Q${i + 1}: Add at least 1 accepted answer`;
      }
    }
    return null;
  };

  const persistQuiz = async (nextQuiz, silent = false) => {
    const validationErr = validateClientQuiz(nextQuiz);
    if (validationErr) {
      setSaveStatus(validationErr);
      if (!silent) addToast(validationErr, 'error');
      return false;
    }

    setSaving(true);
    setSaveStatus('Saving...');
    try {
      const payload = {
        title: nextQuiz.title,
        description: nextQuiz.description,
        coverUrl: nextQuiz.coverUrl,
        visibility: nextQuiz.visibility,
        subject: nextQuiz.subject,
        questions: nextQuiz.questions.map((q, idx) => ({
          type: q.type,
          text: q.text,
          imageUrl: q.imageUrl || '',
          options: (q.options || []).map((o) => ({
            id: o.id,
            text: o.text,
            isCorrect: Boolean(o.isCorrect),
          })),
          acceptedAnswers: (q.acceptedAnswers || []).map((a) => a.trim()).filter(Boolean),
          timeLimitSec: Number(q.timeLimitSec) || 20,
          pointsMultiplier: q.type === 'POLL' ? 0 : Number(q.pointsMultiplier ?? 1),
          order: idx,
        })),
      };
      const updated = await apiRequest(`/quizzes/${id}`, { method: 'PATCH', body: payload });
      setQuiz(updated);
      setSaveStatus('Saved');
      if (!silent) addToast('Quiz saved!', 'success');
      return true;
    } catch (err) {
      setSaveStatus(err.message);
      if (!silent) addToast(err.message, 'error');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const scheduleAutosave = (nextQuiz) => {
    if (!loadedRef.current) return;
    setSaveStatus('Unsaved changes...');
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    autosaveTimer.current = setTimeout(() => {
      persistQuiz(nextQuiz, true);
    }, 1200);
  };

  const updateQuiz = (patch) => {
    setQuiz((prev) => {
      const next = { ...prev, ...patch };
      scheduleAutosave(next);
      return next;
    });
  };

  const updateQuestion = (idx, updatedQ) => {
    const nextQs = quiz.questions.map((q, i) => (i === idx ? updatedQ : q));
    updateQuiz({ questions: nextQs });
  };

  const changeQuestionType = (newType) => {
    const current = quiz.questions[selectedIdx];
    const template = makeDefaultQuestion(newType);
    updateQuestion(selectedIdx, {
      ...template,
      text: current.text,
      imageUrl: current.imageUrl,
      timeLimitSec: current.timeLimitSec,
    });
  };

  const addQuestion = (type = 'MCQ') => {
    const nextQs = [...quiz.questions, makeDefaultQuestion(type)];
    updateQuiz({ questions: nextQs });
    setSelectedIdx(nextQs.length - 1);
  };

  const deleteQuestion = (idx) => {
    if (quiz.questions.length <= 1) {
      addToast('Quiz must have at least 1 question', 'error');
      return;
    }
    const nextQs = quiz.questions.filter((_, i) => i !== idx);
    updateQuiz({ questions: nextQs });
    setSelectedIdx(Math.max(0, Math.min(selectedIdx, nextQs.length - 1)));
  };

  const moveQuestion = (from, to) => {
    if (to < 0 || to >= quiz.questions.length || from === to) return;
    const nextQs = [...quiz.questions];
    const [moved] = nextQs.splice(from, 1);
    nextQs.splice(to, 0, moved);
    updateQuiz({ questions: nextQs });
    setSelectedIdx(to);
  };

  const handleAcceptAiDrafts = (drafts) => {
    const nextQs = [...quiz.questions, ...drafts];
    updateQuiz({ questions: nextQs });
    setSelectedIdx(quiz.questions.length);
    addToast(`Added ${drafts.length} AI questions to quiz`, 'success');
  };

  const handleHostNow = async () => {
    const ok = await persistQuiz(quiz, false);
    if (!ok) return;
    try {
      const game = await apiRequest('/games', { method: 'POST', body: { quizId: quiz._id } });
      navigate(`/host/game/${game.pin}`);
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  if (loading || !quiz) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="max-w-7xl mx-auto p-8 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#46178F]" />
        </div>
      </div>
    );
  }

  const currentQuestion = quiz.questions[selectedIdx];
  const validationWarning = validateClientQuiz(quiz);

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      <Navbar />

      {/* Builder Toolbar */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            onClick={() => navigate('/host/quizzes')}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-600"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <input
            type="text"
            value={quiz.title}
            onChange={(e) => updateQuiz({ title: e.target.value })}
            className="font-display font-bold text-lg sm:text-xl text-slate-900 bg-transparent border-b-2 border-transparent focus:border-[#46178F] focus:outline-none min-w-0 flex-1 max-w-md"
          />
          <span
            className={`hidden sm:inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full ${
              validationWarning
                ? 'bg-red-50 text-[#E21B3C]'
                : 'bg-green-50 text-[#26890C]'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {saveStatus}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAiOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-100 text-[#46178F] hover:bg-purple-200 font-bold text-sm transition"
          >
            <Sparkles className="w-4 h-4" /> AI Generate
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => persistQuiz(quiz, false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition"
          >
            <Save className="w-4 h-4" /> Save
          </button>
          <button
            type="button"
            onClick={handleHostNow}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#26890C] hover:bg-green-700 text-white font-bold text-sm transition"
          >
            <Play className="w-4 h-4 fill-white" /> Host
          </button>
        </div>
      </div>

      {/* 3-Column Builder Workspace */}
      <div className="max-w-7xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1">
        {/* Left: Question list (drag & drop + arrows) */}
        <aside className="lg:col-span-3 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-sm uppercase tracking-wider text-slate-600">
              Questions ({quiz.questions.length})
            </h2>
            <button
              type="button"
              onClick={() => addQuestion('MCQ')}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#46178F] text-white text-xs font-bold hover:bg-[#381075]"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>

          <div className="space-y-2 max-h-[65vh] overflow-y-auto pr-1">
            {quiz.questions.map((q, idx) => (
              <div
                key={q._id || idx}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null) moveQuestion(dragIdx, idx);
                  setDragIdx(null);
                }}
                onClick={() => setSelectedIdx(idx)}
                className={`rounded-xl p-3 border-2 cursor-pointer transition ${
                  idx === selectedIdx
                    ? 'border-[#46178F] bg-white shadow-md'
                    : 'border-slate-200 bg-white/80 hover:border-purple-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-xs font-bold text-[#46178F]">
                    Q{idx + 1} • {q.type}
                  </span>
                  <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => moveQuestion(idx, idx - 1)}
                      disabled={idx === 0}
                      className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveQuestion(idx, idx + 1)}
                      disabled={idx === quiz.questions.length - 1}
                      className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteQuestion(idx)}
                      className="p-1 text-slate-400 hover:text-red-600"
                      title="Delete question"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs font-semibold text-slate-700 line-clamp-2">{q.text}</p>
              </div>
            ))}
          </div>
        </aside>

        {/* Center: Question Editor */}
        <section className="lg:col-span-6">
          <QuestionEditor
            question={currentQuestion}
            onChange={(updatedQ) => updateQuestion(selectedIdx, updatedQ)}
          />
        </section>

        {/* Right: Settings */}
        <aside className="lg:col-span-3 space-y-4">
          {currentQuestion && (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-4 shadow-sm">
              <h3 className="font-display font-bold text-sm uppercase tracking-wider text-slate-600">
                Question Settings
              </h3>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Question Type</label>
                <select
                  value={currentQuestion.type}
                  onChange={(e) => changeQuestionType(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                >
                  <option value="MCQ">Multiple Choice (MCQ)</option>
                  <option value="MULTI">Multi-Select</option>
                  <option value="TRUE_FALSE">True / False</option>
                  <option value="TYPE_ANSWER">Type Answer</option>
                  <option value="POLL">Poll (No Points)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">
                  Time Limit (5–120s)
                </label>
                <select
                  value={currentQuestion.timeLimitSec}
                  onChange={(e) =>
                    updateQuestion(selectedIdx, {
                      ...currentQuestion,
                      timeLimitSec: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                >
                  {[5, 10, 15, 20, 30, 45, 60, 90, 120].map((sec) => (
                    <option key={sec} value={sec}>
                      {sec} seconds
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Points</label>
                <select
                  disabled={currentQuestion.type === 'POLL'}
                  value={currentQuestion.type === 'POLL' ? 0 : currentQuestion.pointsMultiplier}
                  onChange={(e) =>
                    updateQuestion(selectedIdx, {
                      ...currentQuestion,
                      pointsMultiplier: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50"
                >
                  <option value={1}>Standard (1× — 1000)</option>
                  <option value={2}>Double Points (2× — 2000)</option>
                  <option value={0}>No Points (0×)</option>
                </select>
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-sm">
            <h3 className="font-display font-bold text-sm uppercase tracking-wider text-slate-600">
              Quiz Metadata
            </h3>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">Subject</label>
              <input
                type="text"
                value={quiz.subject}
                onChange={(e) => updateQuiz({ subject: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">Visibility</label>
              <select
                value={quiz.visibility}
                onChange={(e) => updateQuiz({ visibility: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
              >
                <option value="PRIVATE">Private</option>
                <option value="PUBLIC">Public (Library)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1">
                Cover Image URL (optional)
              </label>
              <input
                type="text"
                value={quiz.coverUrl || ''}
                onChange={(e) => updateQuiz({ coverUrl: e.target.value })}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
        </aside>
      </div>

      <AiDrawer open={aiOpen} onClose={() => setAiOpen(false)} onAcceptDrafts={handleAcceptAiDrafts} />
    </div>
  );
}
