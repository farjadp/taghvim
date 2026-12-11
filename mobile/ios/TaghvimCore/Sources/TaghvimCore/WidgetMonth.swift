// ============================================================================
// Source: mobile/ios/TaghvimCore/Sources/TaghvimCore/WidgetMonth.swift
// Version: 0.1.0 — 2026-12-11
// Why: Everything a month widget prints, decided here and tested on the Mac —
//      the twin of the Android app's WidgetMonths (WidgetMonth.kt), so a future
//      WidgetKit view only lays it out. The grid is the site's monthGrid:
//      Saturday first, padded with the neighbouring months to whole weeks, never
//      fewer than five rows. A day is «off» on Friday or when a visible row is a
//      holiday, as on the grid. The day is always the Tehran day.
//      Held to mobile/shared/month-vectors.json, the file Android is held to.
// Env / Deps: Foundation; Jalali, Today, WidgetData, WidgetDay in this package.
// ============================================================================

import Foundation

public struct MonthCell: Equatable, Sendable {
    public let day: Int
    public let inMonth: Bool
    public let today: Bool
    public let off: Bool
    public let occasion: Bool

    public init(day: Int, inMonth: Bool, today: Bool, off: Bool, occasion: Bool) {
        self.day = day
        self.inMonth = inMonth
        self.today = today
        self.off = off
        self.occasion = occasion
    }
}

public struct MonthOccasion: Equatable, Sendable {
    public let day: Int
    public let title: String
    public let holiday: Bool

    public init(day: Int, title: String, holiday: Bool) {
        self.day = day
        self.title = title
        self.holiday = holiday
    }
}

public struct WidgetMonth: Equatable, Sendable {
    public let month: String
    public let year: Int
    public let weekday: String
    public let cells: [MonthCell]
    /// The month's occasions from today on, at most `WidgetMonths.upcoming`.
    public let upcoming: [MonthOccasion]
    /// The one sentence VoiceOver reads: the month, then today as the small widget says it.
    public let spoken: String

    public var rows: Int { cells.count / 7 }
}

public enum WidgetMonths {
    public static let upcoming = 3

    /// Gregorian arithmetic for walking the grid. UTC so no day is ever 23 or 25 hours long;
    /// the Tehran day has already been decided by `Today` before this is used.
    private static var utc: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "UTC")!
        return calendar
    }

    /// `older` swaps in the older month names (امرداد، سپندارمذ) when the visitor chose them.
    public static func at(_ instant: Date, data: WidgetData, groups: EventGroups = .default, older: Bool = false) -> WidgetMonth {
        let today = Today.persian(at: instant)
        let names = older ? data.monthsOlder : data.months
        let length = Jalali.monthLength(year: today.year, month: today.month)
        let first = Jalali.gregorian(from: PersianDate(year: today.year, month: today.month, day: 1))
        let calendar = utc
        let firstDay = calendar.date(from: DateComponents(year: first.year, month: first.month, day: first.day, hour: 12))!
        // Foundation counts Sunday 1 … Saturday 7; % 7 makes Saturday 0, the site's week start.
        let offset = calendar.component(.weekday, from: firstDay) % 7
        let count = max(35, (offset + length + 6) / 7 * 7)
        let cells = (0..<count).map { index -> MonthCell in
            let date = calendar.date(byAdding: .day, value: index - offset, to: firstDay)!
            let parts = calendar.dateComponents([.year, .month, .day], from: date)
            let persian = Jalali.persian(from: GregorianDate(year: parts.year!, month: parts.month!, day: parts.day!))
            let inMonth = persian.year == today.year && persian.month == today.month
            let events = inMonth && data.covers(persian) ? data.events(on: persian, groups: groups) : []
            return MonthCell(
                day: persian.day,
                inMonth: inMonth,
                today: persian == today,
                // Column 6 is Friday in a Saturday-first week.
                off: inMonth && (index % 7 == 6 || events.contains { $0.holiday }),
                occasion: !events.isEmpty
            )
        }
        let occasions = (today.day...length).flatMap { day -> [MonthOccasion] in
            let date = PersianDate(year: today.year, month: today.month, day: day)
            guard data.covers(date) else { return [] }
            return data.events(on: date, groups: groups).map {
                MonthOccasion(day: day, title: $0.uncertain ? "\($0.title) (احتمالی)" : $0.title, holiday: $0.holiday)
            }
        }
        let day = WidgetDay.at(instant, data: data, groups: groups, older: older)
        let name = names[today.month - 1]
        return WidgetMonth(
            month: name,
            year: today.year,
            weekday: day.weekday,
            cells: cells,
            upcoming: Array(occasions.prefix(upcoming)),
            spoken: "\(name) \(fa(today.year))؛ امروز \(day.spoken)"
        )
    }
}
