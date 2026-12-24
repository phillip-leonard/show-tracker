import Core
import DesignSystem
@preconcurrency import MapKit
import SwiftUI

/// Your show map (4.2.11): `/stats/map`, from Stats. The server places the
/// shows (`userStats.places`); this draws them. Only you can see it, and it
/// never asks where you are. Any country, state, city or venue you pick, on the
/// map or in the list, shows every show there (4.2.12). The list under the map has every place too, for
/// VoiceOver and for when the map can't load.
struct ShowMapScreen: View {
    @Environment(ShowsStore.self) private var store
    @State private var period: StatsPeriod = .allTime
    @State private var selected: ShowMap.Selection?
    @State private var venue: String?
    @State private var venuePins: [PlacesMap.VenuePin] = []
    @State private var answered: Set<String> = []
    @State private var load = ShowMapLoad()

    var body: some View {
        content
            .navigationTitle("Your show map")
            .navigationBarTitleDisplayMode(.inline)
            .onAppear { load.start() }
            // Whenever that becomes true: a link can open this before the numbers are here.
            .onChange(of: needsPlaces, initial: true) { _, needs in if needs { ask() } }
            .onChange(of: Connectivity.shared.isOnline) { _, online in if online { retry() } }
    }

    /// The server's numbers are here, and the map isn't in them.
    private var needsPlaces: Bool {
        store.statsLoaded && !store.statsFromCache && !store.shows.isEmpty && store.stats?.places?.hasShows != true
    }

    private func ask() {
        guard Connectivity.shared.isOnline else { return }
        load.ask { try await store.recomputeStats() }
    }

    private func retry() {
        load.retry()
        if needsPlaces { ask() }
    }

    @ViewBuilder private var content: some View {
        switch load.phase(places: store.stats?.places, showsLoaded: store.showsLoaded, hasShows: !store.shows.isEmpty,
                          online: Connectivity.shared.isOnline) {
        case .map(let map):
            list(map)
        case .noShows:
            EmptyState("No shows yet", systemImage: "map", message: "Add the shows you've been to and they appear here on a map.")
        case .offline:
            EmptyState("You're offline", systemImage: "wifi.slash", message: "Your map loads the next time you're online.")
        case .failed:
            EmptyState("Couldn't load your map", systemImage: "map", message: "Your shows are safe. Check your connection and try again.",
                       actionTitle: "Try again") { retry() }
        case .placing:
            LoadingState("Placing your shows")
        }
    }

