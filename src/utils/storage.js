const STORAGE_KEY = 'zamai-data';

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { projects: [], chats: [], activeProjectId: null, activeChatId: null };
    return JSON.parse(raw);
  } catch {
    return { projects: [], chats: [], activeProjectId: null, activeChatId: null };
  }
}

function save(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// --- Projects ---

export function getProjects() {
  return load().projects;
}

export function createProject(name) {
  const data = load();
  const project = { id: crypto.randomUUID(), name, createdAt: Date.now() };
  data.projects.push(project);
  save(data);
  return project;
}

export function renameProject(id, name) {
  const data = load();
  const p = data.projects.find((p) => p.id === id);
  if (p) p.name = name;
  save(data);
}

export function deleteProject(id) {
  const data = load();
  data.projects = data.projects.filter((p) => p.id !== id);
  // Move chats to unassigned
  data.chats.forEach((c) => { if (c.projectId === id) c.projectId = null; });
  if (data.activeProjectId === id) data.activeProjectId = null;
  save(data);
}

// --- Chats ---

export function getChats() {
  return load().chats;
}

export function getChatsByProject(projectId) {
  return load().chats.filter((c) => c.projectId === (projectId || null));
}

export function getChat(id) {
  return load().chats.find((c) => c.id === id) || null;
}

export function createChat(projectId = null) {
  const data = load();
  const chat = {
    id: crypto.randomUUID(),
    projectId,
    title: 'New Chat',
    messages: [],
    history: [],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  data.chats.unshift(chat);
  data.activeChatId = chat.id;
  save(data);
  return chat;
}

export function updateChat(id, updates) {
  const data = load();
  const chat = data.chats.find((c) => c.id === id);
  if (!chat) return;
  Object.assign(chat, updates, { updatedAt: Date.now() });
  save(data);
}

export function deleteChat(id) {
  const data = load();
  data.chats = data.chats.filter((c) => c.id !== id);
  if (data.activeChatId === id) data.activeChatId = null;
  save(data);
}

export function moveChatToProject(chatId, projectId) {
  const data = load();
  const chat = data.chats.find((c) => c.id === chatId);
  if (chat) chat.projectId = projectId || null;
  save(data);
}

// --- Active state ---

export function getActiveChatId() {
  return load().activeChatId;
}

export function setActiveChatId(id) {
  const data = load();
  data.activeChatId = id;
  save(data);
}

// --- Title generation ---

export function generateTitle(messages) {
  const firstUser = messages.find((m) => m.role === 'user');
  if (!firstUser) return 'New Chat';
  let text = firstUser.content || '';

  // If text is very short and has attachments, include file names
  if (text.length < 15 && firstUser.attachments?.length > 0) {
    const files = firstUser.attachments.map((a) => a.name).join(', ');
    text = text ? `${text} — ${files}` : files;
  }

  if (!text) return 'New Chat';
  return text.length > 55 ? text.slice(0, 55) + '...' : text;
}
