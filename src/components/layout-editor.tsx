// ============================================================================
// Source: src/components/layout-editor.tsx
// Version: 0.3.0 — 2026-12-11
// Why: The home page's row order, edited from the gear menu (Farjad's variant C,
//      11 Dec): an ordered list with «بردن … به بالا / پایین» buttons, a reset, and
//      a polite live region that says the new place. Buttons only, no drag — the
//      panel is w-72, and a handle beside two buttons left the name ~120px.
//      The hook is shared by the site and by the extension/app shell; each passes
//      its own profile (which rows exist, their default order and names).
// Env / Deps: lib/layout (taghvim-layout, per origin). No next/* imports: the
//      extension and the apps bundle this through settings-menu.
// ============================================================================

"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, RotateCcw } from "lucide-react";
import {
  SITE_PROFILE, clearLayout, edgeMessage, moveBy, positionMessage, readLayout, saveLayout,
  type LayoutProfile, type PanelId,
} from "@/lib/layout";
import { fa } from "@/lib/calendar";

// The breakpoint the page switches its default order at (Tailwind's lg, 64rem).
function defaultForWidth(profile: LayoutProfile): PanelId[] {
  try { return [...(window.matchMedia("(min-width: 64rem)").matches ? profile.desktop : profile.phone)]; } catch { return [...profile.desktop]; }
}

export type HomeLayout = ReturnType<typeof useHomeLayout>;

export const moveButtonId = (id: PanelId, delta: -1 | 1) => `layout-${id}-${delta < 0 ? "up" : "down"}`;

/**
 * `visible` says which rows are drawn right now (memorial switched off, prayer with
 * religious off, month names with the older names off). A hidden row keeps its slot in
 * the stored order and reappears where it was; the list shows only what is drawn.
 */
export function useHomeLayout(visible: (id: PanelId) => boolean, profile: LayoutProfile = SITE_PROFILE) {
  // null = the responsive default. Read after hydration so the server HTML is the default.
  const [stored, setStored] = useState<PanelId[] | null>(null);
  const [seed, setSeed] = useState<PanelId[]>([...profile.desktop]);
  const [message, setMessage] = useState("");
  // True once the storage read has been applied, so a hash link can wait for the tree it will land in.
  const [ready, setReady] = useState(false);
  const flip = useRef(false);
  useEffect(() => {
    setStored(readLayout(undefined, profile.known, profile.desktop));
    setSeed(defaultForWidth(profile));
    setReady(true);
    // The profile is a module constant; reading once after hydration is the point.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const working = stored ?? seed;

  // A live region does not repeat a string it already holds; a trailing space that
  // alternates makes a second identical announcement still be spoken.
  function say(text: string) { flip.current = !flip.current; setMessage(text + (flip.current ? " " : "")); }

  return {
    profile,
    /** False until the stored order has been read; the page is still the default tree until then. */
    ready,
    /** True once the visitor has moved something; false means the page's own default. */
    custom: stored !== null,
    working,
    shown: working.filter(visible),
    message,
    /** Call when the editor opens, so an untouched list starts from what the page shows at this width. */
    begin() { if (stored === null) setSeed(defaultForWidth(profile)); },
    move(id: PanelId, delta: -1 | 1) {
      const name = profile.names[id];
      const result = moveBy(working, id, delta, visible);
      if (!result.moved) { say(edgeMessage(name, delta)); return; }
      setStored(result.order);
      saveLayout(result.order);
      say(positionMessage(name, result.position, result.total));
      // React moves the node, and a moved node loses focus in Chrome and Safari. Put it back.
      requestAnimationFrame(() => document.getElementById(moveButtonId(id, delta))?.focus());
    },
    /** «بازگشت به چیدمان پیش‌فرض»: forget the record, so the responsive default returns. */
    reset() {
      clearLayout();
      setStored(null);
      setSeed(defaultForWidth(profile));
      say("چیدمان پیش‌فرض برگشت");
    },
  };
}

/**
 * Up and down for one row. aria-disabled, never `disabled`: a disabled button drops
 * focus, so moving a row to the top would throw the keyboard user back to <body>.
 */
function MoveButtons({ id, layout }: { id: PanelId; layout: HomeLayout }) {
  const index = layout.shown.indexOf(id);
  const name = layout.profile.names[id];
  const button = "inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink transition-colors hover:bg-leaf aria-disabled:opacity-40 aria-disabled:hover:bg-surface";
  return <div className="flex shrink-0 gap-1">
    <button type="button" id={moveButtonId(id, -1)} aria-label={`بردن ${name} به بالا`} aria-disabled={index <= 0 || undefined}
      onClick={() => layout.move(id, -1)} className={button}><ChevronUp size={15} aria-hidden="true" /></button>
    <button type="button" id={moveButtonId(id, 1)} aria-label={`بردن ${name} به پایین`} aria-disabled={index >= layout.shown.length - 1 || undefined}
      onClick={() => layout.move(id, 1)} className={button}><ChevronDown size={15} aria-hidden="true" /></button>
  </div>;
}

/** The section at the top of the gear panel: heading, ordered list, reset, live region. */
export function LayoutSection({ layout }: { layout: HomeLayout }) {
  return <div role="group" aria-labelledby="layout-menu-title" className="space-y-2 border-b border-line pb-3">
    <span id="layout-menu-title" className="block text-xs text-muted">چیدمان صفحه</span>
    <ol aria-label="ترتیب بخش‌های صفحه" className="space-y-1">
      {layout.shown.map((id, index) => (
        <li key={id} data-reorder-id={id} className="flex items-center gap-2 rounded-xl border border-line bg-paper py-1 ps-2 pe-1">
          <span className="min-w-0 flex-1 text-[0.6875rem]"><span aria-hidden="true" className="me-1.5 text-muted tabular-nums">{fa(index + 1)}.</span>{layout.profile.names[id]}</span>
          <MoveButtons id={id} layout={layout} />
        </li>
      ))}
    </ol>
    <button type="button" onClick={() => { if (layout.custom) layout.reset(); }} aria-disabled={!layout.custom || undefined}
      className="inline-flex items-center gap-1.5 text-[0.6875rem] text-muted underline decoration-line underline-offset-4 hover:text-forest aria-disabled:opacity-50">
      <RotateCcw size={13} aria-hidden="true" />بازگشت به چیدمان پیش‌فرض
    </button>
    {/* Polite and inside the menu, so it is read while the menu is open. */}
    <p role="status" className="sr-only">{layout.message}</p>
  </div>;
}
