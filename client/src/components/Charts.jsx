import { useState } from 'react';
import { motion } from 'framer-motion';

export function DonutProgressChart({ percentage = 0, label = 'Paid', size = 140 }) {
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Number(percentage) || 0));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="url(#feeGradient)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />
        <defs>
          <linearGradient id="feeGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#a855f7" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-bold text-white">{clamped}%</span>
        <span className="text-[11px] uppercase tracking-wider text-gray-400">{label}</span>
      </div>
    </div>
  );
}

export function BarComparisonChart({ data = [], title }) {
  const [hovered, setHovered] = useState(null);
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(Number(d.assigned || 0), Number(d.collected || 0)))
  );

  return (
    <div className="glass-card rounded-2xl p-5 border border-gray-800/80">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-200">{title}</h3>
        <div className="flex items-center gap-4 text-xs text-gray-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-blue-500/70 inline-block" /> Assigned
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> Collected
          </span>
        </div>
      </div>

      {data.length === 0 ? (
        <div className="h-44 flex items-center justify-center text-sm text-gray-500">
          No data available yet
        </div>
      ) : (
        <div className="space-y-3">
          {data.map((item, idx) => {
            const assignedPct = Math.round(((item.assigned || 0) / maxVal) * 100);
            const collectedPct = Math.round(((item.collected || 0) / maxVal) * 100);
            return (
              <div
                key={item.label || idx}
                onMouseEnter={() => setHovered(idx)}
                onMouseLeave={() => setHovered(null)}
                className="space-y-1 p-1.5 rounded-lg hover:bg-white/5 transition-colors"
              >
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-gray-300">{item.label}</span>
                  <span className="text-gray-400">
                    ₹{Number(item.collected || 0).toLocaleString('en-IN')} / ₹
                    {Number(item.assigned || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="h-2.5 bg-gray-900 rounded-full overflow-hidden relative">
                  <div
                    className="h-full bg-blue-500/40 rounded-full transition-all duration-500"
                    style={{ width: `${assignedPct}%` }}
                  />
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full absolute top-0 left-0 transition-all duration-500"
                    style={{ width: `${collectedPct}%` }}
                  />
                </div>
                {hovered === idx && (
                  <p className="text-[11px] text-purple-300">
                    Collection Rate:{' '}
                    {item.assigned > 0 ? Math.round((item.collected / item.assigned) * 100) : 0}%
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CollectionTrendChart({ data = [], title = 'Monthly Verified Collections' }) {
  const maxVal = Math.max(1, ...data.map((d) => Number(d.amount || 0)));

  return (
    <div className="glass-card rounded-2xl p-5 border border-gray-800/80">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-gray-200">{title}</h3>
        <span className="text-xs text-purple-400 font-medium">Verified INR</span>
      </div>
      {data.length === 0 ? (
        <div className="h-44 flex items-center justify-center text-sm text-gray-500">
          No verified transactions in this period
        </div>
      ) : (
        <div className="h-48 flex items-end gap-3 pt-6 pb-2 px-1">
          {data.map((d, i) => {
            const hPct = Math.max(8, Math.round((Number(d.amount || 0) / maxVal) * 100));
            return (
              <div key={d.label || i} className="flex-1 flex flex-col items-center gap-2 group h-full justify-end">
                <div className="text-[10px] text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                  ₹{Number(d.amount).toLocaleString('en-IN')}
                </div>
                <motion.div
                  initial={{ height: 0 }}
                  animate={{ height: `${hPct}%` }}
                  transition={{ duration: 0.5, delay: i * 0.05 }}
                  className="w-full max-w-[42px] rounded-t-lg bg-gradient-to-t from-blue-600 to-purple-500 group-hover:from-blue-500 group-hover:to-purple-400 transition-colors shadow-lg shadow-purple-500/20"
                  title={`${d.label}: ₹${Number(d.amount).toLocaleString('en-IN')}`}
                />
                <span className="text-[11px] text-gray-400 font-medium truncate max-w-full">
                  {d.label}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
