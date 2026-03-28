import { useState, useRef } from 'react';
import { validateFile, processFile } from '../utils/fileProcessors';

export default function ChatInput({ onSend, onStop, isLoading, queueLength }) {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState(null);
  const textareaRef = useRef(null);
  const fileInputRef = useRef(null);

  const addFiles = async (files) => {
    setError(null);
    setProcessing(true);
    try {
      for (const file of files) {
        const check = validateFile(file);
        if (!check.valid) {
          setError(check.error);
          continue;
        }
        const processed = await processFile(file);
        setAttachments((prev) => [...prev, processed]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessing(false);
    }
  };

  const removeAttachment = (id) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed && attachments.length === 0) return;
    onSend(trimmed || '(see attached files)', attachments);
    setText('');
    setAttachments([]);
    setError(null);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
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

  const handleDrop = (e) => {
    e.preventDefault();
    e.currentTarget.classList.remove('border-eg-vivid');
    if (e.dataTransfer.files.length > 0) addFiles(Array.from(e.dataTransfer.files));
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.currentTarget.classList.add('border-eg-vivid');
  };

  const handleDragLeave = (e) => {
    e.currentTarget.classList.remove('border-eg-vivid');
  };

  const canSend = text.trim() || attachments.length > 0;

  return (
    <form onSubmit={handleSubmit} className="border-t border-s4/50 bg-s1 p-2 sm:p-4">
      <div className="max-w-3xl mx-auto">
        {queueLength > 0 && (
          <div className="mb-2">
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-eg-vivid/15 text-eg-vivid font-medium">
              {queueLength} message{queueLength > 1 ? 's' : ''} queued
            </span>
          </div>
        )}

        {error && (
          <div className="mb-2 text-[11px] text-red-500">{error}</div>
        )}

        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {attachments.map((a) => (
              <div key={a.id} className="flex items-center gap-1.5 bg-s2 border border-s4/30 rounded-lg px-2 py-1.5 text-[11px] text-t2">
                {a.fileType === 'image' && a.preview ? (
                  <img src={a.preview} alt={a.name} className="w-8 h-8 rounded object-cover" />
                ) : (
                  <svg className="w-4 h-4 text-t3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                )}
                <span className="truncate max-w-[120px]">{a.name}</span>
                <button
                  type="button"
                  onClick={() => removeAttachment(a.id)}
                  className="text-t4 hover:text-t1 cursor-pointer ml-0.5"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <div
          className="flex items-end gap-3"
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
        >
          {/* Attach button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={processing}
            className="shrink-0 w-10 h-10 rounded-xl bg-s2 hover:bg-s3 border border-s4/50 text-t3 hover:text-t1 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
          >
            {processing ? (
              <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" opacity="0.3" />
                <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            ) : (
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
              </svg>
            )}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".png,.jpg,.jpeg,.gif,.webp,.pdf,.docx,.html,.htm,.css,.js,.jsx,.ts,.tsx,.json,.xml,.svg,.csv,.md,.txt,.log,.yml,.yaml,.toml,.py,.rb,.go,.rs,.java,.c,.cpp,.h,.sh,.sql"
            className="hidden"
            onChange={(e) => {
              if (e.target.files.length > 0) addFiles(Array.from(e.target.files));
              e.target.value = '';
            }}
          />

          <textarea
            ref={textareaRef}
            value={text}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            placeholder={isLoading ? 'Type to queue next message...' : 'Message ZamaiPort...'}
            rows={1}
            className="flex-1 resize-none bg-s2 text-t1 text-sm rounded-xl px-4 py-3 border border-s4/50 focus:border-eg-vivid focus:outline-none placeholder:text-t4 transition-colors"
          />

          {/* Send or Stop button */}
          {isLoading && !canSend ? (
            <button
              type="button"
              onClick={onStop}
              className="shrink-0 w-10 h-10 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-500 flex items-center justify-center transition-colors cursor-pointer"
              title="Stop"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="6" width="12" height="12" rx="2" />
              </svg>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              className="shrink-0 w-10 h-10 rounded-xl bg-eg-mid hover:bg-eg-bright disabled:opacity-30 disabled:cursor-not-allowed text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
