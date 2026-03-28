import { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AGENTS } from '../agents/definitions';
import { sendEmail, searchContacts, saveToDrive } from '../agents/google';

export default function MessageBubble({ message }) {
  const isUser = message.role === 'user';
  const isError = message.isError || (!isUser && message.content?.startsWith('Error from '));
  const contentRef = useRef(null);

  const handleExport = async (format) => {
    const el = contentRef.current;
    if (!el) return;

    if (format === 'pdf') {
      const html2pdf = (await import('html2pdf.js')).default;
      const wrapper = document.createElement('div');
      wrapper.innerHTML = el.innerHTML;
      wrapper.style.cssText = 'font-family: "DM Sans", sans-serif; color: #1A1918; padding: 32px; max-width: 700px;';

      // Style tables for PDF
      wrapper.querySelectorAll('table').forEach((t) => {
        t.style.cssText = 'border-collapse: collapse; width: 100%; margin: 12px 0;';
      });
      wrapper.querySelectorAll('th, td').forEach((c) => {
        c.style.cssText = 'border: 1px solid #D0CFCC; padding: 8px 12px; text-align: left;';
      });
      wrapper.querySelectorAll('th').forEach((h) => {
        h.style.cssText += 'background: #0A4A4B; color: white; font-weight: 600;';
      });
      wrapper.querySelectorAll('h1, h2, h3').forEach((h) => {
        h.style.cssText = 'color: #073233; margin-top: 16px;';
      });

      html2pdf()
        .set({
          margin: [12, 12],
          filename: 'zamai-output.pdf',
          image: { type: 'jpeg', quality: 0.98 },
          html2canvas: { scale: 2 },
          jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        })
        .from(wrapper)
        .save();
    } else if (format === 'word') {
      const html = `
        <html xmlns:o="urn:schemas-microsoft-com:office:office"
              xmlns:w="urn:schemas-microsoft-com:office:word"
              xmlns="http://www.w3.org/TR/REC-html40">
        <head><meta charset="utf-8">
        <style>
          body { font-family: Calibri, sans-serif; color: #1A1918; padding: 24px; }
          table { border-collapse: collapse; width: 100%; margin: 12px 0; }
          th, td { border: 1px solid #D0CFCC; padding: 8px 12px; }
          th { background: #0A4A4B; color: white; }
          h1, h2, h3 { color: #073233; }
          hr { border: none; border-top: 1px solid #D0CFCC; margin: 16px 0; }
        </style></head>
        <body>${el.innerHTML}</body></html>`;

      const blob = new Blob([html], { type: 'application/msword' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'zamai-output.doc';
      a.click();
      URL.revokeObjectURL(url);
    } else if (format === 'html') {
      const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<title>ZamaiPort Output</title>
<style>
  body { font-family: 'DM Sans', sans-serif; color: #1A1918; padding: 32px; max-width: 720px; margin: 0 auto; }
  table { border-collapse: collapse; width: 100%; margin: 12px 0; }
  th, td { border: 1px solid #D0CFCC; padding: 8px 12px; text-align: left; }
  th { background: #0A4A4B; color: white; }
  h1, h2, h3 { color: #073233; }
  hr { border: none; border-top: 1px solid #D0CFCC; margin: 16px 0; }
  code { background: #E8E7E4; padding: 2px 6px; border-radius: 4px; font-size: 0.9em; }
  pre { background: #E8E7E4; padding: 12px 16px; border-radius: 8px; overflow-x: auto; }
  pre code { background: none; padding: 0; }
  blockquote { border-left: 3px solid #14A0A3; padding-left: 12px; color: #6B6862; }
</style></head>
<body>${el.innerHTML}</body></html>`;

      const blob = new Blob([html], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'zamai-output.html';
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4 msg-appear`}>
      <div
        className={`max-w-[90%] sm:max-w-[75%] rounded-2xl px-3 sm:px-4 py-3 ${
          isUser
            ? 'bg-eg-mid text-white rounded-br-md'
            : isError
            ? 'bg-red-500/10 text-red-600 rounded-bl-md'
            : 'bg-s2 text-t2 rounded-bl-md border border-s4/30'
        }`}
      >
        {/* Agent pipeline tag */}
        {!isUser && message.pipeline && message.pipeline.length > 0 && (
          <div className="flex items-center gap-1.5 mb-2 pb-2 border-b border-s4/30">
            {message.pipeline.map((id) => {
              const agent = AGENTS[id];
              if (!agent) return null;
              return (
                <span
                  key={id}
                  className="text-[10px] px-1.5 py-0.5 rounded font-medium"
                  style={{ color: agent.color, backgroundColor: agent.color + '15' }}
                >
                  {agent.icon} {agent.name}
                </span>
              );
            })}
          </div>
        )}

        {/* Attachments */}
        {isUser && message.attachments && message.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {message.attachments.map((a, idx) => (
              <div key={idx}>
                {a.fileType === 'image' && a.preview ? (
                  <img src={a.preview} alt={a.name} className="max-w-[200px] max-h-[150px] rounded-lg object-cover" />
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded bg-white/15">
                    <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                    {a.name}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Message content */}
        <div ref={contentRef} className="text-sm leading-relaxed break-words zamai-prose">
          {isUser ? (
            <span className="whitespace-pre-wrap">{message.content}</span>
          ) : (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>
              {message.content}
            </ReactMarkdown>
          )}
        </div>

        {/* Export buttons */}
        {!isUser && !isError && message.content && (
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mt-3 pt-2 border-t border-s4/20">
            <button
              onClick={() => handleExport('pdf')}
              className="flex items-center gap-1 text-[10px] px-2 py-1 rounded bg-s3/50 hover:bg-s3 text-t3 hover:text-t1 transition-colors cursor-pointer"
            >
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="12" y1="18" x2="12" y2="12" />
                <polyline points="9 15 12 18 15 15" />
              </svg>
              PDF
            </button>
            <SaveToDocsButton content={message.content} />
            <button
              onClick={() => handleExport('html')}
              className="flex items-center gap-1 text-[10px] px-2 py-1 rounded bg-s3/50 hover:bg-s3 text-t3 hover:text-t1 transition-colors cursor-pointer"
            >
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="16 18 22 12 16 6" />
                <polyline points="8 6 2 12 8 18" />
              </svg>
              HTML
            </button>
            <CopyButton text={message.content} />
            <SendEmailButton content={message.content} />
          </div>
        )}
      </div>
    </div>
  );
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button
      onClick={handleCopy}
      className="flex items-center gap-1 text-[10px] px-2 py-1 rounded bg-s3/50 hover:bg-s3 text-t3 hover:text-t1 transition-colors cursor-pointer"
    >
      {copied ? (
        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="20 6 9 17 4 12" />
        </svg>
      ) : (
        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

function SendEmailButton({ content }) {
  const [showForm, setShowForm] = useState(false);
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchTimeout = useState(null);

  const handleToChange = (e) => {
    const val = e.target.value;
    setTo(val);

    // Debounced contact search
    if (searchTimeout[0]) clearTimeout(searchTimeout[0]);
    if (val.length >= 2 && !val.includes('@') || (val.includes('@') && val.indexOf('@') > val.length - 4)) {
      searchTimeout[0] = setTimeout(async () => {
        try {
          const results = await searchContacts(val);
          setSuggestions(results);
          setShowSuggestions(results.length > 0);
        } catch {
          setSuggestions([]);
        }
      }, 300);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  const selectContact = (contact) => {
    setTo(contact.email);
    setShowSuggestions(false);
  };

  const handleSend = async () => {
    if (!to || !subject) return;
    setSending(true);
    try {
      const htmlBody = content
        .replace(/^### (.*$)/gm, '<h3>$1</h3>')
        .replace(/^## (.*$)/gm, '<h2>$1</h2>')
        .replace(/^# (.*$)/gm, '<h1>$1</h1>')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/\n/g, '<br>');

      await sendEmail(to, subject, htmlBody);
      setSent(true);
      setTimeout(() => { setSent(false); setShowForm(false); setTo(''); setSubject(''); }, 2000);
    } catch {
      alert('Failed to send email. Check the console for details.');
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <span className="flex items-center gap-1 text-[10px] px-2 py-1 rounded bg-green-500/15 text-green-600 font-medium">
        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
        Sent!
      </span>
    );
  }

  return (
    <div className="relative">
      <button
        onClick={() => setShowForm(!showForm)}
        className="flex items-center gap-1 text-[10px] px-2 py-1 rounded bg-s3/50 hover:bg-s3 text-t3 hover:text-t1 transition-colors cursor-pointer"
      >
        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
          <polyline points="22,6 12,13 2,6" />
        </svg>
        Send Email
      </button>
      {showForm && (
        <div className="absolute bottom-8 left-0 z-50 bg-s2 border border-s4/50 rounded-xl shadow-lg p-3 min-w-[300px]">
          <p className="text-[10px] uppercase tracking-widest text-t4 mb-2">Send as email from chris@zamai.pro</p>
          <div className="relative mb-2">
            <input
              type="text"
              placeholder="To (type name or email)"
              value={to}
              onChange={handleToChange}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              className="w-full text-xs bg-s3 text-t1 rounded-lg px-3 py-2 border border-s4/50 focus:border-eg-vivid focus:outline-none placeholder:text-t4"
            />
            {showSuggestions && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-s2 border border-s4/50 rounded-lg shadow-lg max-h-[160px] overflow-y-auto z-50">
                {suggestions.map((c, i) => (
                  <button
                    key={i}
                    onMouseDown={() => selectContact(c)}
                    className="w-full text-left px-3 py-2 hover:bg-s3 cursor-pointer transition-colors"
                  >
                    <p className="text-xs text-t1 font-medium">{c.name || c.email}</p>
                    <p className="text-[10px] text-t4">{c.email}{c.org ? ` · ${c.org}` : ''}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
          <input
            type="text"
            placeholder="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full text-xs bg-s3 text-t1 rounded-lg px-3 py-2 mb-2 border border-s4/50 focus:border-eg-vivid focus:outline-none placeholder:text-t4"
          />
          <div className="flex gap-2">
            <button
              onClick={handleSend}
              disabled={!to || !subject || sending}
              className="flex-1 text-xs py-1.5 rounded-lg bg-eg-mid hover:bg-eg-bright text-white font-medium disabled:opacity-30 cursor-pointer transition-colors"
            >
              {sending ? 'Sending...' : 'Send'}
            </button>
            <button
              onClick={() => setShowForm(false)}
              className="text-xs py-1.5 px-3 rounded-lg bg-s3 text-t3 hover:text-t1 cursor-pointer transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SaveToDocsButton({ content }) {
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const title = `ZamaiPort — ${new Date().toLocaleDateString('en-GB')}`;
      const htmlContent = content
        .replace(/^### (.*$)/gm, '<h3>$1</h3>')
        .replace(/^## (.*$)/gm, '<h2>$1</h2>')
        .replace(/^# (.*$)/gm, '<h1>$1</h1>')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/\n/g, '<br>');
      const result = await saveToDrive(title, htmlContent);
      setSaved(true);
      if (result.webViewLink) window.open(result.webViewLink, '_blank');
      setTimeout(() => setSaved(false), 3000);
    } catch {
      alert('Failed to save to Google Docs.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <button
      onClick={handleSave}
      disabled={saving}
      className="flex items-center gap-1 text-[10px] px-2 py-1 rounded bg-s3/50 hover:bg-s3 text-t3 hover:text-t1 transition-colors cursor-pointer disabled:opacity-50"
    >
      {saved ? (
        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="20 6 9 17 4 12" /></svg>
      ) : (
        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="12" y1="18" x2="12" y2="12" />
          <polyline points="9 15 12 12 15 15" />
        </svg>
      )}
      {saving ? 'Saving...' : saved ? 'Saved!' : 'Google Docs'}
    </button>
  );
}
