import { Plus, Trash2, CheckCircle2, Image as ImageIcon } from 'lucide-react';
import { OPTION_THEMES, ShapeIcon } from './AnswerButton';
import { apiRequest, SERVER_ORIGIN } from '../lib/api';
import { useToast } from './ToastProvider';
import { useState } from 'react';

export default function QuestionEditor({ question, onChange }) {
  const { addToast } = useToast();
  const [uploading, setUploading] = useState(false);

  if (!question) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500">
        Select or add a question to edit.
      </div>
    );
  }

  const updateField = (patch) => {
    onChange({ ...question, ...patch });
  };

  const handleOptionText = (idx, text) => {
    const next = question.options.map((o, i) => (i === idx ? { ...o, text } : o));
    updateField({ options: next });
  };

  const toggleCorrect = (idx) => {
    if (question.type === 'POLL') return;
    const next = question.options.map((o, i) => {
      if (question.type === 'MCQ' || question.type === 'TRUE_FALSE') {
        return { ...o, isCorrect: i === idx };
      }
      return i === idx ? { ...o, isCorrect: !o.isCorrect } : o;
    });
    updateField({ options: next });
  };

  const addOption = () => {
    if (question.options.length >= 4) return;
    const id = `opt_${Date.now().toString(36).slice(-4)}${question.options.length}`;
    updateField({
      options: [...question.options, { id, text: `Option ${question.options.length + 1}`, isCorrect: false }],
    });
  };

  const removeOption = (idx) => {
    if (question.options.length <= 2) return;
    updateField({ options: question.options.filter((_, i) => i !== idx) });
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest('/uploads/image', { method: 'POST', body: fd, isFormData: true });
      const url = res.url.startsWith('http') ? res.url : `${SERVER_ORIGIN}${res.url}`;
      updateField({ imageUrl: url });
      addToast('Question image uploaded', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-5">
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
          Question Prompt
        </label>
        <textarea
          rows={2}
          maxLength={300}
          value={question.text}
          onChange={(e) => updateField({ text: e.target.value })}
          placeholder="Ask your question..."
          className="w-full rounded-xl border-2 border-slate-200 focus:border-[#46178F] focus:outline-none px-4 py-3 text-lg font-semibold"
        />
      </div>

      {/* Image URL or upload */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <div className="flex-1 w-full">
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
            Image URL (optional)
          </label>
          <input
            type="text"
            value={question.imageUrl || ''}
            onChange={(e) => updateField({ imageUrl: e.target.value })}
            placeholder="https://... or upload an image"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#46178F] focus:outline-none"
          />
        </div>
        <label className="mt-0 sm:mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-50 text-[#46178F] font-semibold text-sm cursor-pointer hover:bg-purple-100 shrink-0">
          <ImageIcon className="w-4 h-4" />
          {uploading ? 'Uploading...' : 'Upload Image'}
          <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
        </label>
      </div>

      {question.imageUrl && (
        <div className="relative rounded-xl overflow-hidden border border-slate-200 max-h-48 bg-slate-100 flex justify-center">
          <img src={question.imageUrl} alt="Question visual" className="max-h-48 object-contain" />
        </div>
      )}

      {/* Type-specific editor */}
      {question.type === 'TYPE_ANSWER' ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Accepted Answers (case-insensitive, trimmed)
            </label>
            <button
              type="button"
              onClick={() =>
                updateField({ acceptedAnswers: [...(question.acceptedAnswers || []), ''] })
              }
              className="inline-flex items-center gap-1 text-xs font-bold text-[#46178F] hover:underline"
            >
              <Plus className="w-3.5 h-3.5" /> Add variant
            </button>
          </div>
          {(question.acceptedAnswers || []).map((ans, idx) => (
            <div key={idx} className="flex gap-2">
              <input
                type="text"
                value={ans}
                onChange={(e) => {
                  const next = [...question.acceptedAnswers];
                  next[idx] = e.target.value;
                  updateField({ acceptedAnswers: next });
                }}
                placeholder={`Accepted answer ${idx + 1}`}
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium focus:border-[#46178F] focus:outline-none"
              />
              {question.acceptedAnswers.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    updateField({
                      acceptedAnswers: question.acceptedAnswers.filter((_, i) => i !== idx),
                    })
                  }
                  className="p-2.5 rounded-xl text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {question.type === 'POLL'
                ? 'Poll Options (no correct answer)'
                : question.type === 'MULTI'
                ? 'Answer Options (click checkmarks for all correct)'
                : 'Answer Options (select 1 correct)'}
            </label>
            {question.type !== 'TRUE_FALSE' && question.options.length < 4 && (
              <button
                type="button"
                onClick={addOption}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#46178F] hover:underline"
              >
                <Plus className="w-3.5 h-3.5" /> Add option
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(question.options || []).map((opt, idx) => {
              const theme = OPTION_THEMES[idx % OPTION_THEMES.length];
              return (
                <div
                  key={opt.id || idx}
                  className={`rounded-xl p-3 border-2 flex items-center gap-2.5 transition ${
                    opt.isCorrect && question.type !== 'POLL'
                      ? 'border-green-500 bg-green-50/70'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-lg ${theme.bg} text-white flex items-center justify-center shrink-0`}
                  >
                    <ShapeIcon shape={theme.shape} className="w-4 h-4" />
                  </span>

                  <input
                    type="text"
                    maxLength={160}
                    readOnly={question.type === 'TRUE_FALSE'}
                    value={opt.text}
                    onChange={(e) => handleOptionText(idx, e.target.value)}
                    placeholder={`Option ${idx + 1}`}
                    className="flex-1 min-w-0 bg-transparent text-sm font-semibold focus:outline-none"
                  />

                  {question.type !== 'POLL' && (
                    <button
                      type="button"
                      onClick={() => toggleCorrect(idx)}
                      title="Toggle correct"
                      className={`p-1.5 rounded-full transition ${
                        opt.isCorrect
                          ? 'text-green-600 bg-green-100'
                          : 'text-slate-300 hover:text-slate-500'
                      }`}
                    >
                      <CheckCircle2 className="w-5 h-5" />
                    </button>
                  )}

                  {question.type !== 'TRUE_FALSE' && question.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(idx)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
