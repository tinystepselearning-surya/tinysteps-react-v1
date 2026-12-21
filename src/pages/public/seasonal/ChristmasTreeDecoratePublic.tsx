import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Volume2, VolumeX, Maximize, Minimize, Undo2, RotateCcw, X, Download, Check } from 'lucide-react';
import Meta from '../../../components/common/Meta';
import { ROUTE_SEO_REGISTRY } from '../../../lib/seo';
import { CHRISTMAS_ANCHORS, CHRISTMAS_ORNAMENTS, availableChristmasAnchors, moveChristmasOrnament, nearestChristmasAnchor, nextChristmasAnchor, type ChristmasPlacement, type ChristmasOrnament } from '../../../lib/christmasTreeGame';
import './ChristmasTreeDecoratePublic.css';

const CHRISTMAS_SEO = ROUTE_SEO_REGISTRY['/seasonal/christmas-tree'];
const CHRISTMAS_URL = 'https://tinystepslearning.com/seasonal/christmas-tree';
const CHRISTMAS_SCHEMA = {
  '@context': 'https://schema.org', '@type': 'WebApplication', '@id': CHRISTMAS_URL + '#game',
  name: 'Christmas Tree Decorator', description: CHRISTMAS_SEO.description, url: CHRISTMAS_URL,
  applicationCategory: 'GameApplication', isAccessibleForFree: true,
};
const ASSETS = '/seasonal/christmas/';
const TREE = `${ASSETS}tree.png`;
const BACKGROUND = `${ASSETS}gamebg.jpeg`;
const TOTAL = CHRISTMAS_ORNAMENTS.length;
const TREE_WIDTH_FACTOR = 1.15;
const ORNAMENT_WIDTH_FACTOR = .145;
const TOPPER_FACTOR = 1.22;
const placementCount = (placement: ChristmasPlacement) => Object.keys(placement).length;
const newHistory = () => ({ past: [] as ChristmasPlacement[], placement: {} as ChristmasPlacement });

type Drag = { id: number; pointerId: number; x: number; y: number; startX: number; startY: number; moved: boolean; lift: number; target: number | null; overTray: boolean };

function OrnamentImage({ ornament }: { ornament: ChristmasOrnament }) {
  const [fallback, setFallback] = useState(false);
  return <img src={`${ASSETS}${ornament.id}.${fallback ? 'png' : 'PNG'}`} alt="" draggable={false} onError={() => setFallback(true)} />;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image); image.onerror = () => reject(new Error('Image unavailable'));
    image.src = src;
  });
}

