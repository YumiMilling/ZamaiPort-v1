import { useState } from 'react';

const MODELS = [
  { id: 'claude-sonnet-4-20250514', label: 'Sonnet 4', desc: 'Fast & capable', badge: null },
  { id: 'claude-opus-4-20250514', label: 'Opus 4', desc: 'Most intelligent', badge: 'Max' },
  { id: 'claude-haiku-4-5-20251001', label: 'Haiku 4.5', desc: 'Fastest & cheapest', badge: null },
];

export default function ModelSelector({ model, onChange }) {
  const [open, setOpen] = useState(false);
  const current = MODELS.find((m) => m.id === model) || MODELS[0];

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 text-[11px] text-t3 hover:text-t1 px-2 py-1 rounded-lg hover:bg-s2 transition-colors cursor-pointer"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-eg-vivid" />
        {current.label}
        <svg className="w-3 h-3 opacity-50" viewBox="0 0 24 24" fill="currentColor">
          <path d="M7 10l5 5 5-5z" />
        </svg>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 z-50 bg-s2 border border-s4/50 rounded-xl shadow-lg py-1.5 min-w-[180px]">
            {MODELS.map((m) => (
              <button
                key={m.id}
                onClick={() => { onChange(m.id); setOpen(false); }}
                className={`w-full text-left px-3 py-2 hover:bg-s3 transition-colors cursor-pointer flex items-center gap-2 ${
                  m.id === model ? 'text-eg-vivid' : 'text-t2'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-medium">{m.label}</span>
                    {m.badge && (
                      <span className="text-[9px] px-1 py-0.5 rounded bg-eg-vivid/15 text-eg-vivid font-medium">{m.badge}</span>
                    )}
                  </div>
                  <p className="text-[10px] text-t4">{m.desc}</p>
                </div>
                {m.id === model && (
                  <svg className="w-3.5 h-3.5 text-eg-vivid shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
