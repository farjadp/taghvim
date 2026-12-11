// ============================================================================
// Source: src/components/calendar-app.tsx
// Version: 0.9.54 (rev 2) — 2026-12-11
// Why: Client shell that owns app state: live Tehran clock, selected day,
//      visible month, active tool tab and independent event/panel visibility.
//      The home page's row order (taghvim-layout) picks which <main> is drawn, and hash
//      links wait for it. Two skip links: the main content, and the month grid itself, which sits
//      after the hero and second calendars in reading order on every screen.
// Env / Deps: lib/view guards taghvim-view persistence and legacy migration.
// ============================================================================

"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ArrowLeftRight, CalendarDays, Hourglass, MapPin } from "lucide-react";
import { dayKey, shiftMonth, toCalendar } from "@/lib/calendar";
import { DEFAULT_VIEW, readView, saveView, type ViewPreferences } from "@/lib/view";
import { datesOn, readDates, saveDates, type Anniversary } from "@/lib/dates";
import { DEFAULT_CARD_STYLE, readCardStyle, saveCardStyle, type Background, type CardStyle } from "@/lib/card-style";
import type { Person } from "@/lib/javidnaman";
import type { RatesSnapshot } from "@/lib/rates";
import { RatesTool } from "./rates-tool";
import { TodayPanel } from "./today-panel";
import { CalendarPanel } from "./calendar-panel";
import { EventsPanel } from "./events-panel";
import { DEFAULT_TOOL, TOOL_TABS, ToolsPanel, type ToolTab } from "./tools-panel";
import { PrayerPanel } from "./prayer-panel";
import { MemorialPanel } from "./memorial-panel";
import { SettingsMenu } from "./settings-menu";
import { MonthNamesProvider } from "./month-names-context";
import { MonthNamesPanel } from "./month-names-panel";
import { SiteFooter } from "./site-footer";
import { useHomeLayout } from "./layout-editor";
import type { PanelId } from "@/lib/layout";

function BrandMark() {
  return <Image src="/icon.svg" width={40} height={40} alt="" unoptimized className="size-10 shrink-0" />;
}

