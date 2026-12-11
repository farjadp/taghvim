// ============================================================================
// Source: mobile/ios/app/App/TaghvimWidgets/MonthView.swift
// Version: 0.2.0 — 2026-12-11
// Why: The month widget on the iPhone, Android's MonthWidget ported (Farjad,
//      11 Dec): one widget kind in two families. Medium is design A — the month
//      and year, the weekday, the letters ش…ج and the Saturday-first grid, right
//      to left. Large is A+C — the same grid with the month's next three
//      occasions under it, Android's tall form. Everything printed comes from
//      TaghvimCore's WidgetMonths; this file only lays it out.
//      The grid's rules are the site's and Android's: clay numerals on a day off
//      (Friday or a visible holiday), padding days faint, an occasion dot at the
//      numeral's upper corner, and today a forest disc with a paper numeral —
//      also on a day off, as widget_today.xml does. Tinted and Clear keep only
//      opacity, so the off numerals, the Friday letter, the disc and the dots are
//      `.widgetAccentable()`: a day off stays told apart from the rest.
//      0.2.0: in Tinted and Clear the disc and its paper numeral both came out
//      white, so today was a blank circle, and the clay of a day off was lost.
//      There today is a 1.5pt accentable ring with the numeral inside, a day off
//      is a bold accentable numeral, and the header says «جمعه، تعطیل» through
//      `offLine`, as the small and wide widgets do (option B). Full colour is
//      untouched.
//      The numeral size follows the row height, so a six-row month on medium
//      keeps numerals of at least 11pt. One VoiceOver element: `month.spoken`.
// Env / Deps: SwiftUI, WidgetKit, TaghvimCore; Palette and the View helpers in
//      WidgetViews.swift.
// ============================================================================

import SwiftUI
import TaghvimCore
import WidgetKit

struct MonthEntry: TimelineEntry {
    let date: Date
    /// nil for the placeholder or a missing data file: nothing untrue is drawn.
    let month: WidgetMonth?
}

/// Same timeline as the day widgets: now, then a second past each of the next
/// seven Tehran midnights, settings read from the App Group at every entry.
struct MonthProvider: TimelineProvider {
    func placeholder(in context: Context) -> MonthEntry { MonthEntry(date: Date(), month: nil) }

    func getSnapshot(in context: Context, completion: @escaping (MonthEntry) -> Void) {
        completion(entry(at: Date()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<MonthEntry>) -> Void) {
        var entries = [entry(at: Date())]
        var cursor = Date()
        for _ in 0..<7 {
            cursor = Today.nextMidnight(after: cursor).addingTimeInterval(1)
            entries.append(entry(at: cursor))
        }
        completion(Timeline(entries: entries, policy: .atEnd))
    }

    private func entry(at instant: Date) -> MonthEntry {
        MonthEntry(date: instant, month: WidgetStore.data.map {
            WidgetMonths.at(instant, data: $0, groups: WidgetStore.groups, older: WidgetStore.older)
        })
    }
}

struct MonthWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "TaghvimMonth", provider: MonthProvider()) { entry in
            MonthView(month: entry.month)
        }
        .configurationDisplayName("تقویم — ماه")
        .description("جدول ماه؛ در اندازهٔ بزرگ، سه مناسبت پیش رو هم")
        .supportedFamilies([.systemMedium, .systemLarge])
        // Our own padding instead of iOS 17's margins, as Android's: they would
        // take ~16pt from each side and squeeze a six-row month on medium.
        .contentMarginsDisabled()
    }
}

private let letters = ["ش", "ی", "د", "س", "چ", "پ", "ج"]

