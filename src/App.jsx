import { useRef, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import MessageBubble from './components/MessageBubble';
import PipelineBadge from './components/PipelineBadge';
import ChatInput from './components/ChatInput';
import ThemeToggle from './components/ThemeToggle';
import ModelSelector from './components/ModelSelector';
import { useChat } from './hooks/useChat';

function App() {
  const {
    chatId, messages, isLoading, activeAgent, pipelineStatus, model,
    sendMessage, stopOutput, loadChat, newChat, deleteCurrentChat, changeModel, queueLength,
  } = useChat();
  const scrollRef = useRef(null);
  const lastMsgRef = useRef(null);
  const prevMsgCount = useRef(0);

  useEffect(() => {
    const count = messages.length;
    if (count > prevMsgCount.current && lastMsgRef.current && scrollRef.current) {
      const isUserMsg = messages[count - 1]?.role === 'user';
      if (isUserMsg) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      } else {
        lastMsgRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
    prevMsgCount.current = count;
  }, [messages]);

  return (
    <div className="flex h-screen bg-base">
      <Sidebar
        activeAgent={activeAgent}
        activeChatId={chatId}
        messageCount={messages.length}
        onNewChat={newChat}
        onLoadChat={loadChat}
        onDeleteChat={deleteCurrentChat}
      />

      <main className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center justify-between px-6 py-3 border-b border-s4/50 bg-s1/80 backdrop-blur-sm">
          <div>
            <h2 className="font-display text-sm font-semibold text-t1">Bridge</h2>
            <p className="text-[11px] text-t4">Routes your request to the right agent(s)</p>
          </div>
          <div className="flex items-center gap-2">
            {isLoading && activeAgent && (
              <div className="flex items-center gap-2 text-xs text-t3">
                <div className="w-1.5 h-1.5 rounded-full animate-pulse bg-eg-vivid" />
                Processing...
              </div>
            )}
            <ModelSelector model={model} onChange={changeModel} />
            <ThemeToggle />
          </div>
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-6">
          {messages.length === 0 ? (
            <EmptyState onSend={sendMessage} onBriefing={() => sendMessage(BRIEFING_PROMPT)} />
          ) : (
            <div className="max-w-3xl mx-auto">
              {messages.map((msg, i) => (
                <div key={i} ref={i === messages.length - 1 ? lastMsgRef : null}>
                  <MessageBubble message={msg} />
                </div>
              ))}
              {isLoading && pipelineStatus && (
                <PipelineBadge
                  pipeline={pipelineStatus.pipeline}
                  current={pipelineStatus.current}
                  reasoning={pipelineStatus.reasoning}
                />
              )}
            </div>
          )}
        </div>

        <ChatInput onSend={sendMessage} onStop={stopOutput} isLoading={isLoading} queueLength={queueLength} />
      </main>
    </div>
  );
}

const BRIEFING_PROMPT = `Generate my weekly briefing for Zamai Solutions. This is an important output — route through Scout then Gate for quality review.

IMPORTANT: You will receive live web search results below. Use ONLY information from those search results. For every fact or headline, include the actual URL as a markdown link like [Title](https://...). Do NOT write "[link]" — use the real URLs from the search results.

Topics to cover:
1. Zambia business & economic developments
2. Agriculture, food, and agritech in Zambia/Africa
3. Government policy changes affecting business
4. AI and technology trends relevant to consultancies
5. Regional/global news impacting Zambian businesses

Format as:
## Executive Summary
3-4 sentence overview of the week's most important developments.

## Key Headlines
For each headline: what happened, source link, and what it means for Zamai.

## Opportunities
Specific opportunities Chris should act on, with reasoning.

## Risks & Watch Items
What to monitor this week.

## Recommended Actions
2-3 concrete things to do this week.

## Sources
Full list of all URLs referenced.

Rules:
- Every claim needs a source link from the search results
- Currency in both K and USD
- If search results don't cover a topic, say "No recent coverage found" — don't speculate
- British English`;

function EmptyState({ onSend, onBriefing }) {
  const starters = [
    { label: 'Research a topic', text: 'Research the current state of digital agriculture in Zambia', agent: 'Scout' },
    { label: 'Draft an email', text: 'Draft a professional email introducing Zamai Solutions to a potential partner', agent: 'Pen' },
    { label: 'Plan a project', text: 'Create a project plan for launching ZamaiPort internally', agent: 'Helm' },
    { label: 'Review code', text: 'Review this React component for performance issues', agent: 'Forge' },
  ];

  return (
    <div className="flex flex-col items-center justify-center h-full max-w-lg mx-auto text-center">
      <h2 className="font-display text-2xl font-bold text-t1 mb-2">
        Zamai<span className="text-eg-vivid">Port</span>
      </h2>
      <p className="text-sm text-t3 mb-8">
        Your six agents, one orchestrator. Ask anything — Bridge will route it.
      </p>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-2 w-full mb-4">
        <button onClick={onBriefing} className="p-3 rounded-xl bg-eg-mid/10 border border-eg-vivid/20 hover:border-eg-vivid/50 transition-colors group cursor-pointer text-left">
          <p className="text-lg mb-1">📊</p>
          <p className="text-xs text-t1 font-semibold group-hover:text-eg-vivid transition-colors">Weekly Briefing</p>
          <p className="text-[10px] text-t4">News & opportunities</p>
        </button>
        <button onClick={() => onSend('Check my inbox and summarise the most important emails')} className="p-3 rounded-xl bg-eg-mid/10 border border-eg-vivid/20 hover:border-eg-vivid/50 transition-colors group cursor-pointer text-left">
          <p className="text-lg mb-1">📧</p>
          <p className="text-xs text-t1 font-semibold group-hover:text-eg-vivid transition-colors">Check Email</p>
          <p className="text-[10px] text-t4">Inbox summary</p>
        </button>
        <button onClick={() => onSend("What's on my calendar this week?")} className="p-3 rounded-xl bg-eg-mid/10 border border-eg-vivid/20 hover:border-eg-vivid/50 transition-colors group cursor-pointer text-left">
          <p className="text-lg mb-1">📅</p>
          <p className="text-xs text-t1 font-semibold group-hover:text-eg-vivid transition-colors">Calendar</p>
          <p className="text-[10px] text-t4">Upcoming events</p>
        </button>
        <button onClick={() => onSend('Show my recent Google Drive files')} className="p-3 rounded-xl bg-eg-mid/10 border border-eg-vivid/20 hover:border-eg-vivid/50 transition-colors group cursor-pointer text-left">
          <p className="text-lg mb-1">📁</p>
          <p className="text-xs text-t1 font-semibold group-hover:text-eg-vivid transition-colors">Drive Files</p>
          <p className="text-[10px] text-t4">Recent documents</p>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 w-full">
        {starters.map((s) => (
          <button
            key={s.label}
            onClick={() => onSend(s.text)}
            className="text-left p-3 rounded-xl bg-s2 border border-s4/30 hover:border-eg-vivid/40 transition-colors group cursor-pointer"
          >
            <p className="text-xs text-t1 font-medium group-hover:text-eg-vivid transition-colors">{s.label}</p>
            <p className="text-[11px] text-t4 mt-0.5">{s.agent}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

export default App;
