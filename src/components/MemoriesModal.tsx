import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Heart,
  Pause,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  MEMORY_CATEGORIES,
  type MemoryCategory,
  type MemoryPhoto,
  type MemoryReactionType,
} from '../types';
import {
  deleteMemoryPhoto,
  reactMemoryPhoto,
  resolveMediaUrl,
  updateMemoryPhoto,
  uploadMemoryPhoto,
} from '../network/socketClient';

interface Props {
  roomId: string;
  roomToken: string;
  mySeat: 0 | 1;
  memories: MemoryPhoto[];
  initialPhotoId?: string | null;
  onClose: () => void;
}

const REACTIONS: Array<{ key: MemoryReactionType; emoji: string; label: string }> = [
  { key: 'heart', emoji: '❤️', label: 'Heart' },
  { key: 'love', emoji: '🥰', label: 'Love' },
  { key: 'cute', emoji: '😍', label: 'Adore' },
];

export function MemoriesModal({ roomId, roomToken, mySeat, memories, initialPhotoId, onClose }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(initialPhotoId || null);
  const [viewMode, setViewMode] = useState<'grid' | 'timeline'>('grid');
  const [filterCat, setFilterCat] = useState<'all' | MemoryCategory>('all');
  const [slideshow, setSlideshow] = useState(false);
  const [zoom, setZoom] = useState(1);

  const [showUpload, setShowUpload] = useState(false);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<MemoryCategory>('dates');
  const [uploading, setUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editCaption, setEditCaption] = useState('');
  const [editCategory, setEditCategory] = useState<MemoryCategory>('dates');
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const base = filterCat === 'all' ? memories : memories.filter((m) => (m.category || 'dates') === filterCat);
    return [...base].sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.uploadedAt - a.uploadedAt);
  }, [memories, filterCat]);

  const selectedIdx = filtered.findIndex((m) => m.id === selectedId);
  const selected = selectedIdx >= 0 ? filtered[selectedIdx] : memories.find((m) => m.id === selectedId) || null;

  // "On This Day" highlight: same month-day OR highlight oldest treasured memory
  const onThisDay = useMemo(() => {
    const todayMd = new Date().toISOString().slice(5, 10);
    return memories.find((m) => m.date?.slice(5, 10) === todayMd) || null;
  }, [memories]);

  // Automatic smooth slideshow advance
  useEffect(() => {
    if (!slideshow || filtered.length === 0) return;
    if (!selectedId) setSelectedId(filtered[0].id);
    const id = window.setInterval(() => {
      setZoom(1);
      setSelectedId((prev) => {
        const idx = filtered.findIndex((m) => m.id === prev);
        return filtered[(idx + 1) % filtered.length].id;
      });
    }, 4200);
    return () => window.clearInterval(id);
  }, [slideshow, filtered, selectedId]);

  const goPrev = () => {
    if (filtered.length === 0) return;
    setZoom(1);
    const idx = selectedIdx >= 0 ? selectedIdx : 0;
    setSelectedId(filtered[(idx - 1 + filtered.length) % filtered.length].id);
  };

  const goNext = () => {
    if (filtered.length === 0) return;
    setZoom(1);
    const idx = selectedIdx >= 0 ? selectedIdx : 0;
    setSelectedId(filtered[(idx + 1) % filtered.length].id);
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setStatusMsg(`Uploading ${files.length} original-quality photo(s)...`);
    let count = 0;
    for (const file of Array.from(files)) {
      const res = await uploadMemoryPhoto(roomId, roomToken, file, {
        title: title.trim() || file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 38) || 'Sweet Memory',
        caption: caption.trim(),
        date,
        category,
      });
      if (res.memory) count++;
    }
    setUploading(false);
    setTitle('');
    setCaption('');
    setShowUpload(false);
    setStatusMsg(count > 0 ? `Added ${count} photo(s) to Our Little Memories! 📸` : 'Upload failed — try JPG/PNG/WebP.');
    window.setTimeout(() => setStatusMsg(''), 3500);
  };

  const handleStartEdit = (mem: MemoryPhoto) => {
    setEditTitle(mem.title);
    setEditCaption(mem.caption);
    setEditCategory(mem.category || 'dates');
    setEditing(true);
  };

  const handleSaveEdit = async () => {
    if (!selected) return;
    await updateMemoryPhoto(roomId, roomToken, selected.id, {
      title: editTitle.trim() || selected.title,
      caption: editCaption.trim(),
      category: editCategory,
    });
    setEditing(false);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="glass-strong animate-in scroll-thin"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(880px, 96vw)',
          maxHeight: '90vh',
          borderRadius: 28,
          padding: 22,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 13,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 23 }} className="font-serif">
              Our Little Memories ❤️
            </h2>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Private encrypted cloud gallery displayed on 3D frames & hanging tree in the garden
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {memories.length > 0 && (
              <button
                className={`icon-chip ${slideshow ? 'active' : ''}`}
                onClick={() => {
                  const next = !slideshow;
                  setSlideshow(next);
                  if (next && !selectedId && filtered[0]) setSelectedId(filtered[0].id);
                }}
              >
                {slideshow ? <Pause size={13} /> : <Play size={13} />}
                {slideshow ? 'Stop Show' : 'Slideshow'}
              </button>
            )}
            <button
              className="btn-primary"
              style={{ padding: '8px 14px', fontSize: 12.5 }}
              onClick={() => setShowUpload((v) => !v)}
            >
              <Plus size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              Add Photos
            </button>
            <button className="icon-chip" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>

        {statusMsg && <div style={{ fontSize: 12.5, color: '#ffd166', textAlign: 'center' }}>{statusMsg}</div>}

        {/* Upload Drawer */}
        {showUpload && (
          <div className="glass" style={{ padding: 16, borderRadius: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
              <input className="field-input" placeholder="Photo title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} />
              <input className="field-input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              <select
                className="field-input"
                value={category}
                onChange={(e) => setCategory(e.target.value as MemoryCategory)}
                style={{ cursor: 'pointer' }}
              >
                {MEMORY_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id} style={{ background: '#140c2e' }}>
                    {c.emoji} {c.label}
                  </option>
                ))}
              </select>
            </div>
            <input
              className="field-input"
              placeholder='Caption (e.g. "One of our favourite memories ❤️")'
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              maxLength={280}
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/*"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => { void handleFiles(e.target.files); e.target.value = ''; }}
            />
            <button className="btn-gold" disabled={uploading} onClick={() => fileRef.current?.click()}>
              <Upload size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              {uploading ? 'Optimizing & Uploading...' : 'Upload JPG / PNG / WebP Photos'}
            </button>
          </div>
        )}

        {/* Full-screen Enlarged Photo Viewer */}
        {selected ? (
          <div className="glass" style={{ borderRadius: 22, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <button className="icon-chip" onClick={() => { setSelectedId(null); setEditing(false); setSlideshow(false); setZoom(1); }}>
                ← Back
              </button>
              <div style={{ display: 'flex', gap: 5 }}>
                <button className="icon-chip" onClick={() => setZoom((z) => Math.max(1, Number((z - 0.35).toFixed(2))))} title="Zoom Out"><ZoomOut size={13} /></button>
                <button className="icon-chip" onClick={() => setZoom((z) => Math.min(2.6, Number((z + 0.35).toFixed(2))))} title="Zoom In"><ZoomIn size={13} /></button>
                <button className="icon-chip" onClick={() => handleStartEdit(selected)}><Edit3 size={13} /> Edit</button>
                <button className="icon-chip" style={{ color: '#fda4af' }} onClick={() => void deleteMemoryPhoto(roomId, roomToken, selected.id).then(() => setSelectedId(null))}>
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            </div>

            <div style={{ position: 'relative', borderRadius: 18, overflow: 'hidden', background: '#0c0820', minHeight: 260, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <img
                src={resolveMediaUrl(selected.url, roomToken)}
                alt={selected.title}
                decoding="async"
                style={{
                  maxWidth: '100%',
                  maxHeight: '52vh',
                  objectFit: 'contain',
                  transform: `scale(${zoom})`,
                  transition: 'transform 0.3s ease',
                }}
              />
              {filtered.length > 1 && (
                <>
                  <button
                    className="glass"
                    onClick={goPrev}
                    style={{ position: 'absolute', left: 10, width: 38, height: 38, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    className="glass"
                    onClick={goNext}
                    style={{ position: 'absolute', right: 10, width: 38, height: 38, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <ChevronRight size={20} />
                  </button>
                </>
              )}
            </div>

            {editing ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: 8 }}>
                  <input className="field-input" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} maxLength={60} />
                  <select className="field-input" value={editCategory} onChange={(e) => setEditCategory(e.target.value as MemoryCategory)}>
                    {MEMORY_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id} style={{ background: '#140c2e' }}>{c.emoji} {c.label}</option>
                    ))}
                  </select>
                </div>
                <input className="field-input" value={editCaption} onChange={(e) => setEditCaption(e.target.value)} maxLength={280} placeholder="Write a sweet caption..." />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn-primary" onClick={() => void handleSaveEdit()}><Check size={14} style={{ verticalAlign: 'middle', marginRight: 5 }} /> Save</button>
                  <button className="btn-ghost" onClick={() => setEditing(false)}>Cancel</button>
                </div>
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <h3 style={{ margin: 0, fontSize: 20 }} className="font-serif">
                    {selected.title}
                  </h3>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    <Calendar size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    {selected.date} • {MEMORY_CATEGORIES.find((c) => c.id === (selected.category || 'dates'))?.emoji}{' '}
                    {MEMORY_CATEGORIES.find((c) => c.id === (selected.category || 'dates'))?.label}
                  </span>
                </div>
                {selected.caption && (
                  <p style={{ margin: '6px 0 0', fontSize: 14.5, color: '#ffe4f2', fontStyle: 'italic' }}>
                    “{selected.caption}”
                  </p>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {REACTIONS.map((r) => {
                const list = selected.reactions?.[r.key] || [];
                const active = list.includes(mySeat);
                return (
                  <button key={r.key} className={`icon-chip ${active ? 'active' : ''}`} style={{ padding: '7px 14px', fontSize: 13 }} onClick={() => void reactMemoryPhoto(roomId, roomToken, selected.id, r.key)}>
                    {r.emoji} {r.label} <strong>{list.length}</strong>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            {/* "On This Day" Highlight */}
            {onThisDay && (
              <button
                className="glass"
                onClick={() => setSelectedId(onThisDay.id)}
                style={{
                  borderRadius: 18,
                  padding: 12,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  textAlign: 'left',
                  borderColor: 'rgba(255,209,102,0.55)',
                }}
              >
                <img src={resolveMediaUrl(onThisDay.url, roomToken)} alt={onThisDay.title} style={{ width: 56, height: 56, borderRadius: 12, objectFit: 'cover' }} />
                <div>
                  <div style={{ fontSize: 11, color: '#ffd166', fontWeight: 700 }}>
                    <Sparkles size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    ON THIS DAY • {onThisDay.date}
                  </div>
                  <div style={{ fontSize: 14.5, fontWeight: 700 }}>{onThisDay.title}</div>
                  {onThisDay.caption && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{onThisDay.caption}</div>}
                </div>
              </button>
            )}

            {/* Category Filters & View Mode Switch */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                <button className={`icon-chip ${filterCat === 'all' ? 'active' : ''}`} style={{ fontSize: 11.5 }} onClick={() => setFilterCat('all')}>All</button>
                {MEMORY_CATEGORIES.map((c) => (
                  <button key={c.id} className={`icon-chip ${filterCat === c.id ? 'active' : ''}`} style={{ fontSize: 11.5 }} onClick={() => setFilterCat(c.id)}>
                    {c.emoji} {c.label}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 5 }}>
                <button className={`icon-chip ${viewMode === 'grid' ? 'active' : ''}`} style={{ fontSize: 11.5 }} onClick={() => setViewMode('grid')}>Grid</button>
                <button className={`icon-chip ${viewMode === 'timeline' ? 'active' : ''}`} style={{ fontSize: 11.5 }} onClick={() => setViewMode('timeline')}>
                  <Clock size={12} /> Timeline
                </button>
              </div>
            </div>

            {filtered.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '44px 20px', color: 'var(--text-muted)' }}>
                <Heart size={36} color="#ff6fa5" style={{ marginBottom: 10 }} />
                <div style={{ fontSize: 16, fontWeight: 600, color: '#fff' }}>No memories in this category yet</div>
                <div style={{ fontSize: 13, marginTop: 4 }}>Upload photos or take a Couple Photo Moment to fill your garden!</div>
              </div>
            ) : viewMode === 'timeline' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, borderLeft: '2px solid rgba(255,111,165,0.45)', paddingLeft: 16, marginLeft: 8 }}>
                {filtered.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setSelectedId(m.id)}
                    className="glass"
                    style={{ borderRadius: 16, padding: 10, display: 'flex', gap: 12, textAlign: 'left', alignItems: 'center' }}
                  >
                    <img src={resolveMediaUrl(m.url, roomToken)} alt={m.title} style={{ width: 66, height: 66, borderRadius: 12, objectFit: 'cover' }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 11.5, color: '#ffd166', fontWeight: 600 }}>{m.date}</div>
                      <div style={{ fontSize: 14.5, fontWeight: 700 }}>{m.title}</div>
                      {m.caption && <div style={{ fontSize: 12, color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.caption}</div>}
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(168px, 1fr))', gap: 12 }}>
                {filtered.map((m) => {
                  const totalReacts =
                    (m.reactions?.heart?.length || 0) +
                    (m.reactions?.love?.length || 0) +
                    (m.reactions?.cute?.length || 0);
                  return (
                    <button key={m.id} onClick={() => setSelectedId(m.id)} className="glass" style={{ borderRadius: 16, padding: 0, overflow: 'hidden', textAlign: 'left' }}>
                      <div style={{ width: '100%', aspectRatio: '1 / 1', background: '#120b28', overflow: 'hidden' }}>
                        <img src={resolveMediaUrl(m.url, roomToken)} alt={m.title} loading="lazy" decoding="async" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      </div>
                      <div style={{ padding: '9px 10px' }}>
                        <div style={{ fontSize: 13, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.title}</div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                          <span>{m.date}</span>
                          <span>❤️ {totalReacts}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
