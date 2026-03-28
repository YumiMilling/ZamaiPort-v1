import { useRef, useEffect, useState } from 'react';
import Sidebar from './components/Sidebar';
import MessageBubble from './components/MessageBubble';
import PipelineBadge from './components/PipelineBadge';
import ChatInput from './components/ChatInput';
import ThemeToggle from './components/ThemeToggle';
import ModelSelector from './components/ModelSelector';
import { useChat } from './hooks/useChat';

function LoginScreen() {
  return (
    <div className="flex items-center justify-center h-screen bg-base px-6">
      <div className="text-center max-w-sm w-full">
        <h1 className="font-display text-3xl font-bold text-t1 mb-2">
          Zamai<span className="text-eg-vivid">Port</span>
        </h1>
        <p className="text-sm text-t3 mb-8">Sign in with your Zamai account to continue.</p>
        <a
          href="/.netlify/functions/auth-login"
          className="inline-flex items-center gap-3 px-6 py-3 rounded-xl bg-eg-mid hover:bg-eg-bright text-white font-medium transition-colors"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24">
            <path fill="#fff" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
            <path fill="#fff" opacity=".7" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#fff" opacity=".5" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#fff" opacity=".3" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Sign in with Google
        </a>
      </div>
    </div>
  );
}

function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    fetch('/.netlify/functions/auth-check', { credentials: 'include' })
      .then((res) => res.json())
      .then((data) => {
        setAuthenticated(data.authenticated === true);
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, []);

  if (!authChecked) {
    return (
      <div className="flex items-center justify-center h-screen bg-base">
        <div className="w-6 h-6 border-2 border-eg-vivid border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!authenticated) {
    return <LoginScreen />;
  }

  return <AuthenticatedApp />;
}

function AuthenticatedApp() {
  const {
    chatId, messages, isLoading, activeAgent, pipelineStatus, model,
    sendMessage, stopOutput, loadChat, newChat, deleteCurrentChat, changeModel, queueLength,
  } = useChat();
  const scrollRef = useRef(null);
  const lastMsgRef = useRef(null);
  const prevMsgCount = useRef(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);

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

  // Close sidebar on mobile when navigating
  const handleLoadChat = (id) => { loadChat(id); setSidebarOpen(false); };
  const handleNewChat = (projectId) => { newChat(projectId); setSidebarOpen(false); };

  return (
    <div className="flex h-screen bg-base relative">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/40 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar — hidden on mobile, slide in when open */}
      <div className={`fixed inset-y-0 left-0 z-40 w-64 transition-transform duration-200 lg:relative lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <Sidebar
          activeAgent={activeAgent}
          activeChatId={chatId}
          messageCount={messages.length}
          onNewChat={handleNewChat}
          onLoadChat={handleLoadChat}
          onDeleteChat={deleteCurrentChat}
        />
      </div>

      <main className="flex-1 flex flex-col min-w-0">
        <header className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-s4/50 bg-s1/80 backdrop-blur-sm">
          <div className="flex items-center gap-3">
            {/* Hamburger menu — mobile only */}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden p-1 text-t3 hover:text-t1 cursor-pointer"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <div>
              <h2 className="font-display text-sm font-semibold text-t1">Bridge</h2>
              <p className="text-[11px] text-t4 hidden sm:block">Routes your request to the right agent(s)</p>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            {isLoading && activeAgent && (
              <div className="flex items-center gap-2 text-xs text-t3 hidden sm:flex">
                <div className="w-1.5 h-1.5 rounded-full animate-pulse bg-eg-vivid" />
                Processing...
              </div>
            )}
            <ModelSelector model={model} onChange={changeModel} />
            <ThemeToggle />
          </div>
        </header>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6">
          {messages.length === 0 ? (
            <EmptyState onSend={sendMessage} onBriefing={() => sendMessage(BRIEFING_PROMPT)} />
          ) : (
            <div className="max-w-3xl mx-auto">
              {messages.map((msg, i) => (
                <div key={i} ref={i === messages.length - 1 ? lastMsgRef : null}>
                  <MessageBubble message={msg} />
                </div>
              ))}
              {isLoading && pipelineStatus && pipelineStatus.pipeline.length > 0 && (
                <PipelineBadge
                  pipeline={pipelineStatus.pipeline}
                  current={pipelineStatus.current}
                  reasoning={pipelineStatus.reasoning}
                />
              )}
              {isLoading && pipelineStatus && pipelineStatus.pipeline.length === 0 && (
                <div className="mb-4 msg-appear">
                  <div className="bg-s2 rounded-2xl border border-s4/30 px-4 py-3 max-w-[90%] sm:max-w-[75%]">
                    <div className="flex items-center gap-2">
                      <div className="flex gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-eg-vivid animate-bounce" style={{ animationDelay: '0ms' }} />
                        <span className="w-1.5 h-1.5 rounded-full bg-eg-vivid animate-bounce" style={{ animationDelay: '150ms' }} />
                        <span className="w-1.5 h-1.5 rounded-full bg-eg-vivid animate-bounce" style={{ animationDelay: '300ms' }} />
                      </div>
                      <span className="text-xs text-t3">{pipelineStatus.reasoning}</span>
                    </div>
                  </div>
                </div>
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
    <div className="flex flex-col items-center justify-center h-full max-w-lg mx-auto text-center px-4">
      <h2 className="font-display text-xl sm:text-2xl font-bold text-t1 mb-2">
        Zamai<span className="text-eg-vivid">Port</span>
      </h2>
      <p className="text-sm text-t3 mb-6 sm:mb-8">
        Your six agents, one orchestrator. Ask anything — Bridge will route it.
      </p>

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-2 w-full mb-3 sm:mb-4">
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
