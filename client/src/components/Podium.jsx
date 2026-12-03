import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Trophy, Medal } from 'lucide-react';
import { soundFX } from '../lib/sound';

export default function Podium({ podium, soundEnabled = true }) {
  const [step, setStep] = useState(0); // 1: 3rd, 2: 2nd, 3: 1st
  const top3 = podium?.top3 || [];

  useEffect(() => {
    setStep(0);
    const t1 = setTimeout(() => {
      setStep(1);
      soundFX.pop(soundEnabled);
    }, 450);
    const t2 = setTimeout(() => {
      setStep(2);
      soundFX.pop(soundEnabled);
    }, 1150);
    const t3 = setTimeout(() => {
      setStep(3);
      soundFX.podium(soundEnabled);
      confetti({
        particleCount: 110,
        spread: 80,
        origin: { y: 0.55 },
      });
    }, 1850);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [podium, soundEnabled]);

  const first = top3[0];
  const second = top3[1];
  const third = top3[2];

  const slots = [
    { item: second, rank: 2, height: 'h-44 sm:h-52', bg: 'bg-slate-200 text-slate-900', showAt: 2 },
    { item: first, rank: 1, height: 'h-56 sm:h-68', bg: 'bg-amber-300 text-slate-900', showAt: 3 },
    { item: third, rank: 3, height: 'h-36 sm:h-40', bg: 'bg-amber-700 text-white', showAt: 1 },
  ];

  return (
    <div className="w-full max-w-4xl mx-auto text-center">
      <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/15 text-amber-200 font-bold text-sm mb-4">
        <Trophy className="w-4 h-4" />
        FINAL PODIUM
      </div>
      <h2 className="font-display font-black text-3xl sm:text-5xl text-white mb-10">
        {podium?.title || 'Quiz Champions'}
      </h2>

      <div className="grid grid-cols-3 gap-3 sm:gap-6 items-end max-w-3xl mx-auto pt-4">
        {slots.map(({ item, rank, height, bg, showAt }) => {
          const visible = step >= showAt;
          return (
            <div key={rank} className="flex flex-col items-center justify-end">
              {item && visible && (
                <motion.div
                  initial={{ opacity: 0, y: 30, scale: 0.85 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                  className="mb-3 text-center"
                >
                  <div className="font-display font-black text-lg sm:text-2xl text-white truncate max-w-[110px] sm:max-w-[200px]">
                    {item.nickname}
                  </div>
                  <div className="text-amber-200 font-bold text-sm sm:text-base tabular-nums">
                    {item.score.toLocaleString()} pts
                  </div>
                </motion.div>
              )}

              <motion.div
                initial={{ scaleY: 0 }}
                animate={{ scaleY: visible ? 1 : 0.15 }}
                style={{ originY: 1 }}
                transition={{ type: 'spring', stiffness: 180, damping: 18 }}
                className={`w-full ${height} ${bg} rounded-t-2xl shadow-2xl flex flex-col items-center justify-start pt-5 px-2`}
              >
                <div className="w-11 h-11 rounded-full bg-black/10 flex items-center justify-center mb-2">
                  {rank === 1 ? (
                    <Trophy className="w-6 h-6 text-amber-800" />
                  ) : (
                    <Medal className="w-6 h-6" />
                  )}
                </div>
                <span className="font-display font-black text-3xl sm:text-4xl">#{rank}</span>
              </motion.div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
