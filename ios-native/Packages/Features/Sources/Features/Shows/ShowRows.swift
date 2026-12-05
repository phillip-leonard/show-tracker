import Core
import DesignSystem
import SwiftUI

/// A show's stored date for people: "Nov 15, 2026". Read as a calendar day
/// (`ShowDate`), never shifted by a time zone; the text as stored when it
/// can't be read.
enum ShowDateText {
    static func date(_ value: String) -> Date? {
        let parts = ShowDate.isoDay(value).split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        var components = DateComponents()
        components.year = parts[0]
        components.month = parts[1]
        components.day = parts[2]
        return Calendar.current.date(from: components)
    }

    static func display(_ value: String) -> String {
        guard let date = date(value) else { return value.isEmpty ? "No date" : value }
        return date.formatted(.dateTime.month(.abbreviated).day().year())
    }

    /// "NOV" and "08" for the row's date block; "?" when unreadable.
    static func block(_ value: String) -> (month: String, day: String) {
        guard let date = date(value) else { return ("", "?") }
        return (date.formatted(.dateTime.month(.abbreviated)).uppercased(), date.formatted(.dateTime.day(.twoDigits)))
    }
}

/// "Red Rocks Amphitheatre, Morrison, CO", or whichever half there is.
func venueLine(_ venue: String, _ city: String) -> String {
    [venue, city].map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }.joined(separator: ", ")
}

/// The month and day block at the start of a row (the Stage 1 mockup).
struct DateBlock: View {
    let date: String

    var body: some View {
        let block = ShowDateText.block(date)
        VStack(spacing: 0) {
            Text(block.month)
                .font(.monoLabel)
                .foregroundStyle(Color.brand)
            Text(block.day)
                .font(.monoCount)
                .foregroundStyle(Color.textPrimary)
        }
        .frame(width: 48, height: 52)
        .background(Color.surfaceHover, in: RoundedRectangle(cornerRadius: Radius.xl, style: .continuous))
        .accessibilityHidden(true) // the row's label reads the full date
    }
}

/// One past show: date block, band, venue and city, rating and setlist status.
struct ShowRow: View {
    let show: Show
    let today: String
    /// The festival it's part of, as a small label (the web's ShowCard
    /// pill); off on the festival's own page.
    var showsFestival = true
    @Environment(FestivalsStore.self) private var festivals: FestivalsStore?

    var body: some View {
        HStack(spacing: Space.x3) {
            DateBlock(date: show.date)
            VStack(alignment: .leading, spacing: 3) {
                Text(show.artist.isEmpty ? "Unknown band" : show.artist)
                    .font(.jakarta(size: 16, weight: .bold, relativeTo: .headline))
                    .foregroundStyle(Color.textPrimary)
                let place = venueLine(show.venue, show.city)
                if !place.isEmpty {
                    Text(place)
                        .font(.jakarta(size: 13, relativeTo: .subheadline))
                        .foregroundStyle(Color.textSecondary)
                        .lineLimit(1)
                        .truncationMode(.tail)
                }
                HStack(spacing: Space.x2) {
                    RatingText(rating: show.rating)
                    SetlistStatusLabel(status: ShowList.setlistStatus(show))
                    if ShowList.isFutureDated(show, today: today) {
                        Text("Upcoming")
                            .font(.jakarta(size: 12, weight: .semibold, relativeTo: .caption))
                            .foregroundStyle(Color.brand)
                    }
                }
                if showsFestival, let name = festivals?.name(forAttendanceId: show.festivalId) {
                    HStack(spacing: Space.x1) {
                        Image(systemName: "tent").imageScale(.small)
                        Text(name).lineLimit(1)
                    }
                    .font(.jakarta(size: 12, weight: .semibold, relativeTo: .caption))
                    .foregroundStyle(Color.brand)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(.vertical, 2)
        .accessibilityElement(children: .combine)
        .accessibilityLabel(accessibilityText)
    }

    private var accessibilityText: String {
        var parts = [show.artist, ShowDateText.display(show.date), venueLine(show.venue, show.city)]
        parts.append(show.rating.map { "rated \($0) out of 10" } ?? "not rated")
        if showsFestival, let name = festivals?.name(forAttendanceId: show.festivalId) { parts.append("part of \(name)") }
        switch ShowList.setlistStatus(show) {
        case .songs(let n): parts.append("setlist, \(n) songs")
        case .missing: parts.append("no setlist yet")
        case .proposalWaiting: parts.append("setlist proposal waiting")
        }
        return parts.filter { !$0.isEmpty }.joined(separator: ", ")
    }
}

/// "★ 8/10" in mint, or "Not rated".
struct RatingText: View {
    let rating: Int?

    var body: some View {
        if let rating {
            Text("★ \(rating)/10")
                .font(.jakarta(size: 12, weight: .bold, relativeTo: .caption))
                .monospacedDigit()
                .foregroundStyle(Color.brand)
        } else {
            Text("Not rated")
                .font(.jakarta(size: 12, relativeTo: .caption))
                .foregroundStyle(Color.textMuted)
        }
    }
}

/// Setlist (green), Proposal waiting (orange) or No setlist yet (muted).
struct SetlistStatusLabel: View {
    let status: ShowList.SetlistStatus

    var body: some View {
        switch status {
        case .songs(let n):
            label(n == 1 ? "Setlist · 1 song" : "Setlist · \(n) songs", Color.brand)
        case .missing:
            label("No setlist yet", Color.textMuted)
        case .proposalWaiting:
            label("Proposal waiting", Color.attention)
        }
    }

    private func label(_ text: String, _ color: Color) -> some View {
        Text(text)
            .font(.jakarta(size: 12, weight: .semibold, relativeTo: .caption))
            .foregroundStyle(color)
    }
}

/// A show added on this phone that the server hasn't built yet.
struct WaitingShowRow: View {
    let entry: QueuedShow

    var body: some View {
        HStack(spacing: Space.x3) {
            DateBlock(date: entry.display.date)
            VStack(alignment: .leading, spacing: 3) {
                Text(entry.display.artist.isEmpty ? "Unknown band" : entry.display.artist)
                    .font(.jakarta(size: 16, weight: .bold, relativeTo: .headline))
                    .foregroundStyle(Color.textPrimary)
                let place = venueLine(entry.display.venue, entry.display.city)
                if !place.isEmpty {
                    Text(place).font(.jakarta(size: 13, relativeTo: .subheadline)).foregroundStyle(Color.textSecondary).lineLimit(1)
                }
                Label(status, systemImage: symbol)
                    .font(.jakarta(size: 12, weight: .semibold, relativeTo: .caption))
                    .foregroundStyle(Color.attention)
            }
            Spacer(minLength: 0)
        }
        .padding(.vertical, 2)
        .accessibilityElement(children: .combine)
    }

    private var status: String {
        switch entry.state {
        case .queued: "Waiting to sync"
        case .needsAnswer: "Needs your answer"
        case .failed: "Couldn't be added"
        }
    }

    private var symbol: String {
        switch entry.state {
        case .queued: "icloud.and.arrow.up"
        case .needsAnswer: "questionmark.circle"
        case .failed: "exclamationmark.triangle"
        }
    }
}
