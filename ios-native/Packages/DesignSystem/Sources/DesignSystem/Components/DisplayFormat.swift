import SwiftUI

/// Every date the app shows, in one of two shapes (docs/ios-native/DESIGN-RULES.md):
/// `.card` with the weekday on show cards and a show's header
/// ("Sat · Nov 22, 2026"), `.short` everywhere else ("Nov 22, 2026"). A
/// date inside a year's section drops the year. A stored date that isn't an
/// ISO day ("22-11-2026", "") comes back as it is.
public enum ShowDateFormat: Sendable {
    /// "Sat · Nov 22, 2026"; "Sat · Nov 22" within a year.
    case card
    /// "Nov 22, 2026"; "Nov 22" within a year.
    case short

    /// The date as people read it.
    public func string(_ value: String, withinYear: Bool = false) -> String {
        guard let parts = Self.parts(value) else { return value }
        let month = Self.calendar.shortMonthSymbols[parts.month - 1]
        let day = "\(month) \(parts.day)"
        switch self {
        case .short:
            return withinYear ? day : "\(day), \(parts.year)"
        case .card:
            let weekday = Self.calendar.shortWeekdaySymbols[Self.calendar.component(.weekday, from: parts.date) - 1]
            return withinYear ? "\(weekday) · \(day)" : "\(weekday) · \(day), \(parts.year)"
        }
    }

    /// What VoiceOver says: "November 22, 2026".
    public static func spoken(_ value: String) -> String {
        guard let parts = parts(value) else { return value }
        return "\(calendar.monthSymbols[parts.month - 1]) \(parts.day), \(parts.year)"
    }

    /// A span of days: "Jul 4 – 5, 2025", "Jun 30 – Jul 2, 2025",
    /// "Dec 30, 2025 – Jan 1, 2026", or one date when it's a single day.
    public static func range(_ start: String, _ end: String) -> String {
        guard let a = parts(start) else { return start }
        guard let b = parts(end), b.date != a.date else { return ShowDateFormat.short.string(start) }
        let ma = calendar.shortMonthSymbols[a.month - 1], mb = calendar.shortMonthSymbols[b.month - 1]
        if a.year != b.year { return "\(ma) \(a.day), \(a.year) – \(mb) \(b.day), \(b.year)" }
        if a.month != b.month { return "\(ma) \(a.day) – \(mb) \(b.day), \(b.year)" }
        return "\(ma) \(a.day) – \(b.day), \(b.year)"
    }

    /// "NOV" and "8" for a date block; nil when the date can't be read.
    public static func block(_ value: String) -> (month: String, day: String)? {
        guard let parts = parts(value) else { return nil }
        return (calendar.shortMonthSymbols[parts.month - 1].uppercased(), "\(parts.day)")
    }

    /// The year of an ISO day, or nil.
    public static func year(_ value: String) -> Int? { parts(value)?.year }

    private static func parts(_ value: String) -> (year: Int, month: Int, day: Int, date: Date)? {
        let pieces = value.prefix(10).split(separator: "-", omittingEmptySubsequences: false)
        guard pieces.count == 3, pieces[0].count == 4, pieces[1].count == 2, pieces[2].count == 2,
              let y = Int(pieces[0]), let m = Int(pieces[1]), let d = Int(pieces[2]),
              let date = calendar.date(from: DateComponents(year: y, month: m, day: d)),
              calendar.component(.month, from: date) == m, calendar.component(.day, from: date) == d else { return nil }
        return (y, m, d, date)
    }

    /// A fixed calendar, so a date reads the same on every device and the
    /// day doesn't move with the time zone.
    static let calendar: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.locale = Locale(identifier: "en_US_POSIX")
        c.timeZone = TimeZone(identifier: "UTC")!
        return c
    }()
}

/// Every rating the app shows: "★ 8" for a show or song (out of 10, which
/// goes without saying), "★ 8.7" for an average, "★ 4.5/5" for the one
/// rating out of 5 (venues). Drawn by `RatingLabel`, as the show card
/// draws it (4.0.100): the star and number in primary text, no amber.
public enum RatingFormat {
    /// "8", "8.7": whole numbers without a point.
    public static func number(_ value: Double) -> String {
        value.rounded() == value ? String(Int(value)) : String(format: "%.1f", value)
    }

    /// "★ 8", "★ 8.7", "★ 4.5/5".
    public static func text(_ value: Double, outOf scale: Int = 10) -> String {
        scale == 10 ? "★ \(number(value))" : "★ \(number(value))/\(scale)"
    }

    /// "rated 8 out of 10".
    public static func spoken(_ value: Double, outOf scale: Int = 10) -> String {
        "rated \(number(value)) out of \(scale)"
    }
}

/// A rating in the one style: a star and a mono number, like the show card's.
public struct RatingLabel: View {
    let value: Double
    let scale: Int
    let font: Font

    public init(_ value: Double, outOf scale: Int = 10, font: Font = .mono(.footnote, weight: .semibold)) {
        self.value = value
        self.scale = scale
        self.font = font
    }

    public init(_ value: Int, outOf scale: Int = 10, font: Font = .mono(.footnote, weight: .semibold)) {
        self.init(Double(value), outOf: scale, font: font)
    }

    public var body: some View {
        HStack(spacing: 3) {
            Image(systemName: "star.fill")
                .imageScale(.small)
            Text(scale == 10 ? RatingFormat.number(value) : "\(RatingFormat.number(value))/\(scale)")
        }
        .foregroundStyle(Color.textPrimary)
        .font(font)
        .monospacedDigit()
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(RatingFormat.spoken(value, outOf: scale))
    }
}
