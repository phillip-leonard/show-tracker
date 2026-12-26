import Core
import DesignSystem
import MapKit
import SwiftUI

// The venue page's practical part (4.2.8): the map, address and directions,
// what's nearby, and what to know before you go. Apple Maps draws the map and
// finds the places around it, from the venue's own coordinates: the app never
// asks where you are.

/// Asks Apple Maps about a venue. What to show for the answers is
/// `VenueMapState` and `VenueNearbyState` in Core.
@MainActor
enum VenuePlaces {
    /// Where the venue is: Ticketmaster's coordinates, else the place Apple
    /// Maps has under that name in that city, else the city.
    static func locate(name: String, city: String, state: String?, answer: VenueVisitAnswer?) async -> VenueMapState {
        if answer?.venue?.lat != nil, answer?.venue?.lng != nil { return .decide(answer: answer, search: .none) }
        return .decide(answer: answer, search: await search(name: name, city: city, state: state))
    }

    private static func search(name: String, city: String, state: String?) async -> VenueSearch {
        guard !name.isEmpty, !city.isEmpty else { return .none }
        for query in VenueDetails.searches(name: name, city: city, state: state) {
            let request = MKLocalSearch.Request()
            request.naturalLanguageQuery = query
            request.resultTypes = .pointOfInterest
            guard let items = await items(MKLocalSearch(request: request)) else { return .failed }
            if let match = items.first(where: {
                VenueDetails.isSamePlace(name: name, city: city, foundName: $0.name, foundCity: $0.placemark.locality)
            }) {
                return .found(GeoPoint(lat: match.placemark.coordinate.latitude, lng: match.placemark.coordinate.longitude))
            }
        }
        return .none
    }

    /// What a search found; nil when Apple Maps couldn't be reached. It
    /// reports finding nothing as an error of its own.
    private static func items(_ search: MKLocalSearch) async -> [MKMapItem]? {
        do {
            return try await search.start().mapItems
        } catch {
            return (error as? MKError)?.code == .placemarkNotFound ? [] : nil
        }
    }

    struct Nearby: Identifiable {
        let item: MKMapItem
        let meters: Double
        var id: String { "\(item.name ?? "")|\(item.placemark.coordinate.latitude)|\(item.placemark.coordinate.longitude)" }
        var distance: String {
            Measurement(value: meters, unit: UnitLength.meters).formatted(.measurement(width: .abbreviated, usage: .road))
        }
    }

    /// The nearest places of one kind within about a ten minute walk; nil
    /// when Apple Maps couldn't be reached.
    static func nearby(_ center: GeoPoint, _ kinds: [MKPointOfInterestCategory], except name: String) async -> [Nearby]? {
        let request = MKLocalPointsOfInterestRequest(center: center.coordinate, radius: 800)
        request.pointOfInterestFilter = MKPointOfInterestFilter(including: kinds)
        guard let items = await items(MKLocalSearch(request: request)) else { return nil }
        let here = CLLocation(latitude: center.lat, longitude: center.lng)
        return items
            .filter { ($0.name ?? "").isEmpty == false && VenueDetails.isSamePlace(name: name, city: "x", foundName: $0.name, foundCity: "x") == false }
            .map { Nearby(item: $0, meters: here.distance(from: CLLocation(latitude: $0.placemark.coordinate.latitude, longitude: $0.placemark.coordinate.longitude))) }
            .sorted { $0.meters < $1.meters }
    }
}

private extension GeoPoint {
    var coordinate: CLLocationCoordinate2D { CLLocationCoordinate2D(latitude: lat, longitude: lng) }
}

struct VenueLocationSection: View {
    @Environment(AppRouter.self) private var router
    @Environment(\.openURL) private var openURL
    let name: String
    /// "Morrison, CO"
    let place: String
    let venue: VenueInfo?
    let info: VenueVisitInfo?
    let map: VenueMapState
    var retry: () -> Void = {}
    private static let mapHeight: CGFloat = 220

