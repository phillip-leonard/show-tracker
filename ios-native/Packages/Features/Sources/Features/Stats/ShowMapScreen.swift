import Core
import DesignSystem
@preconcurrency import MapKit
import SwiftUI

/// Your show map (4.2.11): `/stats/map`, from Stats. The server places the
/// shows (`userStats.places`); this draws them. Only you can see it, and it
/// never asks where you are. Any country, state, city or venue you pick, on the
/// map or in the list, shows every show there (4.2.12). Zoomed in to a city, it
/// shows your venues (4.2.22). The list under the map has every place too, for
/// VoiceOver and for when the map can't load.
struct ShowMapScreen: View {
    @Environment(ShowsStore.self) private var store
    @State private var period: StatsPeriod = .allTime
    @State private var selected: ShowMap.Selection?
    @State private var venue: String?
    @State private var states = StateFinder()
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
                        .statGridRow()
                }
                if !cities.isEmpty {
                    Section {
                        CityMap(cities: cities, place: place, shows: StatsLists.shows(store.shows, in: year.map(StatsPeriod.year) ?? .allTime),
                                selected: $selected, venue: $venue)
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
                if now != nil { withAnimation { reader.scrollTo("map", anchor: .top) } }
            }
            .listSectionSpacing(Space.x3)
            .refreshable { await store.refresh() }
        }
    }

    private func pick(_ place: ShowMap.Selection?) {
        selected = place
        venue = nil
    }

    private func shows(in place: ShowMap.Place, year: String?) -> [Show] {
        let ids = place.ids
        return StatsLists.shows(store.shows, in: year.map(StatsPeriod.year) ?? .allTime)
            .filter { ids.contains($0.id) }
            .sorted { ShowDate.areInIncreasingOrder($1.date, $0.date) }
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
                          actionTitle: "Close") { pick(nil) }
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
                FindStatesView(finder: states, entries: StateFinder.findable(map.unplaced, except: answered)) { found in
                    store.setPlace(showIds: found.entry.ids, found.option)
                    answered.insert(found.id)
                }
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

private extension MKAnnotationView {
    var isDrawn: Bool { !isHidden && alpha > 0.01 && layer.opacity > 0.01 }
}

private extension String {
    var nonEmpty: String? { isEmpty ? nil : self }
}

/// Looks up the unclear cities, shows what it found, and saves it when you say so.
private struct FindStatesView: View {
    @Environment(ShowsStore.self) private var store
    let finder: StateFinder
    let entries: [ShowMap.Unplaced]
    let save: (StateFinder.Found) -> Void

    var body: some View {
        if !entries.isEmpty || finder.phase != .idle {
            VStack(alignment: .leading, spacing: Space.x3) { content }
                .padding(.vertical, Space.x2)
        }
    }

    @ViewBuilder private var content: some View {
        switch finder.phase {
        case .idle:
            note("We can look up the state for \(entries.count == 1 ? "this venue" : "\(entries.count) venues") on setlist.fm and Ticketmaster. You see what we found before anything is saved.")
            Button("Find these for me") { Task { await finder.look(entries) { try await store.findStates($0) } } }
                .buttonStyle(.brandPrimary)
        case .looking(let done, let total):
            HStack(spacing: Space.x2) {
                ProgressView()
                note("Looking up \(total == 1 ? "1 venue" : "\(total) venues"): \(done) done")
            }
            .accessibilityElement(children: .combine)
        case .found:
            Text(finder.found.isEmpty ? "We couldn't tell for any of these. Pick the place yourself below." : "Found \(count(finder.shows)). Check them before you save.")
                .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                .foregroundStyle(Color.textPrimary)
            if let problem = finder.problem {
                Text(problem).font(.brand(.footnote)).foregroundStyle(Color.danger)
            }
            ForEach(finder.found) { item in
                VStack(alignment: .leading, spacing: 2) {
                    Text([item.entry.venue, item.entry.city, item.option.label].compactMap { $0 }.joined(separator: ", "))
                        .font(.brand(.footnote))
                        .foregroundStyle(Color.textPrimary)
                    note([count(item.entry.ids.count), item.sourceName.map { "from \($0)" }].compactMap { $0 }.joined(separator: " · "))
                }
                .accessibilityElement(children: .combine)
            }
            if !finder.found.isEmpty {
                Button(finder.shows == 1 ? "Save 1 show" : "Save all \(finder.shows) shows") { finder.saveAll(save) }
                    .buttonStyle(.brandPrimary)
            }
            Button(finder.found.isEmpty ? "Close" : "Don't save") { finder.close() }
                .buttonStyle(.brandSecondary)
        case .saved(let shows):
            note("Saved \(count(shows)). They move onto the map in a moment.")
        }
    }