async function saveTree(placements: ChristmasPlacement) {
  const [background, tree, ...ornaments] = await Promise.all([
    loadImage(BACKGROUND), loadImage(TREE),
    ...CHRISTMAS_ORNAMENTS.map(o => loadImage(`${ASSETS}${o.id}.PNG`).catch(() => loadImage(`${ASSETS}${o.id}.png`))),
  ]);
  const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = 1500;
  const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('Canvas unavailable');
  const bgScale = Math.max(canvas.width / background.width, canvas.height / background.height);
  const bgW = background.width * bgScale, bgH = background.height * bgScale;
  ctx.drawImage(background, (canvas.width - bgW) / 2, (canvas.height - bgH) / 2, bgW, bgH);
  const treeHeight = 1210, aspect = tree.width / tree.height * TREE_WIDTH_FACTOR;
  const treeWidth = Math.min(1050, treeHeight * aspect);
  const actualHeight = treeWidth / aspect, left = (canvas.width - treeWidth) / 2, top = 1360 - actualHeight;
  ctx.drawImage(tree, left, top, treeWidth, actualHeight);
  // Ground the trunk in the same snow mound as the playable tree.
  const groundY = top + actualHeight * .985;
  const snow = ctx.createRadialGradient(600, groundY - 9, 2, 600, groundY, treeWidth * .24);
  snow.addColorStop(0, '#ffffff'); snow.addColorStop(.8, '#e0f0ee'); snow.addColorStop(1, '#c5dedd');
  ctx.fillStyle = snow; ctx.beginPath(); ctx.ellipse(600, groundY, treeWidth * .24, actualHeight * .024, 0, 0, Math.PI * 2); ctx.fill();
  for (const [index, ornament] of CHRISTMAS_ORNAMENTS.entries()) {
    const anchorIndex = placements[ornament.id]; if (anchorIndex === undefined) continue;
    const point = CHRISTMAS_ANCHORS[anchorIndex], img = ornaments[index];
    const size = treeWidth * ORNAMENT_WIDTH_FACTOR * (ornament.id === 1 ? TOPPER_FACTOR : 1), scale = Math.min(size / img.width, size / img.height);
    const w = img.width * scale, h = img.height * scale;
    ctx.drawImage(img, left + point.x * treeWidth - w / 2, top + point.y * actualHeight - h / 2, w, h);
  }
  ctx.textAlign = 'center'; ctx.font = 'bold 53px Georgia, serif'; ctx.fillStyle = '#fff8df';
  ctx.shadowColor = '#234139'; ctx.shadowBlur = 8; ctx.fillText('Merry Christmas!', 600, 87); ctx.shadowBlur = 0;
  ctx.fillStyle = '#193e34e6'; ctx.beginPath(); ctx.moveTo(371, 1410); ctx.arcTo(860, 1410, 860, 1472, 31); ctx.arcTo(860, 1472, 340, 1472, 31); ctx.arcTo(340, 1472, 340, 1410, 31); ctx.arcTo(340, 1410, 860, 1410, 31); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff8df'; ctx.font = '600 27px system-ui, sans-serif'; ctx.fillText('Tiny Steps Learning  ·  tinystepslearning.com', 600, 1449, 475);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG unavailable')), 'image/png'));
  const url = URL.createObjectURL(blob); const link = document.createElement('a');
  link.href = url; link.download = 'my-christmas-tree.png'; document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export default function ChristmasTreeDecoratePublic() {
  const navigate = useNavigate();
  const [history, setHistory] = useState(newHistory);
  const { placement, past } = history;
  const [started, setStarted] = useState(false);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [ratio, setRatio] = useState(.55);
  const [zone, setZone] = useState({ width: 0, height: 0 });
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [sparkle, setSparkle] = useState<{ anchor: number; id: number } | null>(null);
  const sparkleSequence = useRef(0);
  const [motionAllowed, setMotionAllowed] = useState(true);
  const stageRef = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLElement>(null);
  const zoneRef = useRef<HTMLDivElement>(null);
  const treeRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const toolbarRef = useRef<HTMLElement>(null);
  const workspaceRef = useRef<HTMLElement>(null);
  const resetDialogRef = useRef<HTMLButtonElement>(null);
  const activeDrag = useRef<Drag | null>(null);
  const suppressPointerClick = useRef(false);
  const music = useRef<HTMLAudioElement | null>(null);
  const chimeContext = useRef<AudioContext | null>(null);
  const completedRef = useRef(false);
  const count = placementCount(placement), complete = count === TOTAL;
  // Match the *actual image box* rather than an object-fit container with empty space.
  const aspect = ratio * TREE_WIDTH_FACTOR;
  const width = Math.max(0, Math.min(zone.width - 22, (zone.height - 32) * aspect));
  const height = width / aspect;
  const ornamentSize = Math.max(20, Math.min(74, width * ORNAMENT_WIDTH_FACTOR));

  useEffect(() => {
    const audio = new Audio(`${ASSETS}jinglebells.mp3`); audio.loop = true; audio.volume = .26; audio.preload = 'none'; music.current = audio;
    return () => { audio.pause(); music.current = null; void chimeContext.current?.close().catch(() => {}); };
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setMotionAllowed(!media.matches); update();
    media.addEventListener?.('change', update); return () => media.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    const el = zoneRef.current; if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect(), css = window.getComputedStyle(el);
      setZone({ width: r.width - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight), height: r.height });
    };
    measure(); const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(el); window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, []);

  useEffect(() => {
    const update = () => setFullscreen(Boolean(document.fullscreenElement));
    const visibility = () => { if (document.hidden) music.current?.pause(); else if (started && !muted) void music.current?.play().catch(() => {}); };
    document.addEventListener('fullscreenchange', update); document.addEventListener('visibilitychange', visibility);
    return () => { document.removeEventListener('fullscreenchange', update); document.removeEventListener('visibilitychange', visibility); };
  }, [started, muted]);

  const tone = useCallback((final = false) => {
    if (muted) return;
    try {
      const Ctx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = chimeContext.current ?? (chimeContext.current = new Ctx()); void ctx.resume().catch(() => {});
      const frequencies = final ? [523, 659, 784, 1047] : [784, 1047];
      frequencies.forEach((frequency, index) => {
        const t = ctx.currentTime + index * .10, oscillator = ctx.createOscillator(), gain = ctx.createGain();
        oscillator.type = 'sine'; oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(.0001, t); gain.gain.exponentialRampToValueAtTime(.09, t + .02); gain.gain.exponentialRampToValueAtTime(.0001, t + .28);
        oscillator.connect(gain); gain.connect(ctx.destination); oscillator.start(t); oscillator.stop(t + .3);
      });
    } catch { /* Gameplay never depends on audio. */ }
  }, [muted]);

  useEffect(() => {
    if (toolbarRef.current) toolbarRef.current.inert = !started || confirmReset;
    if (workspaceRef.current) workspaceRef.current.inert = !started || confirmReset;
    if (!started) startRef.current?.focus();
    else if (confirmReset) resetDialogRef.current?.focus();
  }, [started, confirmReset]);

  useEffect(() => {
    if (!complete) { completedRef.current = false; setCelebrate(false); return; }
    if (completedRef.current) return;
    completedRef.current = true; setCelebrate(true); tone(true);
  }, [complete, tone]);

  useEffect(() => {
    if (!celebrate) return;
    const timer = window.setTimeout(() => setCelebrate(false), 3500);
    return () => window.clearTimeout(timer);
  }, [celebrate]);

  function start(silent: boolean) {
    setMuted(silent); setStarted(true);
    if (!silent) void music.current?.play().catch(() => {});
    window.requestAnimationFrame(() => stageRef.current?.querySelector<HTMLButtonElement>('[data-location="tray"]')?.focus());
  }
  function toggleSound() {
    if (!muted) music.current?.pause(); else if (started) void music.current?.play().catch(() => {});
    setMuted(!muted);
  }
  async function toggleFullscreen() {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await stageRef.current?.requestFullscreen?.(); } catch { /* Optional, not required to play. */ }
  }
  async function exit() {
    music.current?.pause(); try { if (document.fullscreenElement === stageRef.current) await document.exitFullscreen(); } catch { /* Optional. */ }
    navigate('/');
  }

  function commit(id: number, anchor: number | null) {
    const next = moveChristmasOrnament(placement, id, anchor); if (next === placement) return;
    setHistory({ past: [...past, placement], placement: next }); setNotice('');
    if (anchor !== null) {
      if (motionAllowed) setSparkle({ anchor, id: ++sparkleSequence.current });
      if (!complete && placementCount(next) !== TOTAL) tone();
    } else setSparkle(null);
  }
  function tap(id: number) {
    if (!started || confirmReset) return;
    if (placement[id] !== undefined) commit(id, null);
    else { const anchor = nextChristmasAnchor(placement, id); if (anchor !== null) commit(id, anchor); }
  }
  function undo() {
    if (!past.length) return;
    setHistory({ past: past.slice(0, -1), placement: past[past.length - 1] }); setNotice(''); setSparkle(null);
  }
  function reset() {
    activeDrag.current = null; setDrag(null); setHistory(newHistory()); setConfirmReset(false); setNotice(''); setCelebrate(false); setSparkle(null);
  }
  function dropTarget(id: number, x: number, y: number, lift: number) {
    const t = treeRef.current?.getBoundingClientRect(), tray = trayRef.current?.getBoundingClientRect();
    const overTray = !!tray && x >= tray.left && x <= tray.right && y >= tray.top && y <= tray.bottom;
    const target = t?.width && t.height && !overTray ? nearestChristmasAnchor(placement, id, (x - t.left) / t.width, (y - lift - t.top) / t.height, t.width / t.height) : null;
    return { target, overTray };
  }
  function down(event: ReactPointerEvent<HTMLButtonElement>, id: number) {
    if (!started || activeDrag.current || !event.isPrimary || event.button !== 0) return;
    // Keep the original ornament in place until a valid drop. Cancel never changes state.
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Tap still works. */ }
    const next: Drag = { id, pointerId: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false, lift: event.pointerType === 'touch' ? Math.max(34, ornamentSize / 2 + 14) : 0, target: null, overTray: false };
    activeDrag.current = next; setDrag(next);
  }
  function move(event: ReactPointerEvent<HTMLButtonElement>) {
    const current = activeDrag.current; if (!current || event.pointerId !== current.pointerId) return;
    const moved = current.moved || Math.hypot(event.clientX - current.startX, event.clientY - current.startY) > 7;
    const next = { ...current, x: event.clientX, y: event.clientY, moved, ...dropTarget(current.id, event.clientX, event.clientY, current.lift) };
    activeDrag.current = next; setDrag(next);
  }
  function finish(event: ReactPointerEvent<HTMLButtonElement>) {
    const current = activeDrag.current; if (!current || event.pointerId !== current.pointerId) return;
    activeDrag.current = null; setDrag(null);
    const moved = current.moved || Math.hypot(event.clientX - current.startX, event.clientY - current.startY) > 7;
    // A pointerup may replace the tray before the browser dispatches its click.
    // Suppress that same gesture's follow-up click, including on Play Again.
    suppressPointerClick.current = true;
    if (!moved) { tap(current.id); return; }
    const { target, overTray } = dropTarget(current.id, event.clientX, event.clientY, current.lift);
    if (overTray) commit(current.id, null); else if (target !== null) commit(current.id, target);
  }
  function cancel(event: ReactPointerEvent<HTMLButtonElement>) {
    if (activeDrag.current?.pointerId === event.pointerId) { activeDrag.current = null; setDrag(null); }
  }
  const ornamentsFor = (ornament: ChristmasOrnament, onTree: boolean) => {
    const label = `${ornament.label}${onTree ? ' — return to tray' : ' — decorate tree'}`;
    return <button type="button" aria-label={label} data-ornament-id={ornament.id} data-location={onTree ? 'tree' : 'tray'}
      className={`ct-ornament ${onTree ? 'ct-on-tree' : 'ct-in-tray'} ${drag?.moved && drag.id === ornament.id ? 'ct-drag-source' : ''}`}
      onPointerDown={event => down(event, ornament.id)} onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={cancel}
      onClick={event => { if (event.detail === 0) { tap(ornament.id); window.requestAnimationFrame(() => { const next = stageRef.current?.querySelector<HTMLButtonElement>('[data-location="tray"]') ?? stageRef.current?.querySelector<HTMLButtonElement>('.ct-finished button'); next?.focus(); }); } }} onContextMenu={event => event.preventDefault()}>
      <OrnamentImage ornament={ornament} />
    </button>;
  };
  async function download() {
    if (saving) return;
    setSaving(true); setNotice('');
    try { await saveTree(placement); setNotice('Your Christmas tree is ready to save.'); }
    catch { setNotice('Could not save the picture. Please try again.'); }
    finally { setSaving(false); }
  }
  const activeOrnament = CHRISTMAS_ORNAMENTS.find(o => o.id === drag?.id);
  const validTargets = drag?.moved ? availableChristmasAnchors(placement, drag.id) : [];

  return <div className={`ct-game ${complete ? 'ct-complete' : ''}`} ref={stageRef}
    onPointerDownCapture={() => { suppressPointerClick.current = false; }}
    onKeyDownCapture={() => { suppressPointerClick.current = false; }}
    onClickCapture={event => {
      if (suppressPointerClick.current) {
        suppressPointerClick.current = false; event.preventDefault(); event.stopPropagation();
      }
    }}>
    <Meta title={CHRISTMAS_SEO.title} description={CHRISTMAS_SEO.description} canonical={CHRISTMAS_URL} robots={CHRISTMAS_SEO.robots} jsonLd={CHRISTMAS_SCHEMA} />
    <img className="ct-background" src={BACKGROUND} alt="" draggable={false} />
    <div className="ct-shade" aria-hidden="true" />
    {motionAllowed && <div className="ct-snow" aria-hidden="true">{Array.from({ length: 30 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${-(i % 12)}s`, animationDuration: `${12 + (i % 8)}s`, width: `${3 + (i % 4)}px`, height: `${3 + (i % 4)}px` }} />)}</div>}
    <header className="ct-toolbar" ref={toolbarRef}>
      <div className="ct-brand"><span aria-hidden="true">🎄</span><span>Christmas Tree Decorator</span></div>
      <div className="ct-progress" aria-label={`${count} of ${TOTAL} decorations placed`}>
        <span aria-live="polite">{count} / {TOTAL}</span><progress value={count} max={TOTAL} />
      </div>
      <div className="ct-controls">
        <button type="button" onClick={undo} disabled={!started || !past.length} aria-label="Undo last decoration" title="Undo"><Undo2 size={19} /></button>
        <button type="button" onClick={() => count ? setConfirmReset(true) : reset()} aria-label="Reset" title="Reset"><RotateCcw size={18} /><span>Reset</span></button>
        <button type="button" onClick={toggleSound} aria-label={muted ? 'Unmute sound' : 'Mute sound'} title={muted ? 'Unmute sound' : 'Mute sound'}>{muted ? <VolumeX size={19} /> : <Volume2 size={19} />}</button>
        <button type="button" className="ct-fullscreen" onClick={() => void toggleFullscreen()} aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'} title="Fullscreen">{fullscreen ? <Minimize size={18} /> : <Maximize size={18} />}</button>
        <button type="button" onClick={() => void exit()} aria-label="Exit" title="Exit"><X size={18} /><span>Exit</span></button>
      </div>
    </header>
    <main className="ct-workspace" ref={workspaceRef}>
      <aside className="ct-tray" ref={trayRef} aria-label="Decoration collection">
        {complete ? <div className="ct-finished" role="status">
          <div className="ct-success-icon"><Check size={24} /></div><h2>Merry Christmas!</h2><p>Your tree looks magical.</p>
          <button type="button" className="ct-primary" onClick={() => void download()} disabled={saving}><Download size={17} />{saving ? 'Preparing…' : 'Save my tree'}</button>
          <button type="button" className="ct-secondary" onClick={reset}><RotateCcw size={16} /> Play Again</button>
          <p className="ct-notice" aria-live="polite">{notice}</p>
        </div> : <><div className="ct-tray-heading"><h2>Decorations</h2><p>Tap or drag onto the tree</p></div>
          <div className="ct-ornament-grid">{CHRISTMAS_ORNAMENTS.map(ornament => <div className={`ct-slot ${placement[ornament.id] !== undefined ? 'ct-used' : ''}`} key={ornament.id}>{placement[ornament.id] === undefined ? ornamentsFor(ornament, false) : <Check aria-hidden="true" size={17} />}</div>)}</div>
          <p className="ct-tray-tip">Tap an ornament on the tree to return it.</p></>}
      </aside>
      <section className="ct-tree-zone" ref={zoneRef} aria-label="Christmas tree decorating area">
        <div className="ct-tree" ref={treeRef} style={{ width, height }}>
          <img src={TREE} alt="Christmas tree" className="ct-tree-image" draggable={false} onLoad={event => { const { naturalWidth, naturalHeight } = event.currentTarget; if (naturalHeight) setRatio(naturalWidth / naturalHeight); }} />
          <div className="ct-snow-base" aria-hidden="true" />
          {CHRISTMAS_ANCHORS.slice(1).map((anchor, i) => <span key={i} aria-hidden="true" className="ct-tree-light" style={{ left: `${anchor.x * 100}%`, top: `${anchor.y * 100}%`, background: ['#ffe6a3', '#ee8577', '#91daca', '#ffe6a3'][i % 4], animationDelay: `${i * .14}s` }} />)}
          {validTargets.map(index => <span key={index} aria-hidden="true" className={`ct-target ${index === drag?.target ? 'ct-target-active' : ''}`} style={{ left: `${CHRISTMAS_ANCHORS[index].x * 100}%`, top: `${CHRISTMAS_ANCHORS[index].y * 100}%`, width: Math.max(21, ornamentSize * .8), height: Math.max(21, ornamentSize * .8) }} />)}
          {CHRISTMAS_ORNAMENTS.filter(o => placement[o.id] !== undefined).map(ornament => {
            const anchor = CHRISTMAS_ANCHORS[placement[ornament.id]], size = ornamentSize * (ornament.id === 1 ? TOPPER_FACTOR : 1);
            return <div key={ornament.id} className="ct-placed" data-anchor={placement[ornament.id]} style={{ left: `${anchor.x * 100}%`, top: `${anchor.y * 100}%`, width: size, height: size }}>{ornamentsFor(ornament, true)}</div>;
          })}
          {sparkle && motionAllowed && <div key={sparkle.id} className="ct-placement-sparkle" aria-hidden="true" onAnimationEnd={() => setSparkle(current => current?.id === sparkle.id ? null : current)} style={{ left: `${CHRISTMAS_ANCHORS[sparkle.anchor].x * 100}%`, top: `${CHRISTMAS_ANCHORS[sparkle.anchor].y * 100}%`, width: ornamentSize * 1.8, height: ornamentSize * 1.8 }}>✦</div>}
          {celebrate && motionAllowed && <div className="ct-festive-glow" aria-hidden="true">{CHRISTMAS_ANCHORS.map((anchor, i) => <span key={i} style={{ left: `${anchor.x * 100}%`, top: `${anchor.y * 100}%`, animationDelay: `${i * .10}s` }}>✦</span>)}</div>}
        </div>
      </section>
    </main>
    {drag?.moved && activeOrnament && <div className="ct-drag-ghost" aria-hidden="true" style={{ left: drag.x, top: drag.y - drag.lift, width: Math.max(46, ornamentSize), height: Math.max(46, ornamentSize) }}><OrnamentImage ornament={activeOrnament} /></div>}
    {celebrate && motionAllowed && <div className="ct-confetti" aria-hidden="true">{Array.from({ length: 34 }, (_, i) => <i key={i} style={{ left: `${(i * 31) % 100}%`, background: ['#f7d581', '#bd4939', '#a3e5a9', '#fff6e7'][i % 4], animationDelay: `${(i % 9) * .1}s` }} />)}</div>}
    {!started && <div className="ct-overlay" role="dialog" aria-modal="true" aria-labelledby="ct-start-title">
      <div className="ct-dialog"><div className="ct-start-emblem" aria-hidden="true">🎄</div><h1 id="ct-start-title">Decorate Your Christmas Tree!</h1>
        <p>Tap or drag your favourite decorations and make your tree sparkle!</p>
        <button type="button" ref={startRef} className="ct-primary" onClick={() => start(false)}>Start Decorating</button>
        <button type="button" className="ct-secondary" onClick={() => start(true)}>Play without sound</button>
        <p className="ct-start-note">Free to play · No login required</p>
      </div>
    </div>}
    {confirmReset && <div className="ct-overlay" role="dialog" aria-modal="true" aria-labelledby="ct-reset-title"><div className="ct-dialog"><h2 id="ct-reset-title">Start a new tree?</h2><p>Your current decorations will be cleared.</p><button type="button" className="ct-primary" ref={resetDialogRef} onClick={reset}>Start again</button><button type="button" className="ct-secondary" onClick={() => setConfirmReset(false)}>Keep decorating</button></div></div>}
  </div>;
}
