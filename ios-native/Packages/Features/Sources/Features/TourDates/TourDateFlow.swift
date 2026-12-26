import Core
import DesignSystem
import SwiftUI

/// What the rows of listed dates can open, one at a time per screen: the
/// date itself, its ticket page, and the form behind "I'm going". And the
/// question after a ticket page closes.
@MainActor
@Observable
final class TourDateFlow {
    var opened: PickedTourDate?
    var adding: PickedTourDate?
    var page: AppRouter.WebPage?
    /// The date whose ticket page just closed, while "Got tickets?" shows.
    private(set) var offer: PickedTourDate?
    private var pageFor: PickedTourDate?
    /// Asked already, on any screen, since the app started.
    private static var offers = TicketOffers()

    func show(_ link: URL, for picked: PickedTourDate) {
        offer = nil
        pageFor = picked
        page = AppRouter.WebPage(url: link)
    }

    func pageClosed(upcoming: [UpcomingShow]) {
        guard let picked = pageFor else { return }
        pageFor = nil
        guard Self.offers.shouldAsk(band: picked.band, date: picked.date, upcoming: upcoming) else { return }
        offer = picked
        AccessibilityNotification.Announcement("Got tickets? Add it to Upcoming.").post()
    }

    func dismissOffer() { offer = nil }
}

extension View {
    /// The form and the ticket page for a `TourDateFlow`. `finish` opens the
    /// upcoming show that was added, or was there already.
    func tourDateHandling(_ flow: TourDateFlow, finish: @escaping (String) -> Void) -> some View {
        modifier(TourDateHandling(flow: flow, finish: finish))
    }

    /// The same for a list of dates on a screen: also opens a tapped date
    /// (`UpcomingDateSheet`), and an added show on top of the list.
    func tourDateList(_ flow: TourDateFlow) -> some View { modifier(TourDateList(flow: flow)) }
}

private struct TourDateHandling: ViewModifier {
    @Environment(ShowsStore.self) private var store
    @Bindable var flow: TourDateFlow
    let finish: (String) -> Void

    func body(content: Content) -> some View {
        content
            .sheet(item: $flow.adding) { picked in
                NavigationStack {
                    UpcomingForm(editing: nil, listing: UpcomingInput(band: picked.band, date: picked.date)) { id in
                        flow.adding = nil
                        flow.dismissOffer()
                        finish(id)
                    }
                }
            }
            .sheet(item: $flow.page, onDismiss: { flow.pageClosed(upcoming: store.upcoming) }) {
                SafariView(url: $0.url).ignoresSafeArea()
            }
    }
}

private struct TourDateList: ViewModifier {
    @Environment(AppRouter.self) private var router
    @Bindable var flow: TourDateFlow

    func body(content: Content) -> some View {
        content
            .tourDateHandling(flow, finish: finish)
            .sheet(item: $flow.opened) { UpcomingDateSheet(picked: $0, finish: finish) }
    }

    private func finish(_ id: String) {
        flow.opened = nil
        router.push(.upcomingShow(id: id))
    }
}

/// "I'm going", or "On your list" when it is, which opens it.
struct GoingButton: View {
    @Environment(ShowsStore.self) private var store
    let picked: PickedTourDate
    let flow: TourDateFlow
    let open: (String) -> Void

    var body: some View {
        if let listed = UpcomingShowRules.duplicate(of: UpcomingInput(band: picked.band, date: picked.date), in: store.upcoming) {
            // Not a `Label`: in a list row one is squeezed to "O…".
            Button { open(listed.id) } label: {
                HStack(spacing: Space.x1) {
                    Image(systemName: "checkmark").imageScale(.small)
                    Text("On your list")
                }
            }
                .accessibilityLabel("On your list, \(spoken)")
                .accessibilityHint("Opens the show")
        } else {
            Button("I'm going") { flow.adding = picked }
                .accessibilityLabel("I'm going, \(spoken)")
                .accessibilityHint("Adds it to your upcoming shows")
        }
    }

    private var spoken: String { "\(picked.band), \(ShowDateFormat.spoken(picked.date.date))" }
}

/// The question under a date whose ticket page just closed.
struct TicketOffer: View {
    let picked: PickedTourDate
    let flow: TourDateFlow
    var onCard = false

    var body: some View {
        Notice(title: "Got tickets?", text: "Add it to Upcoming.", symbol: "ticket", tint: .brand,
               action: ("I'm going", { flow.adding = picked }), onCard: onCard, dismiss: flow.dismissOffer)
    }
}
