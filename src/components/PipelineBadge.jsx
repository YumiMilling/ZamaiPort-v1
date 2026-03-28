import { useState, useEffect } from 'react';
import { AGENTS } from '../agents/definitions';

const STATUS_MESSAGES = {
  routing: ['Analysing your request...', 'Deciding which agents to use...'],
  scout: ['Searching the web...', 'Gathering sources...', 'Analysing results...', 'Building briefing...'],
  pen: ['Drafting in Zamai voice...', 'Structuring the content...', 'Polishing the copy...'],
  forge: ['Reading the code...', 'Analysing architecture...', 'Writing solution...'],
  helm: ['Breaking down the project...', 'Building timeline...', 'Assigning priorities...'],
  lens: ['Checking claims...', 'Cross-referencing sources...', 'Verifying data...'],
  gate: ['Reviewing quality...', 'Checking brand compliance...', 'Scoring output...'],
};

export default function PipelineBadge({ pipeline, current, reasoning, statusPhase }) {
  if (!pipeline || pipeline.length === 0) return null;

  const activeId = pipeline[current];
  const messages = STATUS_MESSAGES[activeId] || ['Processing...'];

  return (
    <div className="mb-4 msg-appear">
      <div className="bg-s2 rounded-2xl border border-s4/30 px-4 py-3 max-w-[90%] sm:max-w-[75%]">
        {/* Pipeline progress */}
        <div className="flex items-center gap-2 mb-3">
          {pipeline.map((id, i) => {
            const agent = AGENTS[id];
            if (!agent) return null;
            const isDone = i < current;
            const isActive = i === current;
            return (
              <div key={id} className="flex items-center gap-1.5">
                {i > 0 && <span className="text-t4 text-xs">→</span>}
                <span
                  className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium transition-all ${
                    isDone ? 'opacity-50' : isActive ? 'ring-1 ring-current' : 'opacity-40'
                  }`}
                  style={{ color: agent.color, backgroundColor: agent.color + '18' }}
                >
                  {agent.icon} {agent.name}
                  {isDone && ' ✓'}
                </span>
              </div>
            );
          })}
        </div>

        {/* Active status */}
        <div className="flex items-center gap-2">
          <div className="flex gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-eg-vivid animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-1.5 h-1.5 rounded-full bg-eg-vivid animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-1.5 h-1.5 rounded-full bg-eg-vivid animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
          <RotatingStatus messages={messages} />
        </div>

        {reasoning && (
          <p className="text-[10px] text-t4 mt-2 italic">{reasoning}</p>
        )}
      </div>
    </div>
  );
}

function RotatingStatus({ messages }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (messages.length <= 1) return;
    const interval = setInterval(() => {
      setIndex((i) => (i + 1) % messages.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [messages]);

  return (
    <span className="text-xs text-t3 transition-opacity duration-300">
      {messages[index]}
    </span>
  );
}
