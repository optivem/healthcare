import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "./dialog";
import { cn } from "@/lib/utils";
import "./photo-lightbox.css";

interface Props {
  /** Shown on the thumbnail and as the lightbox title. */
  caption: string;
  /** Image address; null or missing shows the grey demo tile. */
  url?: string | null;
  /** Accessible name of the thumbnail button, e.g. "Enlarge photo: Panel 3 wired". */
  label: string;
  /** Accessible name of the close button. */
  closeLabel: string;
  className?: string;
  testid?: string;
}

/** A photo thumbnail; tap to see it large in a small lightbox (Radix dialog: focus trap, Esc, focus return). */
export function PhotoThumb({ caption, url, label, closeLabel, className, testid }: Props) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className={cn("photo-thumb", url ? "img" : "", className)} style={url ? { backgroundImage: `url("${url}")` } : undefined} aria-label={label} data-testid={testid}>
          <span className="photo-cap" aria-hidden="true">{caption}</span>
        </button>
      </DialogTrigger>
      <DialogContent className="ui-dialog photo-lightbox" aria-describedby={undefined} data-testid={testid ? `${testid}-lightbox` : undefined}>
        <div className="photo-lightbox-head">
          <DialogTitle className="photo-lightbox-title">{caption}</DialogTitle>
          <DialogClose className="photo-lightbox-close" aria-label={closeLabel}>
            <span aria-hidden="true">×</span>
          </DialogClose>
        </div>
        {url ? <img className="photo-lightbox-img" src={url} alt={caption} /> : <div className="photo-lightbox-tile" role="img" aria-label={caption}><span>{caption}</span></div>}
      </DialogContent>
    </Dialog>
  );
}