    private func list(_ map: ShowMap) -> some View {
        let year = period.year.flatMap { map.years.contains($0) ? $0 : nil }
        let cities = map.cities(in: year)
        let counts = ShowMap.counts(cities)
        let place = ShowMap.place(selected, in: cities)
        let shows = place.map { self.shows(in: $0, year: year) } ?? []
        let venues = ShowMap.venues(shows)
        return ScrollViewReader { reader in
            List {
                if map.years.count > 1 {
                    Section { PeriodPicker(years: map.years, period: $period) }
                        .listRowInsets(EdgeInsets())
                        .listRowBackground(Color.clear)
                }
                Section {
                    StatGrid([.count(counts.cities, one: "city", many: "cities"),
                              .count(counts.states, one: "state", many: "states"),
                              .count(counts.countries, one: "country", many: "countries")])
                        .listRowInsets(EdgeInsets())
                        .listRowBackground(Color.clear)
                }
                if !cities.isEmpty {
                    Section {
                        PlacesMap(cities: cities, place: place, venues: venuePins, selected: $selected, venue: $venue)
                            .frame(height: 380)
                            .clipShape(RoundedRectangle.brand(Radius.card))
                            .listRowInsets(EdgeInsets())
                            .listRowBackground(Color.clear)
                            .id("map")
                    } footer: {
                        SectionFooter {
                            Text("Only you can see your map. States are US states. City locations from GeoNames (CC BY 4.0).")
                        }
                    }
                }
                if let place { placeShows(place, shows: shows, venues: venues) }
                if map.unplacedShows > 0 { unplaced(map) }
                ForEach(ShowMap.grouped(cities)) { country in
                    Section {
                        ForEach(country.states) { group in
                            if group.cities.count > 1, !group.state.isEmpty {
                                let count = group.cities.reduce(0) { $0 + $1.shows }
                                Button { pick(.state(group.state, country: country.code)) } label: {
                                    BrandRow("All of \(group.state)", count: count).contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                                .accessibilityLabel("All of \(group.state), \(count) shows")
                                .accessibilityHint("Shows it on the map with your shows there")
                            }
                            ForEach(group.cities) { place in
                                Button { pick(.city(place.id)) } label: {
                                    BrandRow(place.name, subtitle: place.state, count: place.shows)
                                        .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                                .accessibilityLabel("\(place.label), \(place.shows == 1 ? "1 show" : "\(place.shows) shows")")
                                .accessibilityHint("Shows it on the map with your shows there")
                            }
                        }
                    } header: {
                        SectionHeader(country.name, actionTitle: "All shows") { pick(.country(country.code)) }
                    }
                    .brandRow()
                }
            }
            .onChange(of: selected) { _, now in
                venue = nil
                if now != nil { withAnimation { reader.scrollTo("map", anchor: .top) } }
            }
            .listSectionSpacing(Space.x3)
            .refreshable { await store.refresh() }
            .task(id: PinsFor(selection: selected, year: year)) { await placeVenues(selected, venues: venues) }
        }
    }

    private struct PinsFor: Hashable { var selection: ShowMap.Selection?; var year: String? }

    private func pick(_ place: ShowMap.Selection) { selected = place }

    private func shows(in place: ShowMap.Place, year: String?) -> [Show] {
        let ids = place.ids
        return StatsLists.shows(store.shows, in: year.map(StatsPeriod.year) ?? .allTime)
            .filter { ids.contains($0.id) }
            .sorted { ShowDate.areInIncreasingOrder($1.date, $0.date) }
    }

    /// A picked city's venues, where Apple Maps is sure of them. The others
    /// are still in the list under the map.
    private func placeVenues(_ selection: ShowMap.Selection?, venues: [ShowMap.Venue]) async {
        venuePins = []
        guard case .city = selection else { return }
        var found: [PlacesMap.VenuePin] = []
        for venue in venues.prefix(10) {
            guard let at = await VenuePlaces.locate(name: venue.name, city: venue.city, state: venue.state, info: nil) else { continue }
            found.append(PlacesMap.VenuePin(id: venue.id, name: venue.name, latitude: at.latitude, longitude: at.longitude))
        }
        if !Task.isCancelled { venuePins = found }
    }

    @ViewBuilder private func placeShows(_ place: ShowMap.Place, shows: [Show], venues: [ShowMap.Venue]) -> some View {
        let picked = venues.first { $0.id == venue }
        let shown = picked == nil ? shows : shows.filter { StatsKeys.venueKey(venue: $0.venue, city: $0.city) == picked?.id }
        Section {
            if venues.count > 1 {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: Space.x2) {
                        ForEach(venues) { item in
                            Chip("\(item.name) · \(item.shows)", state: item.id == venue ? .selected : .unselected) {
                                venue = item.id == venue ? nil : item.id
                            }
                        }
                    }
                }
            }
            if let one = picked ?? (venues.count == 1 ? venues.first : nil), let key = VenueNames.venueKey(name: one.name, city: one.city) {
                NavigationLink(value: AppRoute.venue(key: key)) { BrandRow(one.name, subtitle: "Venue page", systemImage: "building.2") }
            }
        } header: {
            SectionHeader(picked?.name ?? place.label, count: shown.count == 1 ? "1 show" : "\(shown.count) shows",
                          actionTitle: "Close") { selected = nil }
        }
        .brandRow()
        let today = ShowDate.today()
        // A row's date has no year, so the header says it.
        let byYear = Dictionary(grouping: shown) { ShowDate.year($0.date) }
        ForEach(byYear.keys.sorted(by: >), id: \.self) { year in
            Section {
                ForEach(byYear[year] ?? []) { show in
                    NavigationLink(value: AppRoute.show(id: show.id)) { ShowRow(show: show, today: today) }
                }
            } header: {
                SectionHeader(year.isEmpty ? "No date" : year)
            }
            .brandRow()
        }
    }

