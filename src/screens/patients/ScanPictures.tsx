// The example ultrasound images of one scan: thumbnails with their credit, tap to open full screen with pinch / wheel / button zoom (REQ-CW-9).
import { useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { useTranslation } from "react-i18next";
import { Minus, Plus, RotateCcw, X } from "lucide-react";
import type { ScanPicture } from "@/domain/types";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const MIN = 1, MAX = 5;
const clamp = (v: number) => Math.min(MAX, Math.max(MIN, v));

export function ScanPictures({ images, findings, date }: { images: ScanPicture[]; findings: string; date: string }) {
  const { t } = useTranslation("patients");
  const credits = [...new Set(images.map((img) => t("scans.credit", { author: img.author, licence: img.licence })))].join("; ");
  return (
    <figure className="scan-pics" data-testid="scan-image">
      <div className="scan-thumbs">
        {images.map((img, i) => (
          <ScanViewer key={img.src + i} img={img} title={t("scans.viewTitle", { date, n: i + 1, total: images.length })} findings={findings} />
        ))}
      </div>
      <figcaption className="scan-credit small" data-testid="scan-credit">
        <span className="scan-example" data-testid="scan-example">{t("scans.example")}</span>{" "}
        {credits}{" "}
        {images.map((img, i) => (
          <a key={img.src + i} href={img.source} target="_blank" rel="noreferrer" data-testid="scan-credit-link">
            {images.length > 1 ? t("scans.sourceN", { n: i + 1 }) : t("scans.source")}
          </a>
        ))}
      </figcaption>
    </figure>
  );
}

function ScanViewer({ img, title, findings }: { img: ScanPicture; title: string; findings: string }) {
  const { t } = useTranslation("patients");
  const [view, setView] = useState({ s: 1, x: 0, y: 0 });
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; s: number } | null>(null);
  const zoom = (s: number) => setView((v) => { const n = clamp(s); return n === 1 ? { s: 1, x: 0, y: 0 } : { ...v, s: n }; });
  const dist = () => { const [a, b] = [...pts.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };

  const down = (e: PointerEvent<HTMLDivElement>) => {
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* a pointer that is already gone cannot be captured */ }
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) pinch.current = { d: dist(), s: view.s };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const prev = pts.current.get(e.pointerId);
    if (!prev) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pts.current.size === 2) zoom(pinch.current.s * (dist() / pinch.current.d));
    else if (pts.current.size === 1 && view.s > 1) setView((v) => ({ ...v, x: v.x + e.clientX - prev.x, y: v.y + e.clientY - prev.y }));
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    pts.current.delete(e.pointerId);
    if (pts.current.size < 2) pinch.current = null;
  };
  const wheel = (e: WheelEvent<HTMLDivElement>) => zoom(view.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2));

  return (
    <Dialog onOpenChange={(open) => { if (!open) setView({ s: 1, x: 0, y: 0 }); }}>
      <DialogTrigger asChild>
        <button type="button" className="scan-thumb" aria-label={t("scans.open", { title })} data-testid="scan-thumb">
          <img src={img.src} alt="" loading="lazy" />
        </button>
      </DialogTrigger>
      <DialogContent className="scan-viewer" data-testid="scan-viewer">
        <div className="scan-viewer-head">
          <DialogTitle className="scan-viewer-title">{title}</DialogTitle>
          <DialogClose className="scan-viewer-btn" aria-label={t("scans.close")} data-testid="scan-viewer-close"><X size={22} aria-hidden="true" /></DialogClose>
        </div>
        <DialogDescription className="scan-viewer-desc">{findings} · {t("scans.example")}</DialogDescription>
        <div className="scan-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={wheel} data-testid="scan-stage">
          <img src={img.src} alt={t("scans.imageAlt", { findings })} draggable={false} data-testid="scan-viewer-img" data-zoom={view.s.toFixed(2)}
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }} />
        </div>
        <div className="scan-viewer-tools">
          <button type="button" className="scan-viewer-btn" onClick={() => zoom(view.s / 1.5)} disabled={view.s <= MIN} aria-label={t("scans.zoomOut")} data-testid="scan-zoom-out"><Minus size={20} aria-hidden="true" /></button>
          <button type="button" className="scan-viewer-btn" onClick={() => zoom(view.s * 1.5)} disabled={view.s >= MAX} aria-label={t("scans.zoomIn")} data-testid="scan-zoom-in"><Plus size={20} aria-hidden="true" /></button>
          <button type="button" className="scan-viewer-btn" onClick={() => zoom(1)} disabled={view.s === 1} aria-label={t("scans.zoomReset")} data-testid="scan-zoom-reset"><RotateCcw size={20} aria-hidden="true" /></button>
          <span className="small muted scan-viewer-credit">{t("scans.credit", { author: img.author, licence: img.licence })}</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
