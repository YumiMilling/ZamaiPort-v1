import { useState, useRef } from 'react';

export default function ChatInput({ onSend, isLoading, queueLength }) {
  const [text, setText] = useState('');
  const textareaRef = useRef(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleInput = (e) => {
    setText(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 160) + 'px';
  };

  return (
    <form onSubmit={handleSubmit} className="border-t border-s4/50 bg-s1 p-4">
      {queueLength > 0 && (
        <div className="max-w-3xl mx-auto mb-2">
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-eg-vivid/15 text-eg-vivid font-medium">
            {queueLength} message{queueLength > 1 ? 's' : ''} queued
          </span>
        </div>
      )}
      <div className="flex items-end gap-3 max-w-3xl mx-auto">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          placeholder={isLoading ? 'Type to queue next message...' : 'Message ZamaiPort...'}
          rows={1}
          className="flex-1 resize-none bg-s2 text-t1 text-sm rounded-xl px-4 py-3 border border-s4/50 focus:border-eg-vivid focus:outline-none placeholder:text-t4 transition-colors"
        />
        <button
          type="submit"
          disabled={!text.trim()}
          className="shrink-0 w-10 h-10 rounded-xl bg-eg-mid hover:bg-eg-bright disabled:opacity-30 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          {isLoading && !text.trim() ? (
            <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" opacity="0.3" />
              <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          ) : (
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
              <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
            </svg>
          )}
        </button>
      </div>
    </form>
  );
}
