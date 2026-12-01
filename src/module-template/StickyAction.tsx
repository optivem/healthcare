import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import "./sticky-action.css";

/**
 * The main action of a long item (Confirm and send, Sign, Save decision, ...), kept at thumb height on phones.
 *
 * Below 900px, while its item is on screen and the action's own place is still below the fold, the action floats
 * in a bar at the bottom of the screen (above the safe area). When the person scrolls down to it, it docks back
 * in place. Only one bar shows at a time (the one closest below the fold), and the page gets bottom padding while
 * it shows so nothing ends up under it. From 900px up it always stays inline.
 *
 * The item is the closest `[data-sticky-scope]`, else the closest `article` or `.card`, else the parent element.
 * Short items never float: the item must start in the upper half of the screen.
 */
export function StickyAction({ children, className }: { children: ReactNode; className?: string }) {
  const id = useId();
  const slot = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const s = slot.current;
    if (!s) return;
    const scope = (s.closest("[data-sticky-scope]") ?? s.parentElement?.closest("article, .card") ?? s.parentElement ?? s) as HTMLElement;
    entries.set(id, { slot: s, scope, on: false, set: (v) => {
      // Keep the inline place while floating, so the page does not jump.
      s.style.minHeight = v && bar.current ? `${bar.current.offsetHeight}px` : "";
      setOn(v);
    } });
    listen();
    schedule();
    return () => {
      entries.delete(id);
      s.style.minHeight = "";
      schedule();
    };
  }, [id]);

  // Content changes (a decision, a validation message) move things without a scroll.
  useEffect(() => { schedule(); });

  useLayoutEffect(() => {
    if (on && bar.current) document.documentElement.style.setProperty("--sticky-action-h", `${bar.current.offsetHeight}px`);
  });

  return (
    <div ref={slot} className="sticky-slot">
      <div ref={bar} className={["sticky-action", on ? "on" : "", className ?? ""].filter(Boolean).join(" ")} data-sticky={on ? "on" : "off"}>
        {children}
      </div>
    </div>
  );
}

const NARROW = "(max-width: 899px)";
interface Entry { slot: HTMLElement; scope: HTMLElement; on: boolean; set: (on: boolean) => void }
const entries = new Map<string, Entry>();
let frame = 0;
let listening = false;

function schedule() {
  if (!frame) frame = requestAnimationFrame(update);
}

function listen() {
  if (listening) return;
  listening = true;
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
}

function update() {
  frame = 0;
  const vh = window.innerHeight;
  let best: string | null = null;
  let bestTop = Infinity;
  if (window.matchMedia(NARROW).matches) {
    for (const [key, e] of entries) {
      const s = e.slot.getBoundingClientRect();
      if (s.height === 0) continue;
      const top = e.scope.getBoundingClientRect().top;
      if (s.bottom > vh && top < vh / 2 && s.top < bestTop) { best = key; bestTop = s.top; }
    }
  }
  for (const [key, e] of entries) {
    const v = key === best;
    if (v !== e.on) { e.on = v; e.set(v); }
  }
  document.documentElement.classList.toggle("has-sticky-action", best !== null);
  if (!entries.size && listening) {
    listening = false;
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
  }
}
