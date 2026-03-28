import { useState, useEffect, useCallback } from 'react';
import { getAllAgents } from '../agents/definitions';
import * as storage from '../utils/storage';

const agents = getAllAgents();

export default function Sidebar({ activeAgent, activeChatId, messageCount, onNewChat, onLoadChat, onDeleteChat }) {
  const [projects, setProjects] = useState([]);
  const [chats, setChats] = useState([]);
  const [expandedProjects, setExpandedProjects] = useState({});
  const [showAgents, setShowAgents] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [newProjectName, setNewProjectName] = useState('');

  const refresh = useCallback(() => {
    setProjects(storage.getProjects());
    setChats(storage.getChats());
  }, []);

  useEffect(() => { refresh(); }, [refresh, activeChatId, messageCount]);

  const handleNewProject = () => {
    const name = prompt('Project name:');
    if (!name?.trim()) return;
    const project = storage.createProject(name.trim());
    setExpandedProjects((p) => ({ ...p, [project.id]: true }));
    refresh();
  };

  const handleRenameProject = (id, name) => {
    storage.renameProject(id, name);
    setEditingProject(null);
    refresh();
  };

  const handleDeleteProject = (id) => {
    if (!confirm('Delete this project? Chats will move to General.')) return;
    storage.deleteProject(id);
    refresh();
  };

  const handleDeleteChat = (id, e) => {
    e.stopPropagation();
    storage.deleteChat(id);
    if (id === activeChatId) onDeleteChat?.();
    refresh();
  };

  const handleMoveChat = (chatId, projectId) => {
    storage.moveChatToProject(chatId, projectId);
    refresh();
  };

  const toggleProject = (id) => {
    setExpandedProjects((p) => ({ ...p, [id]: !p[id] }));
  };

  const unassignedChats = chats.filter((c) => !c.projectId);
  const formatDate = (ts) => {
    const d = new Date(ts);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return 'Today';
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };

  return (
    <aside className="w-64 bg-s1 border-r border-s4/50 flex flex-col h-screen shrink-0">
      {/* Logo */}
      <div className="p-5 border-b border-s4/50">
        <h1 className="font-display text-xl font-bold text-t1 tracking-tight">
          Zamai<span className="text-eg-vivid">Port</span>
        </h1>
        <p className="text-xs text-t4 mt-1">Chris's Agent Portal</p>
      </div>

      {/* New chat + project buttons */}
      <div className="p-3 flex gap-2">
        <button
          onClick={() => onNewChat()}
          className="flex-1 py-2.5 px-4 rounded-lg bg-eg-mid hover:bg-eg-bright text-white text-sm font-medium transition-colors cursor-pointer"
        >
          + New Chat
        </button>
        <button
          onClick={handleNewProject}
          className="py-2.5 px-3 rounded-lg bg-s2 hover:bg-s3 border border-s4/30 text-t3 hover:text-t1 text-sm transition-colors cursor-pointer"
          title="New Project"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
            <line x1="12" y1="11" x2="12" y2="17" />
            <line x1="9" y1="14" x2="15" y2="14" />
          </svg>
        </button>
      </div>

      {/* Chat history */}
      <div className="flex-1 overflow-y-auto px-3 pb-2">
        {/* Projects */}
        {projects.map((project) => {
          const projectChats = chats.filter((c) => c.projectId === project.id);
          const isExpanded = expandedProjects[project.id] !== false;

          return (
            <div key={project.id} className="mb-1">
              <div className="flex items-center group">
                <button
                  onClick={() => toggleProject(project.id)}
                  className="flex items-center gap-2 flex-1 px-2 py-1.5 text-[11px] uppercase tracking-widest text-t3 hover:text-t1 transition-colors cursor-pointer"
                >
                  <svg className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-90' : ''}`} viewBox="0 0 24 24" fill="currentColor">
                    <path d="M9 6l6 6-6 6z" />
                  </svg>
                  {editingProject === project.id ? (
                    <input
                      autoFocus
                      className="bg-transparent text-t1 text-[11px] uppercase tracking-widest outline-none border-b border-eg-vivid w-full"
                      defaultValue={project.name}
                      onClick={(e) => e.stopPropagation()}
                      onBlur={(e) => handleRenameProject(project.id, e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') handleRenameProject(project.id, e.target.value); }}
                    />
                  ) : (
                    <span className="truncate">{project.name}</span>
                  )}
                  <span className="text-t4 ml-auto">{projectChats.length}</span>
                </button>
                <div className="hidden group-hover:flex items-center gap-0.5 mr-1">
                  <button
                    onClick={(e) => { e.stopPropagation(); onNewChat(project.id); }}
                    className="p-0.5 text-t4 hover:text-t1 cursor-pointer" title="New chat in project"
                  >
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); setEditingProject(project.id); }}
                    className="p-0.5 text-t4 hover:text-t1 cursor-pointer" title="Rename"
                  >
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDeleteProject(project.id); }}
                    className="p-0.5 text-t4 hover:text-red-500 cursor-pointer" title="Delete project"
                  >
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
                  </button>
                </div>
              </div>

              {isExpanded && (
                <div className="ml-2 space-y-0.5">
                  {projectChats.length === 0 && (
                    <p className="text-[10px] text-t4 px-2 py-1 italic">No chats yet</p>
                  )}
                  {projectChats.map((chat) => (
                    <ChatItem
                      key={chat.id}
                      chat={chat}
                      isActive={chat.id === activeChatId}
                      onClick={() => onLoadChat(chat.id)}
                      onDelete={(e) => handleDeleteChat(chat.id, e)}
                      onMove={(projectId) => handleMoveChat(chat.id, projectId)}
                      projects={projects}
                      formatDate={formatDate}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {/* Unassigned / General chats */}
        {unassignedChats.length > 0 && (
          <div className="mb-1">
            <p className="text-[10px] uppercase tracking-widest text-t4 px-2 mb-1 mt-2">Recent</p>
            <div className="space-y-0.5">
              {unassignedChats.map((chat) => (
                <ChatItem
                  key={chat.id}
                  chat={chat}
                  isActive={chat.id === activeChatId}
                  onClick={() => onLoadChat(chat.id)}
                  onDelete={(e) => handleDeleteChat(chat.id, e)}
                  onMove={(projectId) => handleMoveChat(chat.id, projectId)}
                  projects={projects}
                  formatDate={formatDate}
                />
              ))}
            </div>
          </div>
        )}

        {/* Agents toggle */}
        <div className="mt-3">
          <button
            onClick={() => setShowAgents(!showAgents)}
            className="flex items-center gap-2 w-full px-2 py-1.5 text-[10px] uppercase tracking-widest text-t4 hover:text-t3 transition-colors cursor-pointer"
          >
            <svg className={`w-3 h-3 transition-transform ${showAgents ? 'rotate-90' : ''}`} viewBox="0 0 24 24" fill="currentColor">
              <path d="M9 6l6 6-6 6z" />
            </svg>
            Agents
          </button>
          {showAgents && (
            <div className="space-y-1 mt-1">
              {agents.map((agent) => (
                <div
                  key={agent.id}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                    activeAgent === agent.id ? 'bg-s3' : 'hover:bg-s2'
                  }`}
                >
                  <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: agent.color }} />
                  <div className="min-w-0">
                    <p className="text-xs text-t1 font-medium truncate">{agent.name}</p>
                    <p className="text-[10px] text-t4 truncate">{agent.role}</p>
                  </div>
                  {activeAgent === agent.id && (
                    <div className="ml-auto w-1.5 h-1.5 rounded-full animate-pulse shrink-0" style={{ backgroundColor: agent.color }} />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-s4/50">
        <p className="text-[10px] text-t4">Bridge Orchestrator v1 · Zamai Solutions</p>
      </div>
    </aside>
  );
}

function ChatItem({ chat, isActive, onClick, onDelete, onMove, projects, formatDate }) {
  const [showMenu, setShowMenu] = useState(false);

  return (
    <div
      onClick={onClick}
      className={`group flex items-center gap-2 px-2 py-1.5 rounded-lg transition-colors cursor-pointer ${
        isActive ? 'bg-s3' : 'hover:bg-s2'
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="text-xs text-t1 truncate">{chat.title || 'New Chat'}</p>
        <p className="text-[10px] text-t4">{formatDate(chat.updatedAt || chat.createdAt)}</p>
      </div>
      <div className="relative">
        <button
          onClick={(e) => { e.stopPropagation(); setShowMenu(!showMenu); }}
          className="hidden group-hover:block p-0.5 text-t4 hover:text-t1 cursor-pointer"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" />
          </svg>
        </button>
        {showMenu && (
          <div
            className="absolute right-0 top-5 z-50 bg-s2 border border-s4/50 rounded-lg shadow-lg py-1 min-w-[140px]"
            onClick={(e) => e.stopPropagation()}
            onMouseLeave={() => setShowMenu(false)}
          >
            {projects.length > 0 && (
              <>
                <p className="text-[9px] uppercase tracking-widest text-t4 px-3 py-1">Move to</p>
                {chat.projectId && (
                  <button onClick={() => { onMove(null); setShowMenu(false); }} className="w-full text-left px-3 py-1.5 text-[11px] text-t2 hover:bg-s3 cursor-pointer">
                    General
                  </button>
                )}
                {projects.filter((p) => p.id !== chat.projectId).map((p) => (
                  <button key={p.id} onClick={() => { onMove(p.id); setShowMenu(false); }} className="w-full text-left px-3 py-1.5 text-[11px] text-t2 hover:bg-s3 cursor-pointer truncate">
                    {p.name}
                  </button>
                ))}
                <div className="border-t border-s4/30 my-1" />
              </>
            )}
            <button onClick={(e) => { onDelete(e); setShowMenu(false); }} className="w-full text-left px-3 py-1.5 text-[11px] text-red-500 hover:bg-s3 cursor-pointer">
              Delete
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
