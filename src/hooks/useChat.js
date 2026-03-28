import { useState, useCallback, useRef } from 'react';
import { routeMessage, executePipeline } from '../agents/bridge';

export function useChat() {
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [activeAgent, setActiveAgent] = useState(null);
  const [pipelineStatus, setPipelineStatus] = useState(null);
  const historyRef = useRef([]);

  const sendMessage = useCallback(async (text) => {
    const userMsg = { role: 'user', content: text, timestamp: Date.now() };
    setMessages((prev) => [...prev, userMsg]);
    setIsLoading(true);
    setPipelineStatus(null);

    try {
      // Route through Bridge
      const routing = await routeMessage(text);

      setPipelineStatus({
        pipeline: routing.pipeline,
        reasoning: routing.reasoning,
        current: 0,
        agentOutputs: {},
      });

      // Execute the pipeline
      const finalOutput = await executePipeline(
        routing.pipeline,
        text,
        historyRef.current,
        {
          onAgentStart: (agentId, idx, total) => {
            setActiveAgent(agentId);
            setPipelineStatus((prev) => ({ ...prev, current: idx }));
          },
          onAgentComplete: (agentId, output, idx, total) => {
            setPipelineStatus((prev) => ({
              ...prev,
              current: idx + 1,
              agentOutputs: { ...prev.agentOutputs, [agentId]: output },
            }));
          },
          onError: (agentId, err) => {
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

      // Keep conversation history for context (last 10 exchanges)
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
    }
  }, []);

  const clearChat = useCallback(() => {
    setMessages([]);
    historyRef.current = [];
    setPipelineStatus(null);
  }, []);

  return { messages, isLoading, activeAgent, pipelineStatus, sendMessage, clearChat };
}
