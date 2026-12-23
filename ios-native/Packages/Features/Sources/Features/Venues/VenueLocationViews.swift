import Core
import DesignSystem
import MapKit
import SwiftUI

// The venue page's practical part (4.2.8): the map, address and directions,
// what's nearby, and what to know before you go. Apple Maps draws the map and
// finds the places around it, from the venue's own coordinates: the app never
// asks where you are.

/// Where the venue is: Ticketmaster's coordinates, else the place Apple Maps
/// has under that name in that city. Nothing when neither is sure.
@MainActor
enum VenuePlaces {
    static func locate(name: String, city: String, state: String?, info: VenueVisitInfo?) async -> CLLocationCoordinate2D? {
        if let lat = info?.lat, let lng = info?.lng { return CLLocationCoordinate2D(latitude: lat, longitude: lng) }
        guard !city.isEmpty else { return nil }
        let request = MKLocalSearch.Request()
        request.naturalLanguageQuery = [name, city, state ?? ""].filter { !$0.isEmpty }.joined(separator: ", ")
        request.resultTypes = .pointOfInterest
        guard let items = try? await MKLocalSearch(request: request).start().mapItems else { return nil }
        return items.first {
            VenueDetails.isSamePlace(name: name, city: city, foundName: $0.name, foundCity: $0.placemark.locality)
        }?.placemark.coordinate
    }

    struct Nearby: Identifiable {
        let item: MKMapItem
        let meters: Double
        var id: String { "\(item.name ?? "")|\(item.placemark.coordinate.latitude)|\(item.placemark.coordinate.longitude)" }
        var distance: String {
            Measurement(value: meters, unit: UnitLength.meters).formatted(.measurement(width: .abbreviated, usage: .road))
        }
    }

    /// The nearest places of one kind within about a ten minute walk.
    static func nearby(_ center: CLLocationCoordinate2D, _ kinds: [MKPointOfInterestCategory], except name: String) async -> [Nearby] {
        let request = MKLocalPointsOfInterestRequest(center: center, radius: 800)
        request.pointOfInterestFilter = MKPointOfInterestFilter(including: kinds)
        guard let items = try? await MKLocalSearch(request: request).start().mapItems else { return [] }
        let here = CLLocation(latitude: center.latitude, longitude: center.longitude)
        return items
            .filter { ($0.name ?? "").isEmpty == false && VenueDetails.isSamePlace(name: name, city: "x", foundName: $0.name, foundCity: "x") == false }
            .map { Nearby(item: $0, meters: here.distance(from: CLLocation(latitude: $0.placemark.coordinate.latitude, longitude: $0.placemark.coordinate.longitude))) }
            .sorted { $0.meters < $1.meters }
    }
}

struct VenueLocationSection: View {
    @Environment(AppRouter.self) private var router
    @Environment(\.openURL) private var openURL
    let name: String
    /// "Morrison, CO"
    let place: String
    let venue: VenueInfo?
    let info: VenueVisitInfo?
    let coordinate: CLLocationCoordinate2D?

