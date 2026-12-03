import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUp, ArrowDown, Flame, Minus } from 'lucide-react';

export default function Leaderboard({ top5 = [] }) {
  return (
    <div className="w-full max-w-2xl mx-auto space-y-3">
      <AnimatePresence>
        {top5.map((entry, idx) => (
          <motion.div
            key={entry.playerId}
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28, delay: idx * 0.05 }}
            className={`flex items-center justify-between rounded-2xl px-5 py-4 shadow-lg border ${
              idx === 0
                ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-white text-slate-900 border-amber-400'
                : 'bg-white text-slate-900 border-slate-200'
            }`}
          >
            <div className="flex items-center gap-4 min-w-0">
              <span
                className={`w-10 h-10 rounded-xl font-display font-black text-lg flex items-center justify-center shrink-0 ${
                  idx === 0 ? 'bg-[#46178F] text-white' : 'bg-purple-100 text-[#46178F]'
                }`}
              >
                {entry.rank}
              </span>

              <div className="min-w-0">
                <p className="font-display font-bold text-lg sm:text-xl truncate">{entry.nickname}</p>
                {entry.streak >= 2 && (
                  <p className="inline-flex items-center gap-1 text-xs font-bold text-orange-600">
                    <Flame className="w-3.5 h-3.5 fill-orange-500" />
                    {entry.streak} streak!
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              {entry.delta > 0 ? (
                <span className="inline-flex items-center gap-0.5 text-xs font-bold text-green-700 bg-green-100 px-2 py-1 rounded-full">
                  <ArrowUp className="w-3.5 h-3.5" />
                  {entry.delta}
                </span>
              ) : entry.delta < 0 ? (
                <span className="inline-flex items-center gap-0.5 text-xs font-bold text-red-700 bg-red-100 px-2 py-1 rounded-full">
                  <ArrowDown className="w-3.5 h-3.5" />
                  {Math.abs(entry.delta)}
                </span>
              ) : (
                <span className="inline-flex items-center text-xs font-bold text-slate-400 px-2 py-1">
                  <Minus className="w-3.5 h-3.5" />
                </span>
              )}

              <span className="font-display font-black text-xl sm:text-2xl tabular-nums text-[#46178F]">
                {entry.score.toLocaleString()}
              </span>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