struct MonthView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.widgetRenderingMode) private var mode
    let month: WidgetMonth?

    var body: some View {
        Group {
            if let month {
                VStack(spacing: 0) {
                    header(month)
                    weekLetters
                    grid(month)
                    if family == .systemLarge { occasions(month) }
                }
                // Android's padding: 10 on top, the rest close to the edge.
                .padding(.top, 10)
                .padding(.bottom, 8)
                .padding(.horizontal, 8)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(month.spoken)
            } else {
                Text("تقویم").font(.system(size: 18, weight: .heavy)).foregroundStyle(Palette.forest)
            }
        }
        .environment(\.layoutDirection, .rightToLeft)
        .widgetBackground { Palette.surface }
    }

    private func header(_ month: WidgetMonth) -> some View {
        HStack(spacing: 4) {
            Text(month.month).font(.system(size: 15, weight: .bold)).foregroundStyle(Palette.ink)
            Text(fa(month.year)).font(.system(size: 15)).foregroundStyle(Palette.muted)
            Spacer(minLength: 4)
            Text(offLine(month.weekday, off: month.cells.first(where: \.today)?.off ?? false, mode))
                .font(.system(size: 11)).foregroundStyle(Palette.muted)
        }
        .lineLimit(1)
        .padding(.horizontal, 6)
        .padding(.bottom, 2)
    }

    private var weekLetters: some View {
        HStack(spacing: 0) {
            ForEach(0..<7, id: \.self) { i in
                Text(letters[i])
                    .font(.system(size: 11))
                    .foregroundStyle(i == 6 ? Palette.clay : Palette.muted)
                    .widgetAccentable(i == 6)
                    .frame(maxWidth: .infinity)
            }
        }
    }

    private func grid(_ month: WidgetMonth) -> some View {
        GeometryReader { box in
            let rowHeight = box.size.height / CGFloat(max(month.rows, 1))
            // 12pt is Android's numeral; it grows a little with room on large
            // and never drops under 11 — a six-row medium month gives ~17pt rows.
            let size = min(15, max(11, rowHeight * 0.68))
            let disc = min(rowHeight, size * 1.75)
            VStack(spacing: 0) {
                ForEach(0..<month.rows, id: \.self) { row in
                    HStack(spacing: 0) {
                        ForEach(0..<7, id: \.self) { column in
                            cell(month.cells[row * 7 + column], size: size, disc: disc)
                                .frame(maxWidth: .infinity, maxHeight: .infinity)
                        }
                    }
                }
            }
        }
    }

    @ViewBuilder private func cell(_ cell: MonthCell, size: CGFloat, disc: CGFloat) -> some View {
        let numeral = Text(fa(cell.day)).font(.system(size: size, weight: cell.today ? .bold : .regular))
        ZStack {
            if mode != .fullColor && cell.today {
                // Tinted/Clear: a filled disc and its numeral render the same white,
                // so a ring keeps the numeral readable inside it.
                Circle().stroke(Palette.forest, lineWidth: 1.5)
                    .frame(width: disc - 1.5, height: disc - 1.5).widgetAccentable()
                Text(fa(cell.day)).font(.system(size: size, weight: .heavy))
                    .foregroundStyle(cell.off ? Palette.clay : Palette.ink)
                    .widgetAccentable(cell.off)
            } else if mode != .fullColor && cell.inMonth && cell.off {
                // Only opacity survives, so weight tells a day off apart.
                Text(fa(cell.day)).font(.system(size: size, weight: .heavy))
                    .foregroundStyle(Palette.clay).widgetAccentable()
            } else if cell.today {
                Circle().fill(Palette.forest).frame(width: disc, height: disc).widgetAccentable()
                numeral.foregroundStyle(Palette.paper)
            } else if !cell.inMonth {
                numeral.foregroundStyle(Palette.muted.opacity(0.4))
            } else if cell.off {
                numeral.foregroundStyle(Palette.clay).widgetAccentable()
            } else {
                numeral.foregroundStyle(Palette.ink)
            }
        }
        .frame(width: disc, height: disc)
        // The dot at the numeral's upper start corner (the right, in RTL), as Android
        // places it; under the numeral it ran into the next row.
        .overlay(alignment: .topLeading) {
            if cell.occasion && !cell.today {
                Circle()
                    .fill(cell.off ? Palette.clay : Palette.muted)
                    .frame(width: 4, height: 4)
                    .widgetAccentable()
            }
        }
    }

    private func occasions(_ month: WidgetMonth) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Rectangle().fill(Palette.muted.opacity(0.25)).frame(height: 1).padding(.vertical, 6)
            if month.upcoming.isEmpty {
                Text("مناسبتی در ادامهٔ این ماه نیست.").font(.system(size: 12)).foregroundStyle(Palette.muted)
            } else {
                ForEach(Array(month.upcoming.enumerated()), id: \.offset) { _, o in
                    HStack(spacing: 6) {
                        Text(fa(o.day))
                            .foregroundStyle(o.holiday ? Palette.clay : Palette.muted)
                            .widgetAccentable(o.holiday)
                            .frame(width: 24)
                        Text(o.title)
                            .foregroundStyle(o.holiday ? Palette.clay : Palette.ink)
                            .truncationMode(.tail)
                        Spacer(minLength: 0)
                    }
                    .font(.system(size: 13))
                    .lineLimit(1)
                }
            }
        }
        .padding(.horizontal, 6)
    }
}
