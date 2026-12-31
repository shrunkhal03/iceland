import { X } from 'lucide-react';
import {
  COMPANION_MODE_META,
  type CompanionMode,
  type InteractionPreferences,
} from '../types';

interface Props {
  companionMode: CompanionMode;
  preferences: InteractionPreferences;
  partnerName: string;
  partnerOnline: boolean;
  onChangeMode: (mode: CompanionMode) => void;
  onChangePreferences: (prefs: InteractionPreferences) => void;
  onClose: () => void;
}

const PREF_ITEMS: Array<{ key: keyof InteractionPreferences; label: string }> = [
  { key: 'allowHug', label: '🤗 Allow Hugs' },
  { key: 'allowKiss', label: '💋 Allow Kisses' },
  { key: 'allowDance', label: '💃 Allow Dancing' },
  { key: 'allowSleep', label: '🥰 Allow Sleep Together' },
  { key: 'allowHoldHands', label: '🫶 Allow Hold Hands' },
  { key: 'allowCuddle', label: '🫂 Allow Cuddling' },
  { key: 'allowSit', label: '🪑 Allow Sit Together' },
  { key: 'aiAutoGreet', label: '👋 AI Auto-Wave Greeting' },
  { key: 'aiAutoAffection', label: '💕 AI Occasional Auto-Hug' },
];

export function PreferencesPanel({
  companionMode,
  preferences,
  partnerName,
  partnerOnline,
  onChangeMode,
  onChangePreferences,
  onClose,
}: Props) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-strong animate-in scroll-thin"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(520px, 94vw)',
          maxHeight: '85vh',
          borderRadius: 28,
          padding: 22,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 22 }} className="font-serif">
              Companion & Preferences 💫
            </h2>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {partnerOnline
                ? `${partnerName} is currently online (live player control)`
                : `${partnerName} is offline — AI Companion is active`}
            </div>
          </div>
          <button className="icon-chip" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        {/* 5 AI Companion Modes */}
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Offline AI Companion Mode</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 8 }}>
            {(Object.keys(COMPANION_MODE_META) as CompanionMode[]).map((m) => {
              const info = COMPANION_MODE_META[m];
              return (
                <button
                  key={m}
                  className={`glass ${companionMode === m ? 'active' : ''}`}
                  style={{
                    borderRadius: 16,
                    padding: 12,
                    textAlign: 'left',
                    borderColor: companionMode === m ? '#ff6fa5' : 'rgba(255,255,255,0.16)',
                    background: companionMode === m ? 'linear-gradient(135deg, rgba(255,111,165,0.28), rgba(168,85,247,0.28))' : undefined,
                  }}
                  onClick={() => onChangeMode(m)}
                >
                  <div style={{ fontSize: 18 }}>{info.emoji}</div>
                  <div style={{ fontWeight: 700, fontSize: 13, marginTop: 4 }}>{info.label}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{info.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Saved Interaction Preferences */}
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>Saved Interaction Preferences</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', gap: 8 }}>
            {PREF_ITEMS.map((item) => {
              const enabled = preferences[item.key];
              return (
                <button
                  key={item.key}
                  className={`icon-chip ${enabled ? 'active' : ''}`}
                  style={{ justifyContent: 'space-between', padding: '10px 12px', borderRadius: 12 }}
                  onClick={() => onChangePreferences({ ...preferences, [item.key]: !enabled })}
                >
                  <span>{item.label}</span>
                  <strong>{enabled ? 'ON' : 'OFF'}</strong>
                </button>
              );
            })}
          </div>
        </div>

        <button className="btn-primary" onClick={onClose}>
          Save Preferences ❤️
        </button>
      </div>
    </div>
  );
}
