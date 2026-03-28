import { getAllAgents } from '../agents/definitions';

const agents = getAllAgents();

export default function Sidebar({ activeAgent, onNewChat }) {
  return (
    <aside className="w-64 bg-s1 border-r border-s4/50 flex flex-col h-screen shrink-0">
      {/* Logo */}
      <div className="p-5 border-b border-s4/50">
        <h1 className="font-display text-xl font-bold text-t1 tracking-tight">
          Zamai<span className="text-eg-vivid">Port</span>
        </h1>
        <p className="text-xs text-t4 mt-1">Internal Agent Platform</p>
      </div>

      {/* New chat */}
      <div className="p-3">
        <button
          onClick={onNewChat}
          className="w-full py-2.5 px-4 rounded-lg bg-eg-mid hover:bg-eg-bright text-white text-sm font-medium transition-colors cursor-pointer"
        >
          + New Chat
        </button>
      </div>

      {/* Agent roster */}
      <div className="flex-1 overflow-y-auto px-3 pb-4">
        <p className="text-[10px] uppercase tracking-widest text-t4 px-2 mb-2 mt-3">Agents</p>
        <div className="space-y-1">
          {agents.map((agent) => (
            <div
              key={agent.id}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                activeAgent === agent.id ? 'bg-s3' : 'hover:bg-s2'
              }`}
            >
              <div
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: agent.color }}
              />
              <div className="min-w-0">
                <p className="text-sm text-t1 font-medium truncate">{agent.name}</p>
                <p className="text-[11px] text-t4 truncate">{agent.role}</p>
              </div>
              {activeAgent === agent.id && (
                <div
                  className="ml-auto w-1.5 h-1.5 rounded-full animate-pulse shrink-0"
                  style={{ backgroundColor: agent.color }}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-s4/50">
        <p className="text-[10px] text-t4">
          Bridge Orchestrator v1 · Zamai Solutions
        </p>
      </div>
    </aside>
  );
}
