import Core
import DesignSystem
import SwiftUI

/// A tour date someone tapped: the band and the listing.
struct PickedTourDate: Identifiable, Hashable {
    let band: String
    let date: TourDate
    var id: Self { self }
}

/// One listed show (4.2.18): who, when and where, its tickets, then the
/// venue's map, what's nearby and what to know before you go, the same as an
/// upcoming show's page.
struct UpcomingDateSheet: View {
    @Environment(\.dismiss) private var dismiss
    let picked: PickedTourDate
    /// Closes the sheet and opens an upcoming show: this one, added or there already.
    let finish: (String) -> Void
    @State private var flow = TourDateFlow()
    /// The sheet's own: the app's can't open a web page over this sheet.
    @State private var router = AppRouter()

    private var date: TourDate { picked.date }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Space.x6) {
                    VStack(alignment: .leading, spacing: Space.x3) {
                        ShowHeader(date: date.date, artist: picked.band, venue: date.venue ?? "", city: date.place, state: nil, festival: nil)
                        HStack(spacing: Space.x2) {
                            if date.isPostponed { Text("Postponed").foregroundStyle(Color.danger) }
                            Text(date.note).foregroundStyle(Color.textMuted)
                        }
                        .font(.jakarta(size: 13, relativeTo: .footnote))
                        .accessibilityElement(children: .combine)
                        FlowLayout(spacing: Space.x2) {
                            if let link = date.link {
                                Button { flow.show(link, for: picked) } label: {
                                    Label(date.linkTitle, systemImage: date.linkTitle == "Tickets" ? "ticket" : "arrow.up.forward.square")
                                }
                                .buttonStyle(.brandPrimary)
                                .accessibilityHint("Opens \(link.host ?? "the listing")")
                            }
                            if flow.offer != picked { GoingButton(picked: picked, flow: flow, open: finish).buttonStyle(.brandSecondary) }
                        }
                        if flow.offer == picked { TicketOffer(picked: picked, flow: flow) }
                    }
                    ShowVenueSections(venue: date.venue ?? "", city: date.city ?? "", state: date.state, country: date.country)
                }
                .padding(.horizontal, Space.x4)
                .padding(.vertical, Space.x4)
                .frame(maxWidth: 720, alignment: .leading)
                .frame(maxWidth: .infinity)
            }
            .brandScreen()
            .navigationTitle(picked.band)
            .navigationBarTitleDisplayMode(.inline)
            .scrollingTitle(picked.band)
            .toolbar {
                ConfirmToolbarItem { Button("Done") { dismiss() } }
            }
        }
        .environment(router)
        .tourDateHandling(flow, finish: finish)
        .sheet(item: $router.web) { SafariView(url: $0.url).ignoresSafeArea() }
        .presentationDragIndicator(.visible)
    }
}