    private func unplaced(_ map: ShowMap) -> some View {
        Section {
            DisclosureGroup {
                ForEach(map.unplaced) { entry in
                    VStack(alignment: .leading, spacing: Space.x2) {
                        Text([entry.venue, entry.city, entry.state].compactMap { $0 }.joined(separator: ", ").nonEmpty
                             ?? store.shows.first { $0.id == entry.ids.first }?.artist ?? "A show")
                            .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                            .foregroundStyle(Color.textPrimary)
                        Text(answered.contains(entry.id) ? "Saved. It moves onto the map in a moment." : entry.explanation)
                            .font(.brand(.footnote))
                            .foregroundStyle(Color.textSecondary)
                        if !entry.options.isEmpty, !answered.contains(entry.id) {
                            ScrollView(.horizontal, showsIndicators: false) {
                                HStack(spacing: Space.x2) {
                                    ForEach(entry.options, id: \.self) { option in
                                        Chip(option.label) {
                                            store.setPlace(showIds: entry.ids, option)
                                            answered.insert(entry.id)
                                        }
                                        .accessibilityHint("Saves this place on \(entry.ids.count == 1 ? "the show" : "\(entry.ids.count) shows")")
                                    }
                                }
                            }
                        }
                        if let id = entry.ids.first {
                            NavigationLink("Open the show", value: AppRoute.show(id: id))
                                .font(.brand(.footnote))
                                .frame(minHeight: 44)
                        }
                    }
                    .padding(.vertical, Space.x1)
                }
            } label: {
                Text(map.unplacedShows == 1 ? "1 show isn't on the map" : "\(map.unplacedShows) shows aren't on the map")
                    .foregroundStyle(Color.textPrimary)
            }
        } footer: {
            SectionFooter {
                if let problem = store.writeProblem { Text(problem).foregroundStyle(Color.danger) }
            }
        }
        .brandRow()
    }
}

private extension String {
    var nonEmpty: String? { isEmpty ? nil : self }
}

/// MapKit's own map view, for its clustering: SwiftUI's `Map` has none.
/// A numbered circle per city, bigger and hotter with more shows; close ones
/// join into one until you zoom in.
struct PlacesMap: UIViewRepresentable {
    struct VenuePin: Hashable {
        var id: String
        var name: String
        var latitude: Double
        var longitude: Double
        var coordinate: CLLocationCoordinate2D { CLLocationCoordinate2D(latitude: latitude, longitude: longitude) }
    }

    let cities: [ShowMap.City]
    /// What's picked: the map shows all of it.
    let place: ShowMap.Place?
    /// The picked city's venues.
    let venues: [VenuePin]
    @Binding var selected: ShowMap.Selection?
    @Binding var venue: String?

    private var selectedCity: String? {
        if case .city(let id) = selected { id } else { nil }
    }

    final class Pin: NSObject, MKAnnotation {
        let city: ShowMap.City
        let heat: Double
        init(_ city: ShowMap.City, heat: Double) { self.city = city; self.heat = heat }
        var coordinate: CLLocationCoordinate2D { CLLocationCoordinate2D(latitude: city.lat, longitude: city.lng) }
        var title: String? { city.label }
        var subtitle: String? { city.shows == 1 ? "1 show" : "\(city.shows) shows" }
    }

    final class VenueAnnotation: NSObject, MKAnnotation {
        let pin: VenuePin
        init(_ pin: VenuePin) { self.pin = pin }
        var coordinate: CLLocationCoordinate2D { pin.coordinate }
        var title: String? { pin.name }
    }

    final class PinView: MKAnnotationView {
        private let count = UILabel()

