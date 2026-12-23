import Core
import DesignSystem
@preconcurrency import MapKit
import SwiftUI

/// Your show map (4.2.11): `/stats/map`, from Stats. The server places the
/// shows (`userStats.places`); this draws them. Only you can see it, and it
/// never asks where you are. The list under the map has every place too, for
/// VoiceOver and for when the map can't load.
struct ShowMapScreen: View {
    @Environment(ShowsStore.self) private var store
    @State private var period: StatsPeriod = .allTime
    @State private var selected: String?
    @State private var answered: Set<String> = []

    var body: some View {
        content
            .navigationTitle("Your show map")
            .navigationBarTitleDisplayMode(.inline)
            .task { if store.stats != nil, store.stats?.places == nil { store.refreshStats() } }
    }

    @ViewBuilder private var content: some View {
        if let map = store.stats?.places, !map.cities.isEmpty || !map.unplaced.isEmpty {
            list(map)
        } else if store.showsLoaded, store.shows.isEmpty {
            EmptyState("No shows yet", systemImage: "map", message: "Add the shows you've been to and they appear here on a map.")
        } else if !Connectivity.shared.isOnline {
            EmptyState("You're offline", systemImage: "wifi.slash", message: "Your map loads the next time you're online.")
        } else {
            LoadingState("Placing your shows")
        }
    }

    private func list(_ map: ShowMap) -> some View {
        let year = period.year.flatMap { map.years.contains($0) ? $0 : nil }
        let cities = map.cities(in: year)
        let counts = ShowMap.counts(cities)
        let city = cities.first { $0.id == selected }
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
                        PlacesMap(cities: cities, selected: $selected)
                            .frame(height: 380)
                            .clipShape(RoundedRectangle.brand(Radius.card))
                            .listRowInsets(EdgeInsets())
                            .listRowBackground(Color.clear)
                            .id("map")
                    } footer: {
                        Text("Only you can see your map. States are US states. City locations from GeoNames (CC BY 4.0).")
                    }
                }
                if let city { cityShows(city, year: year) }
                if map.unplacedShows > 0 { unplaced(map) }
                ForEach(ShowMap.grouped(cities)) { country in
                    Section {
                        ForEach(country.states) { group in
                            ForEach(group.cities) { place in
                                Button { selected = place.id } label: {
                                    BrandRow(place.name, subtitle: place.state, count: place.shows)
                                        .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                                .accessibilityLabel("\(place.label), \(place.shows == 1 ? "1 show" : "\(place.shows) shows")")
                                .accessibilityHint("Shows it on the map with your shows there")
                            }
                        }
                    } header: {
                        SectionHeader(country.name)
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

    @ViewBuilder private func cityShows(_ city: ShowMap.City, year: String?) -> some View {
        let ids = Set(city.ids)
        let shows = StatsLists.shows(store.shows, in: year.map(StatsPeriod.year) ?? .allTime)
            .filter { ids.contains($0.id) }
            .sorted { ShowDate.areInIncreasingOrder($1.date, $0.date) }
        let today = ShowDate.today()
        // A row's date has no year, so the header says it.
        let byYear = Dictionary(grouping: shows) { ShowDate.year($0.date) }
        ForEach(byYear.keys.sorted(by: >), id: \.self) { shown in
            Section {
                ForEach(byYear[shown] ?? []) { show in
                    NavigationLink(value: AppRoute.show(id: show.id)) { ShowRow(show: show, today: today) }
                }
            } header: {
                SectionHeader(shown.isEmpty ? city.label : "\(city.label) · \(shown)")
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
                            .font(.footnote)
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
                                .font(.footnote)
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
            if let problem = store.writeProblem { Text(problem).foregroundStyle(Color.danger) }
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
    let cities: [ShowMap.City]
    @Binding var selected: String?

    final class Pin: NSObject, MKAnnotation {
        let city: ShowMap.City
        let heat: Double
        init(_ city: ShowMap.City, heat: Double) { self.city = city; self.heat = heat }
        var coordinate: CLLocationCoordinate2D { CLLocationCoordinate2D(latitude: city.lat, longitude: city.lng) }
        var title: String? { city.label }
        var subtitle: String? { city.shows == 1 ? "1 show" : "\(city.shows) shows" }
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
            count.font = .monospacedDigitSystemFont(ofSize: 13, weight: .bold)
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
        let style = MKStandardMapConfiguration(elevationStyle: .flat, emphasisStyle: .muted)
        style.pointOfInterestFilter = .excludingAll
        map.preferredConfiguration = style
        map.isRotateEnabled = false
        map.isPitchEnabled = false
        map.register(PinView.self, forAnnotationViewWithReuseIdentifier: "pin")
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
            // Every pin in view, never closer than a metro area.
            let rect = pins.reduce(MKMapRect.null) { $0.union(MKMapRect(origin: MKMapPoint($1.coordinate), size: MKMapSize(width: 0, height: 0))) }
            let least = 60_000 * MKMapPointsPerMeterAtLatitude(rect.isNull ? 0 : rect.origin.coordinate.latitude)
            let roomy = rect.insetBy(dx: min(0, (rect.width - least) / 2), dy: min(0, (rect.height - least) / 2))
            context.coordinator.fit = roomy
            map.setVisibleMapRect(roomy, edgePadding: Coordinator.padding, animated: false)
        }
        let current = (map.selectedAnnotations.first as? Pin)?.city.id
        if selected != current {
            if let pin = map.annotations.compactMap({ $0 as? Pin }).first(where: { $0.city.id == selected }) {
                // A pin inside a cluster can't be selected until the map is close enough.
                if map.view(for: pin)?.cluster != nil || !map.visibleMapRect.contains(MKMapPoint(pin.coordinate)) {
                    map.setRegion(MKCoordinateRegion(center: pin.coordinate, latitudinalMeters: 80_000, longitudinalMeters: 80_000), animated: true)
                }
                map.selectAnnotation(pin, animated: true)
            } else {
                map.selectedAnnotations.forEach { map.deselectAnnotation($0, animated: false) }
            }
        }
    }

    @MainActor final class Coordinator: NSObject, MKMapViewDelegate {
        static let padding = UIEdgeInsets(top: 44, left: 44, bottom: 44, right: 44)
        var parent: PlacesMap
        var shown: [ShowMap.City] = []
        /// What to fit once the view has a size: set before layout, the
        /// first fit has nothing to fit into.
        var fit: MKMapRect?

        init(_ parent: PlacesMap) { self.parent = parent }

        func mapViewDidFinishLoadingMap(_ map: MKMapView) { fitOnce(map) }
        func mapView(_ map: MKMapView, regionDidChangeAnimated animated: Bool) { if !animated { fitOnce(map) } }

        private func fitOnce(_ map: MKMapView) {
            guard let rect = fit, map.bounds.width > 0 else { return }
            fit = nil
            map.setVisibleMapRect(rect, edgePadding: Self.padding, animated: false)
        }

        func mapView(_ map: MKMapView, viewFor annotation: any MKAnnotation) -> MKAnnotationView? {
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
            } else if let pin = annotation as? Pin, parent.selected != pin.city.id {
                parent.selected = pin.city.id
            }
        }

    }
}