    private func count(_ shows: Int) -> String { shows == 1 ? "1 show" : "\(shows) shows" }

    private func note(_ text: String) -> some View {
        Text(text).font(.brand(.footnote)).foregroundStyle(Color.textSecondary)
    }
}

/// The map, and which cities on it are close enough to be venues. Its own
/// view, so a venue found redraws the map and not the list.
private struct CityMap: View {
    let cities: [ShowMap.City]
    let place: ShowMap.Place?
    /// The shows of the year on the map.
    let shows: [Show]
    @Binding var selected: ShowMap.Selection?
    @Binding var venue: String?
    /// `City.id`s, the middle of the map first.
    @State private var near: [String] = []

    /// Kept while the app is open, so coming back asks Apple Maps nothing.
    private static let finder = VenuePinFinder {
        await VenuePlaces.search(name: $0.name, city: $0.city, state: $0.state)
    }

    private struct Wanted: Hashable { var near: [String]; var shows: Int; var online: Bool }

    var body: some View {
        let close = near.compactMap { id in cities.first { $0.id == id } }
        let venues = ShowMap.venues(of: close, shows: shows)
        let split = ShowMap.split(cities, venues: venues, at: Self.finder.points)
        let picked = close.first { selected == .city($0.id) }
        PlacesMap(cities: cities, circles: split.circles, place: place, venues: split.pins,
                  settled: picked.map { Self.finder.isDone($0, venues[$0.id] ?? []) } ?? false,
                  selected: $selected, venue: $venue) { view in
            let now = ShowMap.citiesUpClose(cities, in: view).map(\.id)
            if now != near { near = now }
        }
        .task(id: Wanted(near: near, shows: shows.count, online: Connectivity.shared.isOnline)) {
            await Self.finder.find(close, venues: venues)
        }
    }
}