        override init(annotation: (any MKAnnotation)?, reuseIdentifier: String?) {
            super.init(annotation: annotation, reuseIdentifier: reuseIdentifier)
            count.textAlignment = .center
            count.textColor = .black
            addSubview(count)
            layer.borderColor = UIColor.white.withAlphaComponent(0.7).cgColor
            layer.borderWidth = 1
            canShowCallout = false
            collisionMode = .circle
        }

        @available(*, unavailable) required init?(coder: NSCoder) { fatalError("not from a nib") }

        func show(_ shows: Int, heat: Double, label: String) {
            let size = min(64, 26 + 6 * Double(max(shows, 1)).squareRoot())
            bounds = CGRect(x: 0, y: 0, width: size, height: size)
            layer.cornerRadius = size / 2
            backgroundColor = UIColor(hue: (48 - 48 * heat) / 360, saturation: 0.9, brightness: 0.97, alpha: 0.88)
            count.frame = bounds
            count.font = .jakarta(size: 13, weight: .bold, fixedWidthDigits: true)
            count.text = shows.formatted()
            accessibilityLabel = label
        }

        override func setSelected(_ selected: Bool, animated: Bool) {
            super.setSelected(selected, animated: animated)
            layer.borderWidth = selected ? 3 : 1
        }

        /// The circle can be under 44 points; what you can tap isn't.
        override func point(inside point: CGPoint, with event: UIEvent?) -> Bool {
            let grow = min(0, (bounds.width - 44) / 2)
            return bounds.insetBy(dx: grow, dy: grow).contains(point)
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> MKMapView {
        let map = MKMapView()
        map.delegate = context.coordinator
        map.overrideUserInterfaceStyle = .dark
        let style = MKStandardMapConfiguration(elevationStyle: .flat, emphasisStyle: .default)
        style.pointOfInterestFilter = .excludingAll
        map.preferredConfiguration = style
        map.isRotateEnabled = false
        map.isPitchEnabled = false
        map.register(PinView.self, forAnnotationViewWithReuseIdentifier: "pin")
        map.register(MKMarkerAnnotationView.self, forAnnotationViewWithReuseIdentifier: "venue")
        map.accessibilityLabel = "Map of the cities where you've seen shows. The same places are listed below."
        return map
    }

    func updateUIView(_ map: MKMapView, context: Context) {
        context.coordinator.parent = self
        if context.coordinator.shown != cities {
            context.coordinator.shown = cities
            map.removeAnnotations(map.annotations)
            let most = cities.map(\.shows).max() ?? 1
            let pins = cities.map { Pin($0, heat: ShowMap.heat(shows: $0.shows, most: most)) }
            map.addAnnotations(pins)
            context.coordinator.placed = nil
            context.coordinator.venues = []
            context.coordinator.fit = Self.rect(cities.map(Self.point), meters: 60_000)
            context.coordinator.fitNow(map, animated: false)
        }
        if context.coordinator.venues != venues {
            context.coordinator.venues = venues
            map.removeAnnotations(map.annotations.filter { $0 is VenueAnnotation })
            map.addAnnotations(venues.map(VenueAnnotation.init))
            if !venues.isEmpty { show(venues.map(\.coordinate), meters: 6_000, on: map, context) }
        }
        if context.coordinator.placed != selected {
            context.coordinator.placed = selected
            show((place?.cities ?? cities).map(Self.point), meters: selectedCity == nil ? 100_000 : 30_000, on: map, context)
        }
        let wanted = map.annotations.first {
            if let venue { return ($0 as? VenueAnnotation)?.pin.id == venue }
            return selectedCity != nil && ($0 as? Pin)?.city.id == selectedCity
        }
        let current = map.selectedAnnotations.first
        if wanted !== current {
            if let wanted {
                if wanted is VenueAnnotation { show([wanted.coordinate], meters: 2_500, on: map, context) }
                map.selectAnnotation(wanted, animated: true)
            } else if let current {
                map.deselectAnnotation(current, animated: false)
            }
        }
    }

    private static func point(_ city: ShowMap.City) -> CLLocationCoordinate2D {
        CLLocationCoordinate2D(latitude: city.lat, longitude: city.lng)
    }

    private func show(_ points: [CLLocationCoordinate2D], meters: Double, on map: MKMapView, _ context: Context) {
        context.coordinator.fit = Self.rect(points, meters: meters)
        context.coordinator.fitNow(map, animated: !UIAccessibility.isReduceMotionEnabled)
    }

    /// Around every point, never less than `meters` across.
    static func rect(_ points: [CLLocationCoordinate2D], meters: Double) -> MKMapRect {
        let rect = points.reduce(MKMapRect.null) { $0.union(MKMapRect(origin: MKMapPoint($1), size: MKMapSize(width: 0, height: 0))) }
        guard let first = points.first else { return .world }
        let least = meters * MKMapPointsPerMeterAtLatitude(first.latitude)
        return rect.insetBy(dx: min(0, (rect.width - least) / 2), dy: min(0, (rect.height - least) / 2))
    }

    @MainActor final class Coordinator: NSObject, MKMapViewDelegate {
        static let padding = UIEdgeInsets(top: 44, left: 44, bottom: 44, right: 44)
        var parent: PlacesMap
        var shown: [ShowMap.City] = []
        var venues: [VenuePin] = []
        private var drawn = false
        /// The selection the map last moved to.
        var placed: ShowMap.Selection?
        /// What to fit once the view has a size: set before layout, the
        /// first fit has nothing to fit into.
        var fit: MKMapRect?

        init(_ parent: PlacesMap) { self.parent = parent }

        func mapViewDidFinishLoadingMap(_ map: MKMapView) {
            fitNow(map, animated: false)
            // Pins added before the map had a size can stay undrawn until it moves.
            guard !drawn else { return }
            drawn = true
            let pins = map.annotations.filter { $0 is Pin }
            map.removeAnnotations(pins)
            map.addAnnotations(pins)
        }
        func mapView(_ map: MKMapView, regionDidChangeAnimated animated: Bool) { if !animated { fitNow(map, animated: false) } }

        func fitNow(_ map: MKMapView, animated: Bool) {
            guard let rect = fit, map.bounds.width > 0 else { return }
            fit = nil
            map.setVisibleMapRect(rect, edgePadding: Self.padding, animated: animated)
        }

        func mapView(_ map: MKMapView, viewFor annotation: any MKAnnotation) -> MKAnnotationView? {
            if let venue = annotation as? VenueAnnotation {
                let view = map.dequeueReusableAnnotationView(withIdentifier: "venue", for: annotation) as? MKMarkerAnnotationView
                view?.markerTintColor = UIColor(Color.brand)
                view?.glyphImage = UIImage(systemName: "music.note")
                view?.displayPriority = .required
                view?.accessibilityLabel = "\(venue.pin.name), shows your shows there"
                return view
            }
            guard let view = map.dequeueReusableAnnotationView(withIdentifier: "pin", for: annotation) as? PinView else { return nil }
            if let cluster = annotation as? MKClusterAnnotation {
                let pins = cluster.memberAnnotations.compactMap { $0 as? Pin }
                let shows = pins.reduce(0) { $0 + $1.city.shows }
                view.clusteringIdentifier = nil
                view.show(shows, heat: pins.map(\.heat).max() ?? 0, label: "\(pins.count) cities, \(shows) shows. Zooms in.")
            } else if let pin = annotation as? Pin {
                view.clusteringIdentifier = "city"
                view.show(pin.city.shows, heat: pin.heat, label: "\(pin.city.label), \(pin.subtitle ?? "")")
            }
            return view
        }

        func mapView(_ map: MKMapView, didSelect annotation: any MKAnnotation) {
            if let cluster = annotation as? MKClusterAnnotation {
                map.deselectAnnotation(cluster, animated: false)
                map.showAnnotations(cluster.memberAnnotations, animated: true)
            } else if let pin = annotation as? VenueAnnotation {
                if parent.venue != pin.pin.id { parent.venue = pin.pin.id }
            } else if let pin = annotation as? Pin, parent.selected != .city(pin.city.id) {
                parent.selected = .city(pin.city.id)
            }
        }

    }
}
