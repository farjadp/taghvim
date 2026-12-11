// ============================================================================
// Source: extension/src/new-tab.tsx
// Version: 0.9.54 — 2026-12-11
// Why: The new-tab shell: today, the month grid and the day's occasions on
//      one screen. Every panel is the site's own component imported from
//      ../../src; only this arrangement is the extension's. The clock,
//      midnight rollover and month state mirror components/calendar-app.
//      Below lg the month comes first (the site's phone rule, which also covers an
//      iPad in portrait); the gear menu lets a person swap today and the month,
//      stored per origin as taghvim-layout. The tools box stays last by design.
// Env / Deps: localStorage of the extension's own origin. The site's saved
//      settings do not carry over — a chrome-extension:// page cannot read
//      taghv.im's storage — so the same keys start from the same defaults.
// ============================================================================

import { useEffect, useRef, useState } from "react";
import { ArrowUpLeft } from "lucide-react";
import { dayKey, fa, formatDate, shiftMonth, toCalendar } from "@/lib/calendar";
import { DEFAULT_VIEW, readView, saveView, type ViewPreferences } from "@/lib/view";
import { syncWidgets } from "@/lib/widget-sync";
import { CalendarPanel } from "@/components/calendar-panel";
import { DEFAULT_TOOL, ToolsPanel, type ToolTab } from "@/components/tools-panel";
import { datesCopyFor, datesOn, readDates, saveDates, type Anniversary } from "@/lib/dates";
import { EventsPanel } from "@/components/events-panel";
import { SettingsMenu } from "@/components/settings-menu";
import { MonthNamesProvider } from "@/components/month-names-context";
import { TodayHero } from "@/components/today-panel";
import { DEFAULT_CARD_STYLE } from "@/lib/card-style";
import { useHomeLayout } from "@/components/layout-editor";
import { SHELL_PROFILE } from "@/lib/layout";

// The app is the same bundle as the extension; only its wording about where the list lives differs.
const datesCopy = datesCopyFor(__APP_TARGET__ ? "app" : "chrome");

