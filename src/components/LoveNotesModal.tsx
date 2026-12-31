import { useEffect, useState } from 'react';
import { Send, X } from 'lucide-react';
import type { LoveNote } from '../types';

const PRESETS = [
  'I miss you ❤️',
  'Wish you were here.',
  'Come dance with me.',
  'I love you.',
  'Remember this moment?',
];

const NOTE_REACTIONS = ['❤️', '🥰', '🥹', '💋', '✨'];

interface Props {
  notes: LoveNote[];
  mySeat: 0 | 1;
  onAdd: (text: string) => void;
  onMarkRead: () => void;
  onReact: (noteId: string, emoji: string) => void;
  onClose: () => void;
}

export function LoveNotesModal({ notes, mySeat, onAdd, onMarkRead, onReact, onClose }: Props) {
  const [draft, setDraft] = useState('');

  useEffect(() => {
    onMarkRead();
  }, [onMarkRead]);

  const submit = (text?: string) => {
    const val = (text ?? draft).trim();
    if (!val) return;
    onAdd(val);
    if (!text) setDraft('');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-strong animate-in scroll-thin"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(540px, 94vw)',
          maxHeight: '85vh',
          borderRadius: 28,
          padding: 22,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          overflowY: 'auto',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 22 }} className="font-serif">
              Love Notes Board 💌
            </h2>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Leave a sweet message your partner will find anytime they open our island
            </div>
          </div>
          <button className="icon-chip" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* Preset quick notes */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {PRESETS.map((p) => (
            <button key={p} className="icon-chip" style={{ fontSize: 12 }} onClick={() => submit(p)}>
              {p}
            </button>
          ))}
        </div>

        {/* Custom note composer */}
        <div style={{ display: 'flex', gap: 8 }}>
          <input
            className="field-input"
            placeholder="Write a note for your partner..."
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={280}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
          />
          <button className="btn-primary" style={{ paddingInline: 16 }} onClick={() => submit()}>
            <Send size={15} />
          </button>
        </div>

        {/* Notes wall */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {notes.length === 0 ? (
            <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '30px 10px', fontSize: 13.5 }}>
              No love notes pinned yet — leave the very first note! 💕
            </div>
          ) : (
            notes.map((n) => {
              const mine = n.authorSeat === mySeat;
              return (
                <div
                  key={n.id}
                  className="glass"
                  style={{
                    borderRadius: 18,
                    padding: 14,
                    borderColor: mine ? 'rgba(168,85,247,0.45)' : 'rgba(255,111,165,0.5)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--text-muted)' }}>
                    <strong style={{ color: mine ? '#c084fc' : '#ff7aa8' }}>{n.authorName}</strong>
                    <span>{new Date(n.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div style={{ fontSize: 15, margin: '6px 0 8px', lineHeight: 1.4 }}>{n.text}</div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {NOTE_REACTIONS.map((em) => {
                      const seats = n.reactions?.[em] || [];
                      const active = seats.includes(mySeat);
                      return (
                        <button
                          key={em}
                          className={`icon-chip ${active ? 'active' : ''}`}
                          style={{ padding: '3px 8px', fontSize: 12 }}
                          onClick={() => onReact(n.id, em)}
                        >
                          {em} {seats.length > 0 ? seats.length : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
