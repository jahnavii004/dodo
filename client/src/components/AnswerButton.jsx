import { Check } from 'lucide-react';

export const OPTION_THEMES = [
  {
    bg: 'bg-[#E21B3C]',
    hover: 'hover:bg-[#c81634]',
    ring: 'ring-red-300',
    hex: '#E21B3C',
    name: 'Red',
    shape: 'triangle',
  },
  {
    bg: 'bg-[#1368CE]',
    hover: 'hover:bg-[#0f58b0]',
    ring: 'ring-blue-300',
    hex: '#1368CE',
    name: 'Blue',
    shape: 'diamond',
  },
  {
    bg: 'bg-[#D89E00]',
    hover: 'hover:bg-[#bc8900]',
    ring: 'ring-yellow-300',
    hex: '#D89E00',
    name: 'Yellow',
    shape: 'circle',
  },
  {
    bg: 'bg-[#26890C]',
    hover: 'hover:bg-[#1f7209]',
    ring: 'ring-green-300',
    hex: '#26890C',
    name: 'Green',
    shape: 'square',
  },
];

export function ShapeIcon({ shape, className = 'w-6 h-6' }) {
  if (shape === 'triangle') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <polygon points="12,3 22,20 2,20" />
      </svg>
    );
  }
  if (shape === 'diamond') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <polygon points="12,2 22,12 12,22 2,12" />
      </svg>
    );
  }
  if (shape === 'circle') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="2" />
    </svg>
  );
}

export default function AnswerButton({
  index,
  text,
  selected = false,
  disabled = false,
  isCorrect = null,
  minimal = false,
  onClick,
}) {
  const theme = OPTION_THEMES[index % OPTION_THEMES.length];

  const handleClick = () => {
    if (disabled) return;
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(30);
    }
    onClick?.();
  };

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={handleClick}
      className={`w-full min-h-[72px] rounded-2xl px-5 py-4 text-white font-bold flex items-center gap-4 shadow-lg border-b-4 border-black/25 transition active:translate-y-0.5 active:border-b-0 ${
        theme.bg
      } ${!disabled ? theme.hover : 'cursor-default'} ${
        selected ? 'ring-4 ring-white scale-[0.99]' : ''
      } ${disabled && !selected && isCorrect === false ? 'opacity-45' : ''}`}
    >
      <span className="w-10 h-10 rounded-xl bg-black/15 flex items-center justify-center shrink-0">
        <ShapeIcon shape={theme.shape} className="w-6 h-6 text-white" />
      </span>

      <span className="flex-1 text-left text-base sm:text-lg leading-snug break-words">
        {minimal ? theme.name : text}
      </span>

      {selected && (
        <span className="w-8 h-8 rounded-full bg-white text-slate-900 flex items-center justify-center shrink-0">
          <Check className="w-5 h-5 stroke-[3]" />
        </span>
      )}
    </button>
  );
}