export function NewTab() {
  const [now, setNow] = useState(() => new Date());
  const [selected, setSelected] = useState(() => new Date());
  const [view, setView] = useState(() => toCalendar(new Date()));
  // Same keys and the same guarded reader as the site; this origin's own copy.
  const [preferences, setPreferences] = useState<ViewPreferences>(DEFAULT_VIEW);
  const [tool, setTool] = useState<ToolTab>(DEFAULT_TOOL);
  // The extension page is its own origin, so this is a SECOND list — nothing typed on
  // taghv.im reaches it. DATES_NOTICE_EXTENSION is the version of the notice that says so.
  const [dates, setDates] = useState<Anniversary[]>([]);
  const [datesReady, setDatesReady] = useState(false);
  const followingToday = useRef(true);
  const initialNow = useRef(new Date().toISOString());
  // Only today and the month swap here; no row is ever hidden.
  const layout = useHomeLayout(() => true, SHELL_PROFILE);
  const monthFirst = layout.custom && layout.working[0] === "month";

  // syncWidgets is a no-op outside the Android app; inside it, the widgets get the
  // stored view once at start, in case it changed while they were not listening.
  useEffect(() => { const view = readView(); setPreferences(view); syncWidgets(view); setDates(readDates()); setDatesReady(true); }, []);
  // One owner for the list, exactly as the site does it: the tool edits it and the grid
  // marks it in the same render.
  function commitDates(next: Anniversary[]) {
    setDates(next);
    saveDates(next);
  }

  function toggleView(key: keyof ViewPreferences) {
    const next = { ...preferences, [key]: !preferences[key] };
    setPreferences(next);
    saveView(next);
    syncWidgets(next);
  }

  // A new tab can stay open across midnight; the same rollover the site does.
  useEffect(() => {
    let lastDay = dayKey(new Date());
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
  }, []);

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
    setView({ ...shiftMonth(view.year, view.month, delta), day: 1 });
  }

  const calendar = (
    <CalendarPanel
          marked={dates.length > 0 ? (date) => datesOn(dates, date)[0]?.category : undefined}
          year={view.year}
          month={view.month}
          today={now}
          selected={selected}
          groups={preferences}
          memorial={false}
          showMemorialSwitch={false}
          onToggleView={toggleView}
          onSelect={select}
          onNavigate={navigate}
          onToday={today}
          onJump={(year, month) => { followingToday.current = false; setView({ year, month, day: 1 }); }}
        />
  );

  return (
    <MonthNamesProvider avestan={preferences.avestan}>
    {/* Two blocks. The first is pinned to the viewport and composes exactly what the
          new tab always showed — header, today, occasions, the whole month. The tools
          box is the second and lives BELOW the fold: inside the pinned block it split
          the height with the calendar and cut the month off half way down. */}
    <div className="flex min-h-full flex-col">
      {/* Pinned only from `lg`, where the two columns sit side by side. Below it they
          stack, and a stack held to one screen height squeezed the month card until its
          overflow-hidden cut the grid after three weeks; there the page simply scrolls. */}
      <div className="flex flex-col lg:h-screen">
      <header className="border-b border-line bg-surface/80">
        <div className="mx-auto flex min-h-14 max-w-[1400px] items-center justify-between gap-4 px-5">
          <span className="flex items-center gap-2.5 text-forest">
            <img src="./icon.svg" width={32} height={32} alt="" className="size-8 shrink-0" />
            <span className="text-xl font-extrabold">تقویم<span className="mr-1 text-clay">.</span></span>
          </span>
          <nav aria-label="پیوندها" className="flex items-center gap-5 text-xs">
            {/* Links the person clicks, not requests the page makes. The
                report link goes to the site rather than opening a mail app
                from here: the new tab is not where someone wants a compose
                window, and /help#feedback explains the options first. */}
            <a href="https://taghv.im/help#feedback" className="text-muted hover:text-forest">
              گزارش اشکال
            </a>
            <a href="https://taghv.im" className="flex items-center gap-1 text-muted hover:text-forest">
              taghv.im
              <ArrowUpLeft size={12} className="opacity-60" />
            </a>
            <SettingsMenu months={{ avestan: preferences.avestan, onChange: () => toggleView("avestan") }} layout={layout} />
          </nav>
        </div>
      </header>

      {/* Right column (first in RTL): today and the day's occasions; left: the month.
          `min-h-0` lets the events list scroll inside its column instead of
          pushing the whole tab past the fold. */}
      {/* Below lg the month comes first unless the person has chosen an order: the grid sat at
          1244px on an iPad in portrait, below a hero and a list nobody opened the tab for.
          From lg the columns follow the order, so the wider one is always the month's. */}
      <main id="main" className={`mx-auto grid w-full lg:min-h-0 max-w-[1400px] flex-1 gap-5 p-5 ${monthFirst ? "lg:grid-cols-[1.5fr_1fr]" : "lg:grid-cols-[1fr_1.5fr]"} ${layout.custom ? "" : "max-lg:[&>#calendar]:order-first"}`}>
        {monthFirst && calendar}
        <div className="flex flex-col gap-5 lg:min-h-0">
          {/* The extension ships no photographs — they live in the site's public folder and
              fetching one would break the zero-request rule — so its card is the plain
              palette and the picker is not offered here. */}
          <TodayHero now={now} initialNow={initialNow.current} groups={preferences} cardStyle={DEFAULT_CARD_STYLE} backgrounds={[]} />
          <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            <EventsPanel year={view.year} month={view.month} selected={selected} groups={preferences} onSelect={select} />
          </div>
        </div>
        {!monthFirst && calendar}
      </main>
      </div>
      {/* The same tools box the site carries: nothing here touches a network, and the
          bridges link is the only thing that leaves, to taghv.im by an absolute URL.
          OUTSIDE the grid on purpose — in the narrow column its tab strip got 324px
          for the 726 it needs, and as a second grid row it halved the calendar. */}
      <div className="mx-auto w-full max-w-[1400px] px-5 pb-5">
        <ToolsPanel now={now} tab={tool} onTabChange={setTool} groups={preferences}
          dates={dates} datesReady={datesReady} onDatesChange={commitDates}
          bridgesHref="https://taghv.im/bridges" datesNotice={datesCopy.notice} datesDescription={datesCopy.description} datesExportLabel={datesCopy.exportLabel} />
      </div>
      {/* Which build this is. Farjad asked for it: the store rolls updates out over
          hours, so «am I on the new one» is otherwise unanswerable from the page. */}
      <footer className="pb-6 text-center text-[0.625rem] text-muted/70">
        نسخهٔ {fa(__EXT_VERSION__)} · {formatDate(new Date(__EXT_BUILT__))}
      </footer>
    </div>
    </MonthNamesProvider>
  );
}
