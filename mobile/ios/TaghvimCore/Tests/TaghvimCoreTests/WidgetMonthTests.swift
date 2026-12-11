// ============================================================================
// Source: mobile/ios/TaghvimCore/Tests/TaghvimCoreTests/WidgetMonthTests.swift
// Version: 0.1.0 — 2026-12-11
// Why: The month model held to the same answers as Android's WidgetMonthTest:
//      its four cases ported one to one, then every month and every «today» in
//      mobile/shared/month-vectors.json, written by the site's monthGrid,
//      checked cell by cell — so the iPhone, Android and taghv.im draw one grid.
// Env / Deps: XCTest; reads ../../../shared/widget-data.json and month-vectors.json.
// ============================================================================

import Foundation
import XCTest
@testable import TaghvimCore

private let sharedFolder = URL(fileURLWithPath: #filePath)
    .deletingLastPathComponent()
    .appendingPathComponent("../../../../shared")
    .standardized

private func instant(_ iso: String) -> Date {
    ISO8601DateFormatter().date(from: iso)!
}

/// month-vectors.json is arrays of mixed types; decode it loosely, as Kotlin's org.json does.
private struct MonthVectors: Decodable {
    let groups: [String: Bool]
    let today: [TodayVector]
    let months: [MonthVector]

    struct TodayVector: Decodable {
        let instant: String
        let year: Int
        let month: Int
        let todayIndex: Int
        let upcoming: [Upcoming]

        init(from decoder: Decoder) throws {
            var row = try decoder.unkeyedContainer()
            instant = try row.decode(String.self)
            year = try row.decode(Int.self)
            month = try row.decode(Int.self)
            todayIndex = try row.decode(Int.self)
            upcoming = try row.decode([Upcoming].self)
        }
    }

    struct Upcoming: Decodable {
        let day: Int
        let title: String
        let holiday: Bool

        init(from decoder: Decoder) throws {
            var row = try decoder.unkeyedContainer()
            day = try row.decode(Int.self)
            title = try row.decode(String.self)
            holiday = try row.decode(Int.self) == 1
        }
    }

    struct MonthVector: Decodable {
        let year: Int
        let month: Int
        let rows: Int
        /// [day, flags]: bit 0 inMonth, bit 1 off, bit 2 occasion dot.
        let cells: [[Int]]

        init(from decoder: Decoder) throws {
            var row = try decoder.unkeyedContainer()
            year = try row.decode(Int.self)
            month = try row.decode(Int.self)
            rows = try row.decode(Int.self)
            cells = try row.decode([[Int]].self)
        }
    }
}

final class WidgetMonthTests: XCTestCase {
    private var file: WidgetData!

    override func setUpWithError() throws {
        file = try WidgetData.load(Data(contentsOf: sharedFolder.appendingPathComponent("widget-data.json")))
    }

    private func cell(_ month: WidgetMonth, _ day: Int) -> MonthCell {
        month.cells.first { $0.inMonth && $0.day == day }!
    }

    func testNowruzMonthStartsOnSundayWithFiveRows() {
        // 1 Farvardin 1406 is Sunday 21 March 2027: one padding day, 31 days, 35 cells.
        let month = WidgetMonths.at(instant("2027-03-21T08:00:00Z"), data: file)
        XCTAssertEqual(month.rows, 5)
        XCTAssertEqual(month.month, "فروردین")
        XCTAssertEqual(month.cells[0].day, 29) // 29 Esfand 1405, the year's last day
        XCTAssertFalse(month.cells[0].inMonth)
        XCTAssertEqual(month.cells[1].day, 1)
        XCTAssertTrue(month.cells[1].today)
        XCTAssertEqual(month.cells.filter { $0.today }.count, 1)
        // Nowruz days 1–4 and 13 are off; so is every Friday column.
        XCTAssertTrue((1...4).allSatisfy { cell(month, $0).off })
        XCTAssertTrue(cell(month, 13).off)
        for start in stride(from: 0, to: month.cells.count, by: 7) {
            let friday = month.cells[start + 6]
            XCTAssertTrue(friday.off || !friday.inMonth)
        }
        XCTAssertFalse(cell(month, 5).off) // Thursday, not a holiday
    }

    func testAbanNeedsSixRows() {
        // 1 Aban 1405 is a Friday: six padding days, 30 days, 42 cells.
        let month = WidgetMonths.at(instant("2026-10-23T08:00:00Z"), data: file)
        XCTAssertEqual(month.month, "آبان")
        XCTAssertEqual(month.rows, 6)
        XCTAssertEqual(month.cells[6].day, 1)
        XCTAssertTrue(month.cells[6].inMonth)
    }

    func testUpcomingStartsTodayAndKeepsToThree() {
        // 10 Mehr 1405 carries Mehrgan; the list starts there, not on the 1st.
        let month = WidgetMonths.at(instant("2026-10-02T08:00:00Z"), data: file)
        XCTAssertLessThanOrEqual(month.upcoming.count, WidgetMonths.upcoming)
        XCTAssertTrue(month.upcoming.allSatisfy { $0.day >= 10 })
        XCTAssertEqual(month.upcoming.first?.title, "جشن مهرگان")
        // With festivals switched off it is gone from the list and from the dots.
        var groups = EventGroups.default
        groups.festival = false
        let off = WidgetMonths.at(instant("2026-10-02T08:00:00Z"), data: file, groups: groups)
        XCTAssertFalse(off.upcoming.contains { $0.title == "جشن مهرگان" })
    }

    func testTheOlderNamesAndTheSpokenSentence() {
        let month = WidgetMonths.at(instant("2026-08-01T08:00:00Z"), data: file, older: true)
        XCTAssertEqual(month.month, "امرداد")
        XCTAssertTrue(month.spoken.hasPrefix("امرداد ۱۴۰۵؛ امروز "), month.spoken)
    }

    func testAgreesWithTheSitesMonthGridInEveryVectorMonth() throws {
        let vectors = try JSONDecoder().decode(
            MonthVectors.self,
            from: Data(contentsOf: sharedFolder.appendingPathComponent("month-vectors.json"))
        )
        let groups = EventGroups(
            religious: vectors.groups["religious"]!,
            state: vectors.groups["state"]!,
            world: vectors.groups["world"]!,
            festival: vectors.groups["festival"]!
        )
        XCTAssertEqual(groups, .default)
        XCTAssertGreaterThanOrEqual(vectors.months.count, 37)
        var tehran = Calendar(identifier: .gregorian)
        tehran.timeZone = Today.tehran
        for entry in vectors.months {
            // Noon on the 1st, Tehran: any instant inside the month builds the same grid.
            let g = Jalali.gregorian(from: PersianDate(year: entry.year, month: entry.month, day: 1))
            let noon = tehran.date(from: DateComponents(year: g.year, month: g.month, day: g.day, hour: 12))!
            let month = WidgetMonths.at(noon, data: file, groups: groups)
            let label = "\(entry.year)-\(entry.month)"
            XCTAssertEqual(month.rows, entry.rows, label)
            XCTAssertEqual(month.cells.count, entry.cells.count, label)
            for (index, expected) in entry.cells.enumerated() where index < month.cells.count {
                let flags = expected[1]
                let cell = month.cells[index]
                XCTAssertEqual(cell.day, expected[0], "\(label) cell \(index) day")
                XCTAssertEqual(cell.inMonth, flags & 1 != 0, "\(label) cell \(index) inMonth")
                XCTAssertEqual(cell.off, flags & 2 != 0, "\(label) cell \(index) off")
                XCTAssertEqual(cell.occasion, flags & 4 != 0, "\(label) cell \(index) occasion")
            }
        }
        XCTAssertGreaterThanOrEqual(vectors.today.count, 7)
        for entry in vectors.today {
            let label = entry.instant
            let month = WidgetMonths.at(instant(label), data: file, groups: groups)
            let persian = Today.persian(at: instant(label))
            XCTAssertEqual(persian.year, entry.year, label)
            XCTAssertEqual(persian.month, entry.month, label)
            XCTAssertEqual(month.cells.firstIndex { $0.today }, entry.todayIndex, "\(label) today")
            XCTAssertEqual(month.cells.filter { $0.today }.count, 1, label)
            XCTAssertEqual(month.upcoming.count, entry.upcoming.count, "\(label) upcoming size")
            for (index, expected) in entry.upcoming.enumerated() where index < month.upcoming.count {
                XCTAssertEqual(month.upcoming[index].day, expected.day, "\(label) upcoming \(index) day")
                XCTAssertEqual(month.upcoming[index].title, expected.title, "\(label) upcoming \(index) title")
                XCTAssertEqual(month.upcoming[index].holiday, expected.holiday, "\(label) upcoming \(index) holiday")
            }
        }
    }
}