export function CalendarApp({ initialNow, person, backgrounds, rates }: { initialNow: string; person: Person; backgrounds: Background[]; rates: RatesSnapshot | null }) {
  const [now, setNow] = useState(new Date(initialNow));
  const [selected, setSelected] = useState(new Date(initialNow));
  const [view, setView] = useState(() => toCalendar(new Date(initialNow)));
  const [tool, setTool] = useState<ToolTab>(DEFAULT_TOOL);
  // Defaults match server rendering; read/migrate browser preferences only after hydration.
  const [preferences, setPreferences] = useState<ViewPreferences>(DEFAULT_VIEW);
  // The visitor's own dates, read once after hydration like the preferences beside them.
  const [dates, setDates] = useState<Anniversary[]>([]);
  const [datesReady, setDatesReady] = useState(false);
  const [cardStyle, setCardStyle] = useState<CardStyle>(DEFAULT_CARD_STYLE);
  const followingToday = useRef(true);
  useEffect(() => { setPreferences(readView()); setDates(readDates()); setDatesReady(true); setCardStyle(readCardStyle()); }, []);
  // One owner for the list: the tool edits it and the grid marks it, in the same render.
  function commitDates(next: Anniversary[]) {
    setDates(next);
    saveDates(next);
  }
  function chooseCard(next: CardStyle) {
    setCardStyle(next);
    saveCardStyle(next);
  }
  function toggleView(key: keyof ViewPreferences) {
    const next = { ...preferences, [key]: !preferences[key] };
    setPreferences(next);
    saveView(next);
  }
  useEffect(() => {
    let lastDay = dayKey(new Date(initialNow));
    let lastMinute = -1;
    function update() {
      const actual = new Date();
      const minute = Math.floor(actual.getTime() / 60_000);
      if (minute === lastMinute) return;
      lastMinute = minute;
      const currentDay = dayKey(actual);
      if (currentDay !== lastDay && followingToday.current) {
        setSelected(actual);
        setView(toCalendar(actual));
      }
      lastDay = currentDay;
      setNow(actual);
    }
    update();
    const timer = setInterval(update, 1000);
    window.addEventListener("focus", update);
    return () => { clearInterval(timer); window.removeEventListener("focus", update); };
  }, [initialNow]);

  function select(date: Date) {
    followingToday.current = dayKey(date) === dayKey(new Date());
    setSelected(date);
    setView(toCalendar(date));
  }
  function today() {
    const date = new Date();
    setNow(date);
    select(date);
  }
  function navigate(delta: number) {
    followingToday.current = false;
    const next = shiftMonth(view.year, view.month, delta);
    setView({ ...next, day: 1 });
  }
  // The visitor's own row order. A hidden row keeps its slot (lib/layout moveTo) and comes back where it was.
  const layout = useHomeLayout((id: PanelId) => id === "month-names" ? preferences.avestan : id === "memorial" ? preferences.memorial : id === "prayer" ? preferences.religious : true);
  // `/#dates` and friends open that tool directly. Without this the only way to link at a
  // tool is to link at the page and describe where to click, which is how the personal
  // dates ended up unreachable when they lived behind the countdown tab.
  // The first pass waits for `layout.ready`: the stored order replaces <main> in the flush
  // after mount, so scrolling earlier lands in the default tree and the row is elsewhere.
  const layoutReady = layout.ready;
  useEffect(() => {
    function openFromHash() {
      const id = window.location.hash.replace("#", "");
      if (!id) return;
      const key = id as ToolTab;
      if (TOOL_TABS.includes(key)) {
        setTool(key);
        document.getElementById("tools")?.scrollIntoView({ block: "start", behavior: "instant" });
      } else {
        // The browser's own fragment scroll ran before the custom tree existed.
        let target: Element | null = null;
        try { target = document.getElementById(decodeURIComponent(id)); } catch { /* malformed escape */ }
        // Instant, like the browser's own jump: the page sets smooth scrolling, which a link should not wait on.
        target?.scrollIntoView({ block: "start", behavior: "instant" });
      }
    }
    if (layoutReady) openFromHash();
    // Also on hashchange: arriving from another page is a soft navigation, so the mount
    // effect does not run again and `/#dates` would silently land on the default tab.
    window.addEventListener("hashchange", openFromHash);
    return () => window.removeEventListener("hashchange", openFromHash);
  }, [layoutReady]);
  function openTool(tab: ToolTab) {
    setTool(tab);
    document.getElementById("tools")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // The same rows as the default markup below, for a visitor who has moved something. With no
  // stored order the original markup places them, box for box as before, so a visitor who
  // never opens the list gets exactly the page that was there.
  const calendar = <CalendarPanel year={view.year} month={view.month} today={now} selected={selected} groups={preferences} memorial={preferences.memorial} onToggleView={toggleView} onSelect={select} onNavigate={navigate} onToday={today} onJump={(year, month) => { followingToday.current = false; setView({ year, month, day: 1 }); }} marked={dates.length > 0 ? (date) => datesOn(dates, date)[0]?.category : undefined} />;
  const events = <EventsPanel year={view.year} month={view.month} selected={selected} groups={preferences} onSelect={select} />;
  const toolsPanel = <ToolsPanel now={now} tab={tool} onTabChange={setTool} groups={preferences} dates={dates} datesReady={datesReady} onDatesChange={commitDates} rates={rates ? <RatesTool snapshot={rates} now={now} /> : undefined} />;
  const rows: Record<PanelId, ReactNode> = {
    today: <TodayPanel now={now} initialNow={initialNow} groups={preferences} cardStyle={cardStyle} backgrounds={backgrounds} />,
    month: <div className="grid items-stretch gap-5 lg:grid-cols-[1.7fr_1fr]">
      {calendar}
      {events}
    </div>,
    tools: toolsPanel,
    "month-names": <MonthNamesPanel />,
    memorial: <MemorialPanel person={person} />,
    prayer: <PrayerPanel now={now} />,
  };

  return (
    <MonthNamesProvider avestan={preferences.avestan}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:right-3 focus:z-50 focus:rounded-lg focus:bg-forest-deep focus:px-4 focus:py-3 focus:text-memorial-ink">رفتن به محتوای اصلی</a>
      <a href="#calendar" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:right-3 focus:z-50 focus:rounded-lg focus:bg-forest-deep focus:px-4 focus:py-3 focus:text-memorial-ink">رفتن به تقویم ماه</a>
      <header className="border-b border-line bg-surface/80">
        <div className="mx-auto flex min-h-23 max-w-[1240px] flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <a href="#" aria-label="تقویم، صفحهٔ اصلی" className="flex items-center gap-2.5 text-forest"><BrandMark /><span className="text-[1.6875rem] leading-none font-extrabold">تقویم<span className="mr-1 text-clay">.</span></span><span className="mr-4 hidden border-r border-line pr-5 text-xs font-normal text-muted xl:block">روزها را بهتر ببین</span></a>
          <nav aria-label="ناوبری اصلی" className="scrollbar-hidden order-3 flex w-full items-center justify-between gap-3 overflow-x-auto text-[0.6875rem] font-medium sm:order-none sm:w-auto sm:justify-start sm:gap-7 sm:text-xs">
            <a href="#calendar" className="flex shrink-0 items-center gap-1.5 text-forest"><CalendarDays size={16} />تقویم</a>
            <button onClick={() => openTool("convert")} className="flex shrink-0 items-center gap-1.5 text-muted hover:text-forest"><ArrowLeftRight size={16} />تبدیل تاریخ</button>
            <button onClick={() => openTool("distance")} className="flex shrink-0 items-center gap-1.5 text-muted hover:text-forest"><Hourglass size={16} />فاصلهٔ تاریخ‌ها</button>
            {preferences.religious && <a href="#prayer" className="flex shrink-0 items-center gap-1.5 text-muted hover:text-forest"><MapPin size={16} />اوقات شرعی</a>}
          </nav>
          <SettingsMenu card={{ style: cardStyle, backgrounds, onChange: chooseCard }}
            months={{ avestan: preferences.avestan, onChange: () => toggleView("avestan") }} layout={layout} />
        </div>
      </header>
      {/* On phones the month grid comes first and the hero follows it: measured in
          a sandbox, the first day cell sat at 1128px on a 664px screen, so the
          calendar was more than a screen down on the page people open to see a
          calendar. Desktop is untouched — `lg:block` restores normal flow, where
          `order` means nothing and the original margins apply again.
          Only the grid is ordered, and with `order-first` rather than a number:
          the tools, memorial and prayer panels take no className, so they keep
          the default order 0 — any positive number here would have put them
          above everything instead. */}
      {layout.custom ? (
        // One explicit order at every width. The panels carry their own mt-7, which `*:mt-0`
        // cancels, and the gap spaces the rows instead.
        <main id="main" data-layout="custom" className="mx-auto flex max-w-[1240px] flex-col gap-7 px-4 pt-8 pb-10 sm:px-8 sm:pt-10">
          {layout.shown.map((id) => <div key={id} data-row={id} className="*:mt-0">{rows[id]}</div>)}
        </main>
      ) : (
        <main id="main" data-layout="default" className="mx-auto flex max-w-[1240px] flex-col px-4 pt-8 pb-10 sm:px-8 sm:pt-10 lg:block">
          <TodayPanel now={now} initialNow={initialNow} groups={preferences} cardStyle={cardStyle} backgrounds={backgrounds} className="max-lg:mt-7" />
          <div className="order-first mt-7 grid items-stretch gap-5 max-lg:mt-0 lg:grid-cols-[1.7fr_1fr]">
            {calendar}
            {events}
          </div>
          {toolsPanel}
          {/* The older month names rename two months; this panel says which two and why. */}
          {preferences.avestan && <MonthNamesPanel />}
          {/* Memorial visibility is independent; religious occasions also control prayer times. */}
          {preferences.memorial && <MemorialPanel person={person} />}
          {preferences.religious && <PrayerPanel now={now} />}
        </main>
      )}
      <SiteFooter />
    </MonthNamesProvider>
  );
}
