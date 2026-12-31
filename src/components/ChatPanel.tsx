import { useEffect, useRef, useState } from 'react';
import { Heart, Send, X } from 'lucide-react';
import type { ChatMessage } from '../types';

const QUICK_MESSAGES = [
  'I love you ❤️',
  'Happy New Year 2027! 🎆',
  'Come hug me 🤗',
  'Meet at the Photo Booth 📸',
  'You look so cute ✨',
  'Dance with me? 💃',
];

const REACTION_CHOICES = ['❤️', '🥰', '😂', '💋', '✨', '🎆'];

interface Props {
  messages: ChatMessage[];
  mySeat: 0 | 1;
  partnerTypingName: string | null;
  onSend: (text: string, kind?: 'text' | 'heart') => void;
  onReact: (msgId: string, emoji: string) => void;
  onTyping: (isTyping: boolean) => void;
  onClose: () => void;
}

export function ChatPanel({
  messages,
  mySeat,
  partnerTypingName,
  onSend,
  onReact,
  onTyping,
  onClose,
}: Props) {
  const [draft, setDraft] = useState('');
  const [activeReactId, setActiveReactId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, partnerTypingName]);

  const submit = (text?: string, kind: 'text' | 'heart' = 'text') => {
    const val = (text ?? draft).trim();
    if (!val) return;
    onSend(val, kind);
    if (!text) setDraft('');
    onTyping(false);
  };

  const handleTyping = (val: string) => {
    setDraft(val);
    onTyping(val.trim().length > 0);
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => onTyping(false), 1800);
  };

  return (
    <div
      className="glass-strong animate-in"
      style={{
        position: 'fixed',
        right: 14,
        bottom: 84,
        width: 'min(360px, calc(100vw - 28px))',
        height: 'min(460px, 60vh)',
        borderRadius: 24,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        zIndex: 40,
      }}
    >
      <div
        style={{
          padding: '12px 16px',
          borderBottom: '1px solid rgba(255,255,255,0.12)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ fontWeight: 700, fontSize: 15 }}>Love Chat 💌</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {partnerTypingName ? `${partnerTypingName} is typing...` : 'Private & encrypted in your room'}
          </div>
        </div>
        <button className="icon-chip" onClick={onClose} aria-label="Close chat">
          <X size={14} />
        </button>
      </div>

      {/* Messages */}
      <div
        className="scroll-thin"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 9,
        }}
      >
        {messages.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: 13, marginTop: 40 }}>
            Say something sweet to start your 2027 memory ✨
          </div>
        )}
        {messages.map((m) => {
          if (m.kind === 'system' || m.seat === 'system') {
            return (
              <div
                key={m.id}
                style={{
                  textAlign: 'center',
                  fontSize: 11,
                  color: '#ffd166',
                  background: 'rgba(255,209,102,0.1)',
                  padding: '5px 10px',
                  borderRadius: 999,
                  alignSelf: 'center',
                }}
              >
                {m.text}
              </div>
            );
          }

          const mine = m.seat === mySeat;
          const timeStr = new Date(m.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });
          const reactions = Object.entries(m.reactions || {}).filter(([, seats]) => seats.length > 0);

          return (
            <div
              key={m.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: mine ? 'flex-end' : 'flex-start',
                gap: 3,
              }}
            >
              <div style={{ fontSize: 10, color: 'var(--text-muted)', paddingInline: 6 }}>
                {m.name} • {timeStr}
              </div>
              <div
                onClick={() => setActiveReactId(activeReactId === m.id ? null : m.id)}
                style={{
                  maxWidth: '84%',
                  padding: '9px 13px',
                  borderRadius: mine ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                  background:
                    m.kind === 'heart'
                      ? 'linear-gradient(135deg, #ff4d6d, #ff6fa5)'
                      : mine
                      ? 'linear-gradient(135deg, rgba(168,85,247,0.8), rgba(255,111,165,0.72))'
                      : 'rgba(255,255,255,0.12)',
                  fontSize: 13.5,
                  lineHeight: 1.38,
                  cursor: 'pointer',
                  wordBreak: 'break-word',
                }}
              >
                {m.kind === 'heart' ? `❤️ ${m.text}` : m.text}
              </div>

              {/* Existing reactions */}
              {reactions.length > 0 && (
                <div style={{ display: 'flex', gap: 4, marginTop: -2 }}>
                  {reactions.map(([emoji, seats]) => (
                    <button
                      key={emoji}
                      onClick={() => onReact(m.id, emoji)}
                      style={{
                        background: 'rgba(255,255,255,0.14)',
                        borderRadius: 999,
                        padding: '1px 7px',
                        fontSize: 11,
                      }}
                    >
                      {emoji} {seats.length}
                    </button>
                  ))}
                </div>
              )}

              {/* Reaction picker on click */}
              {activeReactId === m.id && (
                <div
                  className="glass"
                  style={{
                    display: 'flex',
                    gap: 4,
                    padding: '4px 8px',
                    borderRadius: 999,
                  }}
                >
                  {REACTION_CHOICES.map((em) => (
                    <button
                      key={em}
                      onClick={() => {
                        onReact(m.id, em);
                        setActiveReactId(null);
                      }}
                      style={{ background: 'transparent', fontSize: 15, padding: 2 }}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Quick romantic pills */}
      <div
        className="scroll-thin"
        style={{
          display: 'flex',
          gap: 6,
          overflowX: 'auto',
          padding: '6px 12px',
          borderTop: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        {QUICK_MESSAGES.map((q) => (
          <button
            key={q}
            onClick={() => submit(q, q.includes('❤️') ? 'heart' : 'text')}
            className="icon-chip"
            style={{ fontSize: 11, padding: '4px 9px' }}
          >
            {q}
          </button>
        ))}
      </div>

      {/* Input row */}
      <div style={{ display: 'flex', gap: 6, padding: '8px 10px 10px' }}>
        <input
          className="field-input"
          style={{ padding: '9px 12px', borderRadius: 999, fontSize: 13 }}
          placeholder="Say something sweet..."
          maxLength={280}
          value={draft}
          onChange={(e) => handleTyping(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
        />
        <button
          className="icon-chip"
          style={{ background: 'rgba(255,77,109,0.28)', borderColor: 'rgba(255,77,109,0.6)', paddingInline: 10 }}
          onClick={() => submit(draft.trim() || 'Sending you all my love!', 'heart')}
          title="Send floating heart message"
        >
          <Heart size={15} fill="#ff4d6d" color="#ff4d6d" />
        </button>
        <button className="btn-primary" style={{ padding: '8px 14px' }} onClick={() => submit()}>
          <Send size={15} />
        </button>
      </div>
    </div>
  );
}