    var body: some View {
        let address = VenueDetails.addressLine(venue, info)
        if address != nil || !place.isEmpty {
            VStack(alignment: .leading, spacing: Space.x2) {
                SectionHeader("Location")
                VStack(alignment: .leading, spacing: Space.x3) {
                    mapOrMessage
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

    @ViewBuilder private var mapOrMessage: some View {
        switch map {
        case .hidden:
            EmptyView()
        case .loading:
            ProgressView()
                .frame(maxWidth: .infinity)
                .frame(height: Self.mapHeight)
                .background(Color.surfaceHover, in: RoundedRectangle.brand(Radius.card))
                .accessibilityLabel("Loading the map")
        case .venue(let point):
            Map(initialPosition: .region(MKCoordinateRegion(center: point.coordinate, latitudinalMeters: 900, longitudinalMeters: 900)),
                interactionModes: [.pan, .zoom]) {
                Marker(name, coordinate: point.coordinate).tint(Color.brand)
            }
            .mapStyle(.standard(pointsOfInterest: .including([.restaurant, .nightlife, .brewery, .cafe, .parking, .publicTransport])))
            .frame(height: Self.mapHeight)
            .clipShape(RoundedRectangle.brand(Radius.card))
            .accessibilityLabel("Map of \(name)")
        case .city(let point):
            Map(initialPosition: .region(MKCoordinateRegion(center: point.coordinate, latitudinalMeters: 9000, longitudinalMeters: 9000)),
                interactionModes: [.pan, .zoom])
                .mapStyle(.standard(pointsOfInterest: .excludingAll))
                .frame(height: Self.mapHeight)
                .clipShape(RoundedRectangle.brand(Radius.card))
                .accessibilityLabel("Map of \(place)")
            message("We couldn't find the exact spot, so this is a map of \(place).")
        case .notFound:
            message("We couldn't find this venue on the map. Check its name and city, or use Directions.")
        case .unreachable:
            message("The map couldn't load. Check your connection.")
            Button("Try again", action: retry).buttonStyle(.brandTertiary)
        }
    }

    private func message(_ text: String) -> some View {
        Text(text)
            .font(.jakarta(size: 14, relativeTo: .subheadline))
            .foregroundStyle(Color.textSecondary)
            .fixedSize(horizontal: false, vertical: true)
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

/// Bars and restaurants around the venue, from Apple Maps, or a line saying
/// it found none or couldn't be reached.
struct VenueNearbySection: View {
    let name: String
    let center: GeoPoint
    @State private var bars: [VenuePlaces.Nearby] = []
    @State private var restaurants: [VenuePlaces.Nearby] = []
    @State private var state = VenueNearbyState.loading
    @State private var attempt = 0
    @State private var showBars = true
    @State private var showAll = false
    private static let first = 5

    private struct Search: Hashable { var center: GeoPoint; var attempt: Int }

    var body: some View {
        let list = showBars ? bars : restaurants
        VStack(alignment: .leading, spacing: Space.x2) {
            SectionHeader("Nearby")
            switch state {
            case .loading:
                LoadingState("Looking for bars and restaurants").brandCard(radius: Radius.card)
            case .nothing:
                message("Apple Maps has no bars or restaurants within a ten minute walk.")
            case .unreachable:
                message("Apple Maps couldn't be reached. Check your connection.") {
                    Button("Try again") { attempt += 1 }.buttonStyle(.brandTertiary)
                }
            case .places:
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
        .task(id: Search(center: center, attempt: attempt)) {
            state = .loading
            let foundBars = await VenuePlaces.nearby(center, [.nightlife, .brewery, .winery], except: name)
            let foundRestaurants = await VenuePlaces.nearby(center, [.restaurant, .cafe], except: name)
            guard !Task.isCancelled else { return }
            bars = foundBars ?? []
            restaurants = foundRestaurants ?? []
            showBars = !bars.isEmpty
            state = .decide(bars: foundBars?.count, restaurants: foundRestaurants?.count)
        }
    }

    private func message(_ text: String, @ViewBuilder action: () -> some View = { EmptyView() }) -> some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            Text(text)
                .font(.jakarta(size: 14, relativeTo: .subheadline))
                .foregroundStyle(Color.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
            action()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .brandCard(radius: Radius.card)
    }
}

/// The venue of a show you haven't been to yet (4.2.13): the map and
/// directions, what's nearby, then what to know before you go. It always
/// says why when there's no map (4.2.18).
struct ShowVenueSections: View {
    @Environment(SessionStore.self) private var session
    let name: String
    let place: ShowPlace
    /// Opens the show to add its city. Without it (someone else's listing)
    /// a missing city is only said.
    let addCity: (() -> Void)?
    @State private var venue: VenueInfo?
    @State private var visit: VenueVisitInfo?
    @State private var map = VenueMapState.loading
    @State private var attempt = 0

    init(venue: String, city: String, state: String? = nil, country: String? = nil, addCity: (() -> Void)? = nil) {
        name = venue.trimmingCharacters(in: .whitespacesAndNewlines)
        place = ShowPlace(city: city, state: state, country: country)
        self.addCity = addCity
    }

    var body: some View {
        if name.isEmpty {
            Notice(title: "No venue listed", text: "There's no map until the venue is known.", symbol: "map", tint: .textSecondary)
        } else if place.city.isEmpty {
            if let addCity {
                Notice(title: "No map yet", text: "Add the city to see the map and what's nearby.", symbol: "map", tint: .brand,
                       action: ("Add city", addCity))
            } else {
                Notice(title: "No city listed", text: "There's no map until the city is known.", symbol: "map", tint: .textSecondary)
            }
        } else {
            VStack(alignment: .leading, spacing: Space.x6) {
                VenueLocationSection(name: name, place: place.label, venue: venue, info: visit, map: map) { attempt += 1 }
                if let center = map.nearbyCenter { VenueNearbySection(name: name, center: center) }
                VenueVisitSection(venue: venue, info: visit)
            }
            .task(id: "\(session.user?.uid ?? "")|\(name)|\(place.label)|\(attempt)") { await load() }
        }
    }

    /// Each part on its own: a failure leaves the address line and directions.
    private func load() async {
        (venue, visit, map) = (nil, nil, .loading)
        guard session.user != nil else { return }
        let state = place.state.isEmpty ? nil : place.state
        let country = place.country.isEmpty ? nil : place.country
        let (name, city, api) = (self.name, place.city, session.api)
        async let own = Self.venue(name: name, city: city)
        let answer = try? await VenueService.visitInfo(name: name, city: city, state: state, country: country, api: api)
        guard !Task.isCancelled else { return }
        visit = answer?.venue
        let found = await VenuePlaces.locate(name: name, city: city, state: state ?? visit?.state, answer: answer)
        guard !Task.isCancelled else { return }
        map = found
        venue = await own
    }

    private static func venue(name: String, city: String) async -> VenueInfo? {
        guard let key = VenueNames.venueKey(name: name, city: city) else { return nil }
        return try? await VenueService.venue(key)
    }
}
