import { useState, useCallback, useRef, useEffect } from 'react';
import { routeMessage, executePipeline } from '../agents/bridge';

export function useChat() {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeAgent, setActiveAgent] = useState(null);
  const [pipelineStatus, setPipelineStatus] = useState(null);
  const [queue, setQueue] = useState([]);
  const historyRef = useRef([]);
  const processingRef = useRef(false);
  const abortRef = useRef(null);

  const processMessage = useCallback(async (text, attachments = []) => {
    setIsLoading(true);
    setPipelineStatus(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const routing = await routeMessage(text, controller.signal);

      if (controller.signal.aborted) return;

      setPipelineStatus({
        pipeline: routing.pipeline,
        reasoning: routing.reasoning,
        current: 0,
        agentOutputs: {},
      });

      // Build content blocks for first agent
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
        controller.signal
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

      // Store text-only in history (no base64 images)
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
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: 'Stopped.',
            timestamp: Date.now(),
            pipeline: [],
            isError: false,
          },
        ]);
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `Error: ${err.message}`,
          timestamp: Date.now(),
          pipeline: [],
          isError: true,
        },
      ]);
    } finally {
      abortRef.current = null;
      setIsLoading(false);
      setActiveAgent(null);
      setPipelineStatus(null);
    }
  }, []);

  // Process the queue sequentially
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
    const userMsg = {
      role: 'user',
      content: text,
      timestamp: Date.now(),
      attachments: attachments.map((a) => ({
        name: a.name,
        fileType: a.fileType,
        preview: a.preview,
      })),
    };
    setMessages((prev) => [...prev, userMsg]);
    setQueue((q) => [...q, { text, attachments }]);
  }, []);

  const stopOutput = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
  }, []);

  const clearChat = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    setMessages([]);
    setQueue([]);
    historyRef.current = [];
    setPipelineStatus(null);
  }, []);

  return { messages, isLoading, activeAgent, pipelineStatus, sendMessage, clearChat, stopOutput, queueLength: queue.length };
}
