import { useState } from 'react';
import { ArrowLeft, RefreshCw, Sparkles, X } from 'lucide-react';
import { LOVE_WHEEL_SLICES, MINI_GAME_META } from '../world/miniGamesData';
import { HIDDEN_HEART_SPOTS } from '../world/locations';
import type { MiniGameState, MiniGameType, PlayerState } from '../types';

interface Props {
  miniGame: MiniGameState | null;
  mySeat: 0 | 1;
  players: Array<PlayerState | null>;
  onStart: (type: MiniGameType, subType?: 'truth' | 'dare') => void;
  onNext: (subType?: 'truth' | 'dare') => void;
  onAnswer: (value: string) => void;
  onReveal: () => void;
  onSpin: () => void;
  onAwardPoint: (seat: 0 | 1) => void;
  onCloseGame: () => void;
  onClosePanel: () => void;
}

export function MiniGamesPanel({
  miniGame,
  mySeat,
  players,
  onStart,
  onNext,
  onAnswer,
  onReveal,
  onSpin,
  onAwardPoint,
  onCloseGame,
  onClosePanel,
}: Props) {
  const [textAnswer, setTextAnswer] = useState('');
  const p0 = players[0]?.profile.name || 'Player 1';
  const p1 = players[1]?.profile.name || 'Player 2';

  const submitText = () => {
    const val = textAnswer.trim();
    if (!val) return;
    onAnswer(val);
    setTextAnswer('');
  };

  return (
    <div className="modal-backdrop" onClick={onClosePanel}>
      <div
        className="glass-strong animate-in scroll-thin"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(620px, 95vw)',
          maxHeight: '86vh',
          borderRadius: 28,
          padding: 22,
          overflowY: 'auto',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {miniGame && (
              <button className="icon-chip" onClick={onCloseGame}>
                <ArrowLeft size={14} />
              </button>
            )}
            <div>
              <h2 style={{ margin: 0, fontSize: 22 }} className="font-serif">
                {miniGame
                  ? MINI_GAME_META.find((m) => m.type === miniGame.type)?.title
                  : 'Romantic Mini-Games 💕'}
              </h2>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Synchronized live between both players
              </div>
            </div>
          </div>
          <button className="icon-chip" onClick={onClosePanel}>
            <X size={16} />
          </button>
        </div>

        {/* Picker grid */}
        {!miniGame && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
              gap: 10,
            }}
          >
            {MINI_GAME_META.map((g) => (
              <button
                key={g.type}
                onClick={() => onStart(g.type, 'truth')}
                className="glass"
                style={{
                  borderRadius: 18,
                  padding: 14,
                  textAlign: 'left',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  borderColor: `${g.color}55`,
                }}
              >
                <span style={{ fontSize: 26 }}>{g.emoji}</span>
                <span style={{ fontWeight: 700, fontSize: 14 }}>{g.title}</span>
                <span style={{ fontSize: 11.5, color: 'var(--text-muted)', lineHeight: 1.3 }}>
                  {g.description}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Active synchronized game session */}
        {miniGame && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Score strip */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span className="icon-chip">
                {p0}: <strong style={{ color: '#ffd166' }}>{miniGame.scores[0]}</strong>
              </span>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                Turn: <strong>{miniGame.turnSeat === 0 ? p0 : p1}</strong>
              </span>
              <span className="icon-chip">
                {p1}: <strong style={{ color: '#ff6fa5' }}>{miniGame.scores[1]}</strong>
              </span>
            </div>

            {/* Love Wheel special view */}
            {miniGame.type === 'love_wheel' ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
                <div style={{ position: 'relative', width: 250, height: 250 }}>
                  {/* Pointer arrow */}
                  <div
                    style={{
                      position: 'absolute',
                      top: -10,
                      left: '50%',
                      transform: 'translateX(-50%)',
                      fontSize: 24,
                      zIndex: 5,
                      color: '#ffd166',
                      filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.8))',
                    }}
                  >
                    ▼
                  </div>
                  <div
                    style={{
                      width: 250,
                      height: 250,
                      borderRadius: '50%',
                      border: '5px solid #ffd166',
                      boxShadow: '0 0 32px rgba(255,111,165,0.45)',
                      background: `conic-gradient(${LOVE_WHEEL_SLICES.map((_, i) => {
                        const colors = ['#ff4d6d', '#a855f7', '#38bdf8', '#f59e0b', '#ec4899', '#6366f1', '#14b8a6', '#fb7185'];
                        const start = (i * 100) / LOVE_WHEEL_SLICES.length;
                        const end = ((i + 1) * 100) / LOVE_WHEEL_SLICES.length;
                        return `${colors[i % colors.length]} ${start}% ${end}%`;
                      }).join(', ')})`,
                      transform: `rotate(${miniGame.wheelAngle || 0}deg)`,
                      transition: 'transform 3.6s cubic-bezier(0.16, 1, 0.3, 1)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: '50%',
                        background: '#140c2e',
                        border: '3px solid #ffd166',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 20,
                      }}
                    >
                      ❤️
                    </div>
                  </div>
                </div>

                {miniGame.wheelResult && (
                  <div
                    className="glass"
                    style={{ padding: '12px 20px', borderRadius: 16, fontSize: 18, fontWeight: 700, color: '#ffd166' }}
                  >
                    {miniGame.wheelResult}
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', fontSize: 11, color: 'var(--text-muted)' }}>
                  {LOVE_WHEEL_SLICES.map((s) => (
                    <span key={s} className="icon-chip" style={{ fontSize: 11 }}>
                      {s}
                    </span>
                  ))}
                </div>

                <button className="btn-gold" onClick={onSpin}>
                  <Sparkles size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  Spin the Love Wheel!
                </button>
              </div>
            ) : miniGame.type === 'heart_hunt' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="glass" style={{ padding: 14, borderRadius: 16, textAlign: 'center' }}>
                  <div style={{ fontSize: 28, fontWeight: 800, color: '#ff6fa5' }}>
                    {(miniGame.foundHearts || []).length} / 10 Hearts Found 💎
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4 }}>
                    Close this menu and walk around the island together to collect every glowing crystal heart!
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 6 }}>
                  {HIDDEN_HEART_SPOTS.map((spot, i) => {
                    const found = (miniGame.foundHearts || []).includes(i);
                    return (
                      <div
                        key={i}
                        className="icon-chip"
                        style={{
                          justifyContent: 'flex-start',
                          opacity: found ? 0.55 : 1,
                          textDecoration: found ? 'line-through' : 'none',
                          fontSize: 12,
                        }}
                      >
                        {found ? '💖' : '💎'} {spot.label}
                      </div>
                    );
                  })}
                </div>
                <button className="btn-primary" onClick={onClosePanel}>
                  Go Hunt Hearts! 🏃‍♂️
                </button>
              </div>
            ) : (
              <>
                {/* Prompt card */}
                <div
                  className="glass"
                  style={{
                    padding: 20,
                    borderRadius: 20,
                    textAlign: 'center',
                    borderColor: 'rgba(255,209,102,0.35)',
                  }}
                >
                  {miniGame.subType && (
                    <span
                      style={{
                        display: 'inline-block',
                        padding: '3px 12px',
                        borderRadius: 999,
                        background: miniGame.subType === 'dare' ? '#ff4d6d' : '#7c3aed',
                        fontSize: 11,
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        marginBottom: 8,
                      }}
                    >
                      {miniGame.subType}
                    </span>
                  )}
                  <div style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.4 }}>{miniGame.promptText}</div>
                </div>

                {/* Multiple choice options */}
                {miniGame.options ? (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 8 }}>
                    {miniGame.options.map((opt) => {
                      const picked = miniGame.answers[mySeat] === opt;
                      return (
                        <button
                          key={opt}
                          className={`icon-chip ${picked ? 'active' : ''}`}
                          style={{ padding: '12px 14px', borderRadius: 14, fontSize: 13.5 }}
                          onClick={() => onAnswer(opt)}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="field-input"
                      placeholder="Write your answer..."
                      value={textAnswer}
                      onChange={(e) => setTextAnswer(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && submitText()}
                    />
                    <button className="btn-primary" onClick={submitText}>
                      Lock In
                    </button>
                  </div>
                )}

                {/* Partner answer reveal */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  {[0, 1].map((seatIdx) => {
                    const ans = miniGame.answers[seatIdx as 0 | 1];
                    const show = miniGame.revealed || seatIdx === mySeat;
                    return (
                      <div key={seatIdx} className="glass" style={{ padding: 12, borderRadius: 14, textAlign: 'center' }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {seatIdx === 0 ? p0 : p1}
                        </div>
                        <div style={{ fontSize: 14, fontWeight: 600, marginTop: 4 }}>
                          {ans ? (show ? ans : 'Locked in ✓') : 'Thinking...'}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Action controls */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                  {!miniGame.revealed && (
                    <button className="btn-ghost" onClick={onReveal}>
                      Reveal Both 👀
                    </button>
                  )}
                  {miniGame.type === 'truth_or_dare' ? (
                    <>
                      <button className="btn-primary" onClick={() => onNext('truth')}>
                        Next Truth
                      </button>
                      <button className="btn-gold" onClick={() => onNext('dare')}>
                        Next Dare 🔥
                      </button>
                    </>
                  ) : (
                    <button className="btn-primary" onClick={() => onNext()}>
                      <RefreshCw size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                      Next Prompt
                    </button>
                  )}
                  {(miniGame.type === 'know_me' || miniGame.type === 'guess_favourite') && (
                    <>
                      <button className="icon-chip" onClick={() => onAwardPoint(0)}>
                        +1 {p0}
                      </button>
                      <button className="icon-chip" onClick={() => onAwardPoint(1)}>
                        +1 {p1}
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
