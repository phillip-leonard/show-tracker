import Core
import DesignSystem
import SwiftUI

/// How the Past list is drawn: one timeline, or grouped by band (SF04).
enum ShowsViewMode: String, CaseIterable, Identifiable {
    case timeline, byArtist
    var id: String { rawValue }
    var title: String { self == .timeline ? "Timeline" : "By artist" }
}

/// Filter & sort for the Past list (SF02), in the sheet every list uses
/// (`FilterSortSheet`, 4.0.78): Timeline or By artist, the sort, a year or
/// one day (each clears the other), and Advanced search. A saved search
/// turned on in the list shows here too; setting a filter turns it off. The
/// search is the list's search field.
struct ShowsFilterSheet: View {
    @Binding var filter: ShowList.Filter
    @Binding var sort: ShowList.Sort
    @Binding var view: ShowsViewMode
    let years: [String]
    /// How many shows the current filter leaves.
    let matching: Int
    /// The saved search turned on in the list, if any.
    var savedSearch: String? = nil
    var clearSavedSearch: () -> Void = {}
    let openAdvancedSearch: () -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var day = Date()

    var body: some View {
        FilterSortSheet(showLabel: showCountLabel(matching, "show", "shows"),
                        canClear: filter.activeCount > 0 || savedSearch != nil,
                        clear: { filter = ShowList.Filter(); clearSavedSearch() }) {
            Section {
                Picker("View", selection: $view) {
                    ForEach(ShowsViewMode.allCases) { Text($0.title).tag($0) }
                }
                .pickerStyle(.segmented)
                .listRowBackground(Color.clear)
                .listRowInsets(EdgeInsets())
            } header: {
                SectionHeader("View")
            }

            SortSection(selection: $sort, options: ShowList.Sort.allCases, title: \.title)

            Section {
                if years.count > 1 {
                    Picker("Year", selection: Binding(get: { filter.year }, set: { filter.setYear($0) })) {
                        Text("Any year").tag(String?.none)
                        ForEach(years, id: \.self) { Text($0).tag(String?.some($0)) }
                    }
                }
                Toggle("One day", isOn: Binding(
                    get: { filter.date != nil },
                    set: { on in filter.setDate(on ? ManualShowForm.isoDay(day) : nil) }))
                if filter.date != nil {
                    DatePicker("Day", selection: $day, displayedComponents: .date)
                        .onChange(of: day) { _, value in filter.setDate(ManualShowForm.isoDay(value)) }
                }
                if let savedSearch {
                    HStack {
                        Text("Saved search \u{201C}\(savedSearch)\u{201D}")
                            .foregroundStyle(Color.textSecondary)
                        Spacer(minLength: Space.x2)
                        Button("Turn off") { clearSavedSearch() }
                            .buttonStyle(.brandTertiary)
                    }
                }
            } header: {
                SectionHeader("Filter")
            } footer: {
                SectionFooter {
                    Text("Picking a year clears the day, and a day clears the year.")
                        .foregroundStyle(Color.textMuted)
                }
            }
            .brandRow()

            Section {
                Button {
                    dismiss()
                    openAdvancedSearch()
                } label: {
                    Label("Advanced search", systemImage: "line.3.horizontal.decrease.circle")
                        .foregroundStyle(Color.textPrimary)
                }
            } footer: {
                SectionFooter {
                    Text("Ratings, tours, festivals, friends, notes and more.")
                        .foregroundStyle(Color.textMuted)
                }
            }
            .brandRow()
        }
        .onAppear {
            if let date = filter.date, let value = ShowDateText.date(date) { day = value }
        }
    }
}
