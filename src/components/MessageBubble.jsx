import { AGENTS } from '../agents/definitions';

export default function MessageBubble({ message }) {
  const isUser = message.role === 'user';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      <div
        className={`max-w-[75%] rounded-2xl px-4 py-3 ${
          isUser
            ? 'bg-eg-mid text-white rounded-br-md'
            : message.isError
            ? 'bg-red-500/10 text-red-600 rounded-bl-md'
            : 'bg-s2 text-t2 rounded-bl-md border border-s4/30'
        }`}
      >
        {/* Agent pipeline tag */}
        {!isUser && message.pipeline && message.pipeline.length > 0 && (
          <div className="flex items-center gap-1.5 mb-2 pb-2 border-b border-s4/30">
            {message.pipeline.map((id) => {
              const agent = AGENTS[id];
              if (!agent) return null;
              return (
                <span
                  key={id}
                  className="text-[10px] px-1.5 py-0.5 rounded font-medium"
                  style={{ color: agent.color, backgroundColor: agent.color + '15' }}
                >
                  {agent.icon} {agent.name}
                </span>
              );
            })}
          </div>
        )}

        {/* Message content */}
        <div className="text-sm leading-relaxed whitespace-pre-wrap break-words">
          {message.content}
        </div>
      </div>
    </div>
  );
}