    var body: some View {
        let address = VenueDetails.addressLine(venue, info)
        if address != nil || !place.isEmpty {
            VStack(alignment: .leading, spacing: Space.x2) {
                SectionHeader("Location")
                VStack(alignment: .leading, spacing: Space.x3) {
                    if let coordinate {
                        Map(initialPosition: .region(MKCoordinateRegion(center: coordinate, latitudinalMeters: 900, longitudinalMeters: 900)),
                            interactionModes: [.pan, .zoom]) {
                            Marker(name, coordinate: coordinate).tint(Color.brand)
                        }
                        .mapStyle(.standard(pointsOfInterest: .including([.restaurant, .nightlife, .brewery, .cafe, .parking, .publicTransport])))
                        .frame(height: 220)
                        .clipShape(RoundedRectangle.brand(Radius.card))
                        .accessibilityLabel("Map of \(name)")
                    }
                    Label(address ?? place, systemImage: "mappin.and.ellipse")
                        .font(.jakarta(size: 14, relativeTo: .subheadline))
                        .foregroundStyle(Color.textSecondary)
                        .textSelection(.enabled)
                    HStack(spacing: Space.x2) {
                        if let url = VenueDetails.directionsURL(name: name, place: address ?? place) {
                            Button { openURL(url) } label: { Label("Directions", systemImage: "arrow.triangle.turn.up.right.diamond") }
                                .buttonStyle(.brandSecondary)
                                .accessibilityHint("Opens Maps")
                        }
                        if venue?.isVerified == true, let site = venue?.officialWebsite {
                            Button { router.show(site) } label: { Label("Website", systemImage: "arrow.up.forward.square") }
                                .buttonStyle(.brandSecondary)
                                .accessibilityHint("Opens \(site.host ?? "the venue's website")")
                        }
                    }
                    if let year = venue?.yearOpened {
                        Label("Opened \(year)", systemImage: "calendar")
                            .font(.jakarta(size: 14, relativeTo: .subheadline))
                            .foregroundStyle(Color.textSecondary)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .brandCard(radius: Radius.card)
            }
        }
    }
}

/// Doors, bags, parking and the rest, under who said it.
struct VenueVisitSection: View {
    @Environment(AppRouter.self) private var router
    let venue: VenueInfo?
    let info: VenueVisitInfo?

    var body: some View {
        let own = VenueDetails.fromVenue(venue)
        let theirs = VenueDetails.fromTicketmaster(info, venue: venue)
        if !own.isEmpty || !theirs.isEmpty {
            VStack(alignment: .leading, spacing: Space.x2) {
                SectionHeader("Before you go")
                VStack(alignment: .leading, spacing: Space.x4) {
                    if !own.isEmpty { group("From the venue", own) }
                    if !own.isEmpty && !theirs.isEmpty { Divider() }
                    if !theirs.isEmpty {
                        group("From Ticketmaster", theirs)
                        Text("Rules change, so check with the venue before you go.")
                            .font(.jakarta(size: 12, relativeTo: .caption))
                            .foregroundStyle(Color.textMuted)
                        if let link = info?.link {
                            Button("See it on Ticketmaster") { router.show(link) }.buttonStyle(.brandTertiary)
                        }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .brandCard(radius: Radius.card)
            }
        }
    }

    @ViewBuilder
    private func group(_ title: String, _ items: [VenueDetail]) -> some View {
        Text(title)
            .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
            .foregroundStyle(Color.textPrimary)
        ForEach(items) { d in
            VStack(alignment: .leading, spacing: 2) {
                Text(d.label)
                    .font(.jakarta(size: 12, relativeTo: .caption))
                    .foregroundStyle(Color.textMuted)
                Text(d.text)
                    .font(.jakarta(size: 14, relativeTo: .subheadline))
                    .foregroundStyle(Color.textSecondary)
            }
            .accessibilityElement(children: .combine)
        }
    }
}

/// Bars and restaurants around the venue, from Apple Maps. Nothing when it
/// finds none or can't be reached.
struct VenueNearbySection: View {
    let name: String
    let coordinate: CLLocationCoordinate2D
    @State private var bars: [VenuePlaces.Nearby] = []
    @State private var restaurants: [VenuePlaces.Nearby] = []
    @State private var showBars = true
    @State private var showAll = false
    private static let first = 5

    var body: some View {
        let list = showBars ? bars : restaurants
        VStack(alignment: .leading, spacing: Space.x2) {
            if !bars.isEmpty || !restaurants.isEmpty {
                SectionHeader("Nearby")
                if !bars.isEmpty && !restaurants.isEmpty {
                    HStack(spacing: Space.x2) {
                        Chip("Bars", state: showBars ? .selected : .unselected) { showBars = true; showAll = false }
                        Chip("Restaurants", state: showBars ? .unselected : .selected) { showBars = false; showAll = false }
                    }
                }
                VStack(spacing: 0) {
                    let shown = showAll ? list : Array(list.prefix(Self.first))
                    ForEach(shown) { place in
                        Button { place.item.openInMaps() } label: {
                            HStack(spacing: Space.x3) {
                                Text(place.item.name ?? "")
                                    .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                                    .foregroundStyle(Color.textPrimary)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                Text(place.distance)
                                    .font(.jakarta(size: 13, relativeTo: .footnote))
                                    .foregroundStyle(Color.textSecondary)
                                Image(systemName: "arrow.up.forward.square")
                                    .foregroundStyle(Color.textMuted)
                            }
                            .frame(minHeight: TouchTarget.minimum)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("\(place.item.name ?? ""), \(place.distance) from the venue")
                        .accessibilityHint("Opens Maps")
                        if place.id != shown.last?.id { Divider() }
                    }
                }
                .padding(.horizontal, Space.x4)
                .background(Color.surface, in: RoundedRectangle.brand(Radius.card))
                if !showAll, list.count > Self.first {
                    Button("Show all \(list.count)") { showAll = true }.buttonStyle(.brandTertiary)
                }
                Text("From Apple Maps. Distances are straight lines from the venue.")
                    .font(.jakarta(size: 12, relativeTo: .caption))
                    .foregroundStyle(Color.textMuted)
            }
        }
        .task(id: "\(coordinate.latitude),\(coordinate.longitude)") {
            bars = await VenuePlaces.nearby(coordinate, [.nightlife, .brewery, .winery], except: name)
            restaurants = await VenuePlaces.nearby(coordinate, [.restaurant, .cafe], except: name)
            showBars = !bars.isEmpty
        }
    }
}

/// The venue of a show you haven't been to yet (4.2.13): the venue page's
/// map, directions, visiting details and nearby places, on the show itself.
/// Nothing without a venue and a city.
struct ShowVenueSections: View {
    @Environment(SessionStore.self) private var session
    let name: String
    let place: ShowPlace
    @State private var venue: VenueInfo?
    @State private var visit: VenueVisitInfo?
    @State private var coordinate: CLLocationCoordinate2D?

    init(venue: String, city: String, state: String? = nil, country: String? = nil) {
        name = venue.trimmingCharacters(in: .whitespacesAndNewlines)
        place = ShowPlace(city: city, state: state, country: country)
    }

    var body: some View {
        if !name.isEmpty, !place.city.isEmpty {
            VStack(alignment: .leading, spacing: Space.x6) {
                VenueLocationSection(name: name, place: place.label, venue: venue, info: visit, coordinate: coordinate)
                VenueVisitSection(venue: venue, info: visit)
                if let coordinate { VenueNearbySection(name: name, coordinate: coordinate) }
            }
            .task(id: "\(session.user?.uid ?? "")|\(name)|\(place.label)") { await load() }
        }
    }

    /// Each part on its own: a failure leaves the address line and directions.
    private func load() async {
        (venue, visit, coordinate) = (nil, nil, nil)
        guard session.user != nil else { return }
        let state = place.state.isEmpty ? nil : place.state
        if let key = VenueNames.venueKey(name: name, city: place.city) { venue = try? await VenueService.venue(key) }
        visit = try? await VenueService.visitInfo(name: name, city: place.city, state: state,
                                                  country: place.country.isEmpty ? nil : place.country, api: session.api)
        guard !Task.isCancelled else { return }
        coordinate = await VenuePlaces.locate(name: name, city: place.city, state: state ?? visit?.state, info: visit)
    }
}
