'use client';

import { useState, useRef, useEffect } from 'react';

interface Message {
  id: number;
  role: 'user' | 'ai';
  text: string;
}

type Status = 'idle' | 'uploading' | 'ready' | 'error';

const API = '/api/backend';

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [statusMsg, setStatusMsg] = useState('No document');
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState('');
  const [docReady, setDocReady] = useState(false);
  const [isAsking, setIsAsking] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function handleFileSelect(f: File | null | undefined) {
    if (!f || f.type !== 'application/pdf') return;
    setFile(f);
    setStatus('idle');
    setStatusMsg('Ready to upload');
  }

  async function uploadDoc() {
    if (!file) return;
    setStatus('uploading');
    setStatusMsg('Uploading…');

    const form = new FormData();
    form.append('file', file);

    try {
      const res = await fetch(`${API}/document`, { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Upload failed');
      setStatus('ready');
      setStatusMsg('Document ready');
      setDocReady(true);
    } catch (err) {
      const error = err as Error;
      setStatus('error');
      setStatusMsg('Upload failed');
      addMsg('ai', `❌ Upload error: ${error.message}`);
    }
  }

  async function sendQuestion() {
    const q = question.trim();
    if (!q || !docReady || isAsking) return;
    setQuestion('');
    setIsAsking(true);
    addMsg('user', q);
    addMsg('ai', '__typing__');

    try {
      const res = await fetch(`${API}/question`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Error');
      replaceTyping(data.answer);
    } catch (err) {
      const error = err as Error;
      replaceTyping(`Error: ${error.message}`);
    }
    setIsAsking(false);
  }

  async function clearDocs() {
    try { await fetch(`${API}/document`, { method: 'DELETE' }); } catch {}
    setFile(null);
    setDocReady(false);
    setStatus('idle');
    setStatusMsg('No document');
    setMessages([]);
  }

  function addMsg(role: 'user' | 'ai', text: string) {
    setMessages(prev => [...prev, { role, text, id: Date.now() + Math.random() }]);
  }

  function replaceTyping(text: string) {
    setMessages(prev => {
      const copy = [...prev];
      const idx = copy.findLastIndex((m: Message) => m.text === '__typing__');
      if (idx !== -1) copy[idx] = { ...copy[idx], text };
      return copy;
    });
  }

  function handleKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendQuestion(); }
  }

  const statusClasses: Record<Status, { pill: string; dot: string; text: string }> = {
    idle:      { pill: 'bg-surface2 border-hint',       dot: 'bg-hint',                                text: 'text-muted' },
    uploading: { pill: 'bg-warn-bg border-warn',        dot: 'bg-warn animate-[pulse_1.2s_infinite]',   text: 'text-warn-text' },
    ready:     { pill: 'bg-accent-light border-accent', dot: 'bg-accent',                               text: 'text-accent-dark' },
    error:     { pill: 'bg-danger-bg border-danger',    dot: 'bg-danger',                               text: 'text-danger-text' },
  };
  const sc = statusClasses[status];

  return (
    <div className="h-screen grid grid-cols-[280px_1fr] overflow-hidden">

      {/* ── SIDEBAR ── */}
      <aside className="bg-surface2 border-r-[0.5px] border-border flex flex-col p-5 gap-6">

        {/* Logo */}
        <div className="flex items-center gap-2.5 pb-4 border-b-[0.5px] border-border">
          <div className="w-10 h-10 bg-gradient-to-br from-accent to-accent-dark rounded-xl flex items-center justify-center shadow-accent-soft">
            <IconFile className="w-[18px] h-[18px] text-white" />
          </div>
          <div>
            <div className="font-bold text-[15px] tracking-[-0.3px]">DocAsk</div>
            <div className="text-[11px] text-muted font-mono">PDF · RAG · FastAPI</div>
          </div>
        </div>

        {/* Status */}
        <div className="flex flex-col gap-1.5">
          <Label>Status</Label>
          <div className={`inline-flex items-center gap-1.5 py-[5px] px-[10px] rounded-full border-[0.5px] shadow-xs transition-colors duration-300 ${sc.pill}`}>
            <div className={`w-[7px] h-[7px] rounded-full ${sc.dot}`} />
            <span className={`text-[11px] font-mono font-medium ${sc.text}`}>
              {statusMsg}
            </span>
          </div>
        </div>

        {/* Upload zone */}
        <div className="flex flex-col gap-2">
          <Label>Upload PDF</Label>
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={e => {
              e.preventDefault();
              setIsDragging(false);
              handleFileSelect(e.dataTransfer.files[0]);
            }}
            className={`border-[1.5px] border-dashed rounded-xl py-6 px-4 text-center cursor-pointer transition-all duration-200 ease-out ${
              isDragging
                ? 'border-accent bg-accent-light shadow-md scale-[1.02]'
                : file
                ? 'border-accent bg-accent-light shadow-xs'
                : 'border-border2 bg-surface hover:border-hint hover:shadow-xs'
            }`}
          >
            <div className={`mx-auto mb-2 w-11 h-11 rounded-full flex items-center justify-center transition-colors duration-200 ${
              file ? 'bg-accent text-white' : 'bg-surface2 text-hint'
            } ${isDragging ? 'animate-[drift-up_1s_ease-in-out_infinite]' : ''}`}>
              {file ? <IconCheck className="w-5 h-5" /> : <IconUpload className="w-5 h-5" />}
            </div>
            <div className="text-[13px] font-semibold text-text mb-0.5 truncate">
              {file?.name ?? 'Drop PDF here'}
            </div>
            <div className="text-[11px] text-hint font-mono">
              {file ? `${(file.size / 1024).toFixed(0)} KB` : 'or click to browse'}
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={e => handleFileSelect(e.target.files?.[0])}
          />

          <button
            onClick={uploadDoc}
            disabled={!file || status === 'uploading' || status === 'ready'}
            className="w-full py-3 rounded-xl border-none bg-gradient-to-r from-accent to-accent-dark text-white text-[13px] font-semibold cursor-pointer shadow-accent transition-all duration-150 ease-out hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none disabled:hover:brightness-100 disabled:active:scale-100"
          >
            {status === 'uploading' ? 'Uploading…' : status === 'ready' ? '✓ Uploaded' : 'Upload to backend'}
          </button>
        </div>

        {/* Clear */}
        <div className="flex flex-col gap-1.5">
          <Label>Actions</Label>
          <button
            onClick={clearDocs}
            className="w-full py-2.5 rounded-xl border-[0.5px] border-border2 bg-surface text-muted text-[13px] font-medium cursor-pointer flex items-center justify-center gap-1.5 transition-all duration-150 ease-out hover:border-danger hover:text-danger-text hover:bg-danger-bg active:scale-[0.98]"
          >
            <IconTrash className="w-3.5 h-3.5" />
            Clear documents
          </button>
        </div>

        {/* API info */}
        <div className="mt-auto rounded-xl border-[0.5px] border-border bg-surface shadow-xs px-3 py-3 flex flex-col gap-2.5">
          <div className="text-[10px] font-mono text-hint tracking-wide">localhost:8000</div>
          <div className="flex flex-col gap-1.5">
            <EndpointRow method="POST" path="/document" />
            <EndpointRow method="POST" path="/question" />
            <EndpointRow method="DELETE" path="/document" />
          </div>
        </div>
      </aside>

      {/* ── CHAT ── */}
      <main className="flex flex-col bg-surface">

        {/* Header */}
        <div className="py-4 px-6 border-b-[0.5px] border-border flex items-center gap-3">
          <div className={`w-2 h-2 rounded-full transition-all duration-300 ${docReady ? 'bg-accent shadow-[0_0_0_3px_rgba(29,158,117,0.15)]' : 'bg-hint'}`} />
          <div>
            <div className="font-semibold text-[15px] tracking-tight">Ask your document</div>
            <div className="text-xs text-muted font-mono">
              {docReady ? file?.name : 'Upload a PDF to begin'}
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4 min-h-0">
          {messages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3">
              <div className="w-16 h-16 rounded-2xl bg-accent-light text-accent flex items-center justify-center shadow-xs">
                <IconFile className="w-7 h-7" />
              </div>
              <div className="font-semibold text-[15px] text-text">No document loaded</div>
              <div className="text-sm text-hint max-w-[220px] leading-relaxed">Upload a PDF from the sidebar, then ask anything about it.</div>
            </div>
          ) : (
            messages.map(msg => (
              <div
                key={msg.id}
                className={`flex gap-2.5 items-start animate-[message-in_0.25s_ease-out] ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
              >
                <div className={`w-[30px] h-[30px] rounded-full flex-shrink-0 flex items-center justify-center text-[11px] font-bold shadow-xs ${
                  msg.role === 'user' ? 'bg-gradient-to-br from-accent to-accent-dark text-white' : 'bg-surface2 text-text border-[0.5px] border-border2'
                }`}>
                  {msg.role === 'user' ? 'You' : 'AI'}
                </div>

                <div className={`max-w-[72%] py-3 px-4 text-sm leading-relaxed rounded-tl-xl rounded-tr-xl ${
                  msg.role === 'user'
                    ? 'rounded-br-[4px] rounded-bl-xl bg-gradient-to-br from-accent to-accent-dark text-white shadow-accent-soft'
                    : 'rounded-br-xl rounded-bl-[4px] bg-surface2 text-text border-[0.5px] border-border shadow-xs'
                }`}>
                  {msg.text === '__typing__' ? (
                    <div className="flex gap-1 items-center py-[2px]">
                      {[0, 1, 2].map(i => (
                        <div
                          key={i}
                          className="w-1.5 h-1.5 rounded-full bg-muted animate-[bounce_1.2s_infinite]"
                          style={{ animationDelay: `${i * 0.2}s` }}
                        />
                      ))}
                    </div>
                  ) : msg.text}
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input row */}
        <div className="py-4 px-6 border-t-[0.5px] border-border flex gap-2.5 items-end">
          <textarea
            ref={textareaRef}
            value={question}
            onChange={e => setQuestion(e.target.value)}
            onKeyDown={handleKey}
            disabled={!docReady || isAsking}
            placeholder="Ask a question about your document… (Enter to send)"
            rows={1}
            className="flex-1 py-3.5 px-4 rounded-xl border-[1.5px] border-border2 bg-surface2 text-text text-sm resize-none outline-none leading-normal transition-all duration-200 ease-out focus:border-accent focus:bg-surface focus:shadow-[0_0_0_3px_rgba(29,158,117,0.12)] disabled:opacity-50"
          />
          <button
            onClick={sendQuestion}
            disabled={!docReady || isAsking || !question.trim()}
            className="h-[52px] w-[52px] flex-shrink-0 rounded-xl border-none bg-gradient-to-br from-accent to-accent-dark text-white flex items-center justify-center cursor-pointer shadow-accent transition-all duration-150 ease-out hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none disabled:hover:scale-100"
          >
            <IconSend className="w-[18px] h-[18px]" />
          </button>
        </div>
      </main>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[10px] font-semibold tracking-[0.1em] text-hint uppercase">
      {children}
    </div>
  );
}

function EndpointRow({ method, path }: { method: string; path: string }) {
  const color = method === 'DELETE' ? 'bg-danger-bg text-danger-text' : 'bg-accent-light text-accent-dark';
  return (
    <div className="flex items-center gap-2 text-[11px] font-mono">
      <span className={`px-1.5 py-[1px] rounded text-[10px] font-semibold ${color}`}>{method}</span>
      <span className="text-hint">{path}</span>
    </div>
  );
}

function IconUpload({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 16V4M12 4l-4 4M12 4l4 4" />
      <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}

function IconCheck({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

function IconTrash({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
    </svg>
  );
}

function IconSend({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 2 11 13" />
      <path d="M22 2 15 22l-4-9-9-4 20-7Z" />
    </svg>
  );
}

function IconFile({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
      <polyline points="10 9 9 9 8 9" />
    </svg>
  );
}