/// MapKit's own map view, for its clustering: SwiftUI's `Map` has none.
/// A numbered circle per city, bigger and hotter with more shows; close ones
/// join into one until you zoom in, and up close a city becomes its venues.
struct PlacesMap: UIViewRepresentable {
    /// Every city: what the map fits.
    let cities: [ShowMap.City]
    /// The ones still drawn as a circle, with the shows their venues' pins don't have.
    let circles: [ShowMap.City]
    /// What's picked: the map shows all of it.
    let place: ShowMap.Place?
    /// The venues up close.
    let venues: [ShowMap.VenuePin]
    /// Every venue of the picked city has been looked up.
    let settled: Bool
    @Binding var selected: ShowMap.Selection?
    @Binding var venue: String?
    let moved: (ShowMap.Viewport) -> Void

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
        let pin: ShowMap.VenuePin
        let heat: Double
        init(_ pin: ShowMap.VenuePin, heat: Double) { self.pin = pin; self.heat = heat }
        var coordinate: CLLocationCoordinate2D { CLLocationCoordinate2D(latitude: pin.at.lat, longitude: pin.at.lng) }
        var title: String? { pin.name }
    }

    final class PinView: MKAnnotationView {
        private let count = UILabel()

        override init(annotation: (any MKAnnotation)?, reuseIdentifier: String?) {
            super.init(annotation: annotation, reuseIdentifier: reuseIdentifier)
            count.textAlignment = .center
            count.textColor = .black
            count.isAccessibilityElement = false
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

        /// MapKit keeps a circle that has split, faded out. VoiceOver shouldn't read it.
        override var isAccessibilityElement: Bool {
            get { isDrawn }
            set {}
        }

        /// The circle can be under 44 points; what you can tap isn't.
        override func point(inside point: CGPoint, with event: UIEvent?) -> Bool {
            let grow = min(0, (bounds.width - 44) / 2)
            return bounds.insetBy(dx: grow, dy: grow).contains(point)
        }
    }

    /// A venue inside a circle isn't drawn either.
    final class VenueView: MKMarkerAnnotationView {
        override var isAccessibilityElement: Bool {
            get { isDrawn }
            set {}
        }
    }

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> MKMapView {
        let map = MKMapView()
        map.delegate = context.coordinator
        let style = MKStandardMapConfiguration(elevationStyle: .flat, emphasisStyle: .default)
        style.pointOfInterestFilter = .excludingAll
        map.preferredConfiguration = style
        map.isRotateEnabled = false
        map.isPitchEnabled = false
        map.register(PinView.self, forAnnotationViewWithReuseIdentifier: "pin")
        map.register(VenueView.self, forAnnotationViewWithReuseIdentifier: "venue")
        map.accessibilityLabel = "Map of the cities where you've seen shows, and their venues when you zoom in. The same places are listed below."
        return map
    }

    func updateUIView(_ map: MKMapView, context: Context) {
        context.coordinator.parent = self
        let most = cities.map(\.shows).max() ?? 1
        if context.coordinator.shown != cities {
            context.coordinator.shown = cities
            context.coordinator.placed = nil
            context.coordinator.fit = Self.rect(cities.map(Self.point), meters: 60_000)
            context.coordinator.fitNow(map, animated: false)
        }
        let old = map.annotations
        let circles = Set(circles), pins = Set(venues)
        let stale = old.filter { ($0 as? Pin).map { !circles.contains($0.city) } ?? ($0 as? VenueAnnotation).map { !pins.contains($0.pin) } ?? false }
        if !stale.isEmpty { map.removeAnnotations(stale) }
        let drawn = Set(old.compactMap { ($0 as? Pin)?.city }), pinned = Set(old.compactMap { ($0 as? VenueAnnotation)?.pin })
        map.addAnnotations(circles.subtracting(drawn).map { Pin($0, heat: ShowMap.heat(shows: $0.shows, most: most)) })
        map.addAnnotations(pins.subtracting(pinned).map { VenueAnnotation($0, heat: ShowMap.heat(shows: $0.shows, most: most)) })

        let wanted = map.annotations.first {
            if let venue {
                guard let pin = ($0 as? VenueAnnotation)?.pin else { return false }
                return pin.venue == venue && (selectedCity == nil || pin.cityID == selectedCity)
            }
            return selectedCity != nil && ($0 as? Pin)?.city.id == selectedCity
        }
        // A venue goes straight to its pin, once: zooming away from it stays away.
        let goTo = venue != context.coordinator.placedVenue ? wanted as? VenueAnnotation : nil
        if context.coordinator.placed != selected {
            context.coordinator.placed = selected
            context.coordinator.follow = goTo == nil && selectedCity != nil
            if goTo == nil {
                show((place?.cities ?? cities).map(Self.point), meters: selectedCity == nil ? 100_000 : 30_000, on: map, context)
            }
        }
        if let goTo {
            context.coordinator.follow = false
            show([goTo.coordinate], meters: 2_500, on: map, context)
        }
        if goTo != nil || venue == nil { context.coordinator.placedVenue = venue }
        // The picked city's venues are all in: close in on them, unless you've moved the map.
        if settled, context.coordinator.follow {
            context.coordinator.follow = false
            let points = venues.filter { $0.cityID == selectedCity }.map { CLLocationCoordinate2D(latitude: $0.at.lat, longitude: $0.at.lng) }
            if !points.isEmpty { show(points, meters: 6_000, on: map, context) }
        }
        for case let pin as VenueAnnotation in map.annotations {
            map.view(for: pin)?.clusteringIdentifier = pin === wanted ? nil : "place"
        }
        let current = map.selectedAnnotations.first
        if wanted !== current {
            if let wanted {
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
        private var drawn = false
        /// The selection the map last moved to, and the venue.
        var placed: ShowMap.Selection?
        var placedVenue: String?
        /// Close in on the picked city's venues once they're found.
        var follow = false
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
        func mapView(_ map: MKMapView, regionWillChangeAnimated animated: Bool) {
            let touched = map.subviews.first?.gestureRecognizers?.contains { [.began, .changed, .ended].contains($0.state) }
            if touched == true { follow = false }
        }

        func mapView(_ map: MKMapView, regionDidChangeAnimated animated: Bool) {
            if !animated { fitNow(map, animated: false) }
            guard map.bounds.width > 0 else { return }
            let rect = map.visibleMapRect, center = map.centerCoordinate
            let meters = MKMetersPerMapPointAtLatitude(center.latitude)
            let view = ShowMap.Viewport(center: GeoPoint(lat: center.latitude, lng: center.longitude),
                                        width: rect.width * meters, height: rect.height * meters)
            // This can be called while SwiftUI is updating the map.
            Task { [weak self] in self?.parent.moved(view) }
        }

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
                view?.clusteringIdentifier = parent.venue == venue.pin.venue ? nil : "place"
                view?.accessibilityLabel = "\(venue.pin.name), \(venue.pin.shows == 1 ? "1 show" : "\(venue.pin.shows) shows")"
                return view
            }
            guard let view = map.dequeueReusableAnnotationView(withIdentifier: "pin", for: annotation) as? PinView else { return nil }
            if let cluster = annotation as? MKClusterAnnotation {
                let pins = cluster.memberAnnotations.compactMap { $0 as? Pin }
                let venues = cluster.memberAnnotations.compactMap { $0 as? VenueAnnotation }
                let shows = pins.reduce(0) { $0 + $1.city.shows } + venues.reduce(0) { $0 + $1.pin.shows }
                let places = venues.isEmpty ? "\(pins.count) cities" : pins.isEmpty ? "\(venues.count) venues" : "\(pins.count + venues.count) places"
                view.clusteringIdentifier = nil
                view.show(shows, heat: (pins.map(\.heat) + venues.map(\.heat)).max() ?? 0,
                          label: "\(places), \(shows) shows. Zooms in.")
            } else if let pin = annotation as? Pin {
                // The venues' own: a city's leftover shows join them until there's room.
                view.clusteringIdentifier = "place"
                view.show(pin.city.shows, heat: pin.heat, label: "\(pin.city.label), \(pin.subtitle ?? "")")
            }
            return view
        }

        func mapView(_ map: MKMapView, didSelect annotation: any MKAnnotation) {
            if let cluster = annotation as? MKClusterAnnotation {
                map.deselectAnnotation(cluster, animated: false)
                follow = false
                // Rooms in one building never come apart: the list has each.
                let area = PlacesMap.rect(cluster.memberAnnotations.map(\.coordinate), meters: 0)
                if let first = cluster.memberAnnotations.first as? VenueAnnotation,
                   max(area.width, area.height) * MKMetersPerMapPointAtLatitude(first.coordinate.latitude) < 60 {
                    pick(first.pin.cityID, venue: nil)
                } else {
                    map.showAnnotations(cluster.memberAnnotations, animated: !UIAccessibility.isReduceMotionEnabled)
                }
            } else if let pin = annotation as? VenueAnnotation {
                pick(pin.pin.cityID, venue: pin.pin.venue)
            } else if let pin = annotation as? Pin {
                pick(pin.city.id, venue: nil)
            }
        }

        private func pick(_ city: String, venue: String?) {
            if parent.selected != .city(city) { parent.selected = .city(city) }
            if parent.venue != venue { parent.venue = venue }
        }

    }
}
