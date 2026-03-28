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

  const processMessage = useCallback(async (text) => {
    setIsLoading(true);
    setPipelineStatus(null);

    try {
      const routing = await routeMessage(text);

      setPipelineStatus({
        pipeline: routing.pipeline,
        reasoning: routing.reasoning,
        current: 0,
        agentOutputs: {},
      });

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
          onError: () => {
            setActiveAgent(null);
          },
        }
      );

      const assistantMsg = {
        role: 'assistant',
        content: finalOutput,
        timestamp: Date.now(),
        pipeline: routing.pipeline,
        reasoning: routing.reasoning,
      };

      setMessages((prev) => [...prev, assistantMsg]);

      historyRef.current = [
        ...historyRef.current,
        { role: 'user', content: text },
        { role: 'assistant', content: finalOutput },
      ].slice(-20);
    } catch (err) {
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

    processMessage(next).finally(() => {
      processingRef.current = false;
    });
  }, [queue, isLoading, processMessage]);

  const sendMessage = useCallback((text) => {
    const userMsg = { role: 'user', content: text, timestamp: Date.now() };
    setMessages((prev) => [...prev, userMsg]);

    if (processingRef.current) {
      // Queue it — will be processed after current finishes
      setQueue((q) => [...q, text]);
    } else {
      setQueue((q) => [...q, text]);
    }
  }, []);

  const clearChat = useCallback(() => {
    setMessages([]);
    setQueue([]);
    historyRef.current = [];
    setPipelineStatus(null);
  }, []);

  return { messages, isLoading, activeAgent, pipelineStatus, sendMessage, clearChat, queueLength: queue.length };
}
