import { useEffect, useState } from 'react';

export default function TimerRing({ releasedAt, timeLimitSec, paused = false, size = 96 }) {
  const [remainingSec, setRemainingSec] = useState(timeLimitSec);

  useEffect(() => {
    if (!releasedAt || !timeLimitSec) {
      setRemainingSec(timeLimitSec || 0);
      return;
    }

    const update = () => {
      if (paused) return;
      const elapsed = (Date.now() - releasedAt) / 1000;
      const left = Math.max(0, Math.ceil(timeLimitSec - elapsed));
      setRemainingSec(left);
    };

    update();
    const id = setInterval(update, 150);
    return () => clearInterval(id);
  }, [releasedAt, timeLimitSec, paused]);

  const radius = (size - 12) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = timeLimitSec > 0 ? Math.max(0, Math.min(1, remainingSec / timeLimitSec)) : 0;
  const offset = circumference * (1 - progress);
  const urgent = remainingSec <= 5;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg className="-rotate-90" width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="8"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke={urgent ? '#E21B3C' : '#FFFFFF'}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.15s linear' }}
        />
      </svg>
      <span
        className={`absolute font-display font-black ${
          size >= 90 ? 'text-3xl' : 'text-xl'
        } ${urgent ? 'text-red-300 animate-pulse' : 'text-white'}`}
      >
        {paused ? '⏸' : remainingSec}
      </span>
    </div>
  );
}
