import { AGENTS } from '../agents/definitions';

export default function PipelineBadge({ pipeline, current, reasoning }) {
  if (!pipeline || pipeline.length === 0) return null;

  return (
    <div className="flex items-center gap-2 px-4 py-2 mb-2">
      <span className="text-[10px] uppercase tracking-widest text-t4 mr-1">Pipeline</span>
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
                isDone
                  ? 'opacity-50'
                  : isActive
                  ? 'ring-1 ring-current animate-pulse'
                  : 'opacity-70'
              }`}
              style={{ color: agent.color, backgroundColor: agent.color + '18' }}
            >
              {agent.icon} {agent.name}
              {isDone && ' ✓'}
            </span>
          </div>
        );
      })}
      {reasoning && (
        <span className="text-[10px] text-t4 ml-2 italic hidden sm:inline">— {reasoning}</span>
      )}
    </div>
  );
}
