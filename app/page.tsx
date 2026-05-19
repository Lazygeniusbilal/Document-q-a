'use client';

import { useState, useRef, useEffect } from 'react';

interface Message {
  id: number;
  role: 'user' | 'ai';
  text: string;
}

type Status = 'idle' | 'uploading' | 'ready' | 'error';

const API = '/api';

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
        body: JSON.stringify({ document: q }),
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

  const statusColors: Record<Status, { bg: string; color: string; dot: string }> = {
    idle:      { bg: '#f0efeb', color: '#6b6b66', dot: '#9e9e98' },
    uploading: { bg: '#FAEEDA', color: '#854F0B', dot: '#EF9F27' },
    ready:     { bg: '#E1F5EE', color: '#0F6E56', dot: '#1D9E75' },
    error:     { bg: '#FCEBEB', color: '#A32D2D', dot: '#E24B4A' },
  };
  const sc = statusColors[status];

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '2rem',
    }}>
      <div style={{
        width: '100%',
        maxWidth: '900px',
        display: 'grid',
        gridTemplateColumns: '280px 1fr',
        minHeight: '600px',
        borderRadius: '14px',
        overflow: 'hidden',
        border: '0.5px solid rgba(0,0,0,0.18)',
        boxShadow: '0 8px 40px rgba(0,0,0,0.08)',
      }}>

        {/* ── SIDEBAR ── */}
        <aside style={{
          background: '#f0efeb',
          borderRight: '0.5px solid rgba(0,0,0,0.1)',
          display: 'flex',
          flexDirection: 'column',
          padding: '1.25rem',
          gap: '1.25rem',
        }}>

          {/* Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: '1rem', borderBottom: '0.5px solid rgba(0,0,0,0.1)' }}>
            <div style={{ width: 36, height: 36, background: '#1D9E75', borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="16" y1="13" x2="8" y2="13"/>
                <line x1="16" y1="17" x2="8" y2="17"/>
                <polyline points="10 9 9 9 8 9"/>
              </svg>
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, letterSpacing: '-0.3px' }}>DocAsk</div>
              <div style={{ fontSize: 11, color: '#6b6b66', fontFamily: "'DM Mono', monospace" }}>PDF · RAG · FastAPI</div>
            </div>
          </div>

          {/* Status */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Label>Status</Label>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 6,
              padding: '5px 10px', borderRadius: 99,
              background: sc.bg, border: `0.5px solid ${sc.dot}`,
            }}>
              <div style={{
                width: 7, height: 7, borderRadius: '50%', background: sc.dot,
                animation: status === 'uploading' ? 'pulse 1.2s infinite' : 'none',
              }} />
              <span style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", fontWeight: 500, color: sc.color }}>
                {statusMsg}
              </span>
            </div>
          </div>

          {/* Upload zone */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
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
              style={{
                border: `1.5px dashed ${file || isDragging ? '#1D9E75' : 'rgba(0,0,0,0.18)'}`,
                borderRadius: '8px',
                padding: '1.25rem 1rem',
                textAlign: 'center',
                cursor: 'pointer',
                background: file || isDragging ? '#E1F5EE' : '#ffffff',
                transition: 'all 0.2s',
              }}
            >
              <div style={{ fontSize: 26, marginBottom: 6, color: file ? '#1D9E75' : '#9e9e98' }}>
                {file ? '✓' : '↑'}
              </div>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#1a1a18', marginBottom: 2 }}>
                {file?.name ?? 'Drop PDF here'}
              </div>
              <div style={{ fontSize: 11, color: '#9e9e98', fontFamily: "'DM Mono', monospace" }}>
                {file ? `${(file.size / 1024).toFixed(0)} KB` : 'or click to browse'}
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              style={{ display: 'none' }}
              onChange={e => handleFileSelect(e.target.files?.[0])}
            />

            <button
              onClick={uploadDoc}
              disabled={!file || status === 'uploading' || status === 'ready'}
              style={{
                width: '100%', padding: '9px', borderRadius: '8px',
                border: 'none', background: '#1D9E75', color: '#fff',
                fontFamily: "'Syne', sans-serif", fontSize: 13, fontWeight: 600,
                cursor: (!file || status === 'uploading' || status === 'ready') ? 'not-allowed' : 'pointer',
                opacity: (!file || status === 'uploading' || status === 'ready') ? 0.5 : 1,
                transition: 'opacity 0.2s',
              }}
            >
              {status === 'uploading' ? 'Uploading…' : status === 'ready' ? '✓ Uploaded' : 'Upload to backend'}
            </button>
          </div>

          {/* Clear */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <Label>Actions</Label>
            <button
              onClick={clearDocs}
              style={{
                width: '100%', padding: '8px', borderRadius: '8px',
                border: '0.5px solid rgba(0,0,0,0.18)', background: '#ffffff',
                color: '#6b6b66', fontFamily: "'Syne', sans-serif", fontSize: 13,
                cursor: 'pointer',
              }}
            >
              🗑 Clear documents
            </button>
          </div>

          {/* API info */}
          <div style={{
            marginTop: 'auto', fontSize: 11, fontFamily: "'DM Mono', monospace",
            color: '#9e9e98', background: '#ffffff', borderRadius: '8px',
            border: '0.5px solid rgba(0,0,0,0.1)', padding: '8px 10px', lineHeight: 1.7,
          }}>
            localhost:8000<br />
            POST /document<br />
            POST /question<br />
            DELETE /document
          </div>
        </aside>

        {/* ── CHAT ── */}
        <main style={{ display: 'flex', flexDirection: 'column', background: '#ffffff' }}>

          {/* Header */}
          <div style={{
            padding: '1rem 1.25rem',
            borderBottom: '0.5px solid rgba(0,0,0,0.1)',
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: docReady ? '#1D9E75' : '#9e9e98' }} />
            <div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>Ask your document</div>
              <div style={{ fontSize: 12, color: '#6b6b66', fontFamily: "'DM Mono', monospace" }}>
                {docReady ? file?.name : 'Upload a PDF to begin'}
              </div>
            </div>
          </div>

          {/* Messages */}
          <div style={{
            flex: 1, overflowY: 'auto', padding: '1.25rem',
            display: 'flex', flexDirection: 'column', gap: '1rem', minHeight: 0,
          }}>
            {messages.length === 0 ? (
              <div style={{
                flex: 1, display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center',
                color: '#9e9e98', textAlign: 'center', gap: 8,
              }}>
                <div style={{ fontSize: 40, marginBottom: 4 }}>📄</div>
                <div style={{ fontWeight: 600, fontSize: 14, color: '#6b6b66' }}>No document loaded</div>
                <div style={{ fontSize: 13 }}>Upload a PDF from the sidebar,<br />then ask anything about it.</div>
              </div>
            ) : (
              messages.map(msg => (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex', gap: 10,
                    flexDirection: msg.role === 'user' ? 'row-reverse' : 'row',
                    alignItems: 'flex-start',
                  }}
                >
                  <div style={{
                    width: 30, height: 30, borderRadius: '50%', flexShrink: 0,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 11, fontWeight: 700,
                    background: msg.role === 'user' ? '#1D9E75' : '#f0efeb',
                    color: msg.role === 'user' ? '#fff' : '#1a1a18',
                    border: msg.role === 'ai' ? '0.5px solid rgba(0,0,0,0.18)' : 'none',
                  }}>
                    {msg.role === 'user' ? 'You' : 'AI'}
                  </div>

                  <div style={{
                    maxWidth: '72%', padding: '9px 13px', fontSize: 13, lineHeight: 1.65,
                    borderRadius: msg.role === 'user' ? '12px 12px 4px 12px' : '12px 12px 12px 4px',
                    background: msg.role === 'user' ? '#1D9E75' : '#f0efeb',
                    color: msg.role === 'user' ? '#fff' : '#1a1a18',
                    border: msg.role === 'ai' ? '0.5px solid rgba(0,0,0,0.1)' : 'none',
                  }}>
                    {msg.text === '__typing__' ? (
                      <div style={{ display: 'flex', gap: 4, alignItems: 'center', padding: '2px 0' }}>
                        {[0, 1, 2].map(i => (
                          <div key={i} style={{
                            width: 6, height: 6, borderRadius: '50%', background: '#6b6b66',
                            animation: `bounce 1.2s ${i * 0.2}s infinite`,
                          }} />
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
          <div style={{
            padding: '1rem 1.25rem',
            borderTop: '0.5px solid rgba(0,0,0,0.1)',
            display: 'flex', gap: 8, alignItems: 'flex-end',
          }}>
            <textarea
              ref={textareaRef}
              value={question}
              onChange={e => setQuestion(e.target.value)}
              onKeyDown={handleKey}
              disabled={!docReady || isAsking}
              placeholder="Ask a question about your document… (Enter to send)"
              rows={1}
              style={{
                flex: 1, padding: '9px 12px', borderRadius: '8px',
                border: '0.5px solid rgba(0,0,0,0.18)', background: '#f0efeb',
                color: '#1a1a18', fontFamily: "'Syne', sans-serif", fontSize: 13,
                resize: 'none', outline: 'none', lineHeight: 1.5,
                opacity: !docReady ? 0.5 : 1,
              }}
            />
            <button
              onClick={sendQuestion}
              disabled={!docReady || isAsking || !question.trim()}
              style={{
                width: 40, height: 40, flexShrink: 0,
                borderRadius: '8px', border: 'none',
                background: '#1D9E75', color: '#fff',
                fontSize: 18,
                cursor: (!docReady || isAsking || !question.trim()) ? 'not-allowed' : 'pointer',
                opacity: (!docReady || isAsking || !question.trim()) ? 0.4 : 1,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'opacity 0.15s',
              }}
            >
              ➤
            </button>
          </div>
        </main>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;500;700&family=DM+Mono:wght@400;500&display=swap');
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.3} }
        @keyframes bounce { 0%,80%,100%{transform:translateY(0)} 40%{transform:translateY(-6px)} }
      `}</style>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      fontSize: 10, fontWeight: 500, letterSpacing: '0.08em',
      color: '#9e9e98', textTransform: 'uppercase',
    }}>
      {children}
    </div>
  );
}