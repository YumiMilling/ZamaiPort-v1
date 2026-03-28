import { useState, useCallback, useRef, useEffect } from 'react';
import { routeMessage, executePipeline } from '../agents/bridge';
import * as storage from '../utils/storage';

export function useChat() {
  const [chatId, setChatId] = useState(() => storage.getActiveChatId());
  const [messages, setMessages] = useState(() => {
    const chat = chatId ? storage.getChat(chatId) : null;
    return chat?.messages || [];
  });
  const [isLoading, setIsLoading] = useState(false);
  const [activeAgent, setActiveAgent] = useState(null);
  const [pipelineStatus, setPipelineStatus] = useState(null);
  const [queue, setQueue] = useState([]);
  const [model, setModel] = useState(() => localStorage.getItem('zamai-model') || 'claude-sonnet-4-20250514');
  const historyRef = useRef([]);
  const processingRef = useRef(false);
  const abortRef = useRef(null);

  // Restore history from saved chat
  useEffect(() => {
    if (chatId) {
      const chat = storage.getChat(chatId);
      if (chat?.history) historyRef.current = chat.history;
    }
  }, [chatId]);

  // Persist messages whenever they change
  useEffect(() => {
    if (chatId && messages.length > 0) {
      const title = storage.generateTitle(messages);
      storage.updateChat(chatId, {
        messages: messages.map((m) => ({ ...m, attachments: m.attachments?.map(({ name, fileType }) => ({ name, fileType })) })),
        history: historyRef.current,
        title,
      });
    }
  }, [messages, chatId]);

  const ensureChat = useCallback((projectId) => {
    if (!chatId) {
      const chat = storage.createChat(projectId);
      setChatId(chat.id);
      return chat.id;
    }
    return chatId;
  }, [chatId]);

  const processMessage = useCallback(async (text, attachments = []) => {
    setIsLoading(true);
    setPipelineStatus(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      // Show routing status
      setPipelineStatus({ pipeline: [], reasoning: 'Analysing your request...', current: 0, agentOutputs: {} });

      const routing = await routeMessage(text, controller.signal, model);
      if (controller.signal.aborted) return;

      setPipelineStatus({
        pipeline: routing.pipeline,
        reasoning: routing.reasoning,
        current: 0,
        agentOutputs: {},
      });

      let contentBlocks = null;
      if (attachments.length > 0) {
        contentBlocks = [
          ...attachments.map((a) => a.contentBlock),
          { type: 'text', text },
        ];
      }

      const finalOutput = await executePipeline(
        routing.pipeline,
        text,
        historyRef.current,
        {
          onAgentStart: (agentId, idx) => {
            setActiveAgent(agentId);
            setPipelineStatus((prev) => prev ? { ...prev, current: idx } : prev);
          },
          onAgentComplete: (agentId, output, idx) => {
            setPipelineStatus((prev) =>
              prev
                ? { ...prev, current: idx + 1, agentOutputs: { ...prev.agentOutputs, [agentId]: output } }
                : prev
            );
          },
          onError: () => setActiveAgent(null),
        },
        contentBlocks,
        controller.signal,
        model
      );

      if (controller.signal.aborted) return;

      const assistantMsg = {
        role: 'assistant',
        content: finalOutput,
        timestamp: Date.now(),
        pipeline: routing.pipeline,
        reasoning: routing.reasoning,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      const historyContent = attachments.length > 0
        ? `${text}\n\n[Attached: ${attachments.map((a) => a.name).join(', ')}]`
        : text;

      historyRef.current = [
        ...historyRef.current,
        { role: 'user', content: historyContent },
        { role: 'assistant', content: finalOutput },
      ].slice(-20);
    } catch (err) {
      if (err.name === 'AbortError' || controller.signal.aborted) {
        setMessages((prev) => [...prev, { role: 'assistant', content: 'Stopped.', timestamp: Date.now(), pipeline: [] }]);
        return;
      }
      setMessages((prev) => [...prev, { role: 'assistant', content: `Error: ${err.message}`, timestamp: Date.now(), pipeline: [], isError: true }]);
    } finally {
      abortRef.current = null;
      setIsLoading(false);
      setActiveAgent(null);
      setPipelineStatus(null);
    }
  }, [model]);

  // Process queue
  useEffect(() => {
    if (processingRef.current || queue.length === 0) return;
    processingRef.current = true;
    const next = queue[0];
    setQueue((q) => q.slice(1));
    processMessage(next.text, next.attachments).finally(() => {
      processingRef.current = false;
    });
  }, [queue, isLoading, processMessage]);

  const sendMessage = useCallback((text, attachments = []) => {
    ensureChat();
    const userMsg = {
      role: 'user',
      content: text,
      timestamp: Date.now(),
      attachments: attachments.map((a) => ({ name: a.name, fileType: a.fileType, preview: a.preview })),
    };
    setMessages((prev) => [...prev, userMsg]);
    setQueue((q) => [...q, { text, attachments }]);
  }, [ensureChat]);

  const stopOutput = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
  }, []);

  const loadChat = useCallback((id) => {
    if (abortRef.current) abortRef.current.abort();
    const chat = storage.getChat(id);
    if (!chat) return;
    setChatId(id);
    setMessages(chat.messages || []);
    historyRef.current = chat.history || [];
    setQueue([]);
    setPipelineStatus(null);
    storage.setActiveChatId(id);
  }, []);

  const newChat = useCallback((projectId = null) => {
    if (abortRef.current) abortRef.current.abort();
    const chat = storage.createChat(projectId);
    setChatId(chat.id);
    setMessages([]);
    historyRef.current = [];
    setQueue([]);
    setPipelineStatus(null);
  }, []);

  const deleteCurrentChat = useCallback(() => {
    if (chatId) storage.deleteChat(chatId);
    setChatId(null);
    setMessages([]);
    historyRef.current = [];
    setQueue([]);
    setPipelineStatus(null);
  }, [chatId]);

  const changeModel = useCallback((newModel) => {
    setModel(newModel);
    localStorage.setItem('zamai-model', newModel);
  }, []);

  return {
    chatId,
    messages,
    isLoading,
    activeAgent,
    pipelineStatus,
    model,
    sendMessage,
    stopOutput,
    loadChat,
    newChat,
    deleteCurrentChat,
    changeModel,
    queueLength: queue.length,
  };
}
