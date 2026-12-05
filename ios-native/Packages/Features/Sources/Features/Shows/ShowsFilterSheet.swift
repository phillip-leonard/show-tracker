import Core
import DesignSystem
import SwiftUI

/// How the Past list is drawn: one timeline, or grouped by band (SF04).
enum ShowsViewMode: String, CaseIterable, Identifiable {
    case timeline, byArtist
    var id: String { rawValue }
    var title: String { self == .timeline ? "Timeline" : "By artist" }
}

/// Filter & sort for the Past list (SF02), the web's My Shows filter card:
/// a year or one day (each clears the other), the sort, Timeline or By
/// artist, and Advanced search. A saved search turned on in the list shows
/// here too; setting a filter turns it off. The text filter is the list's search
/// field. Changes apply as they're made; the button closes the sheet.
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
    @Environment(\.dynamicTypeSize) private var typeSize
    @State private var day = Date()

    var body: some View {
        NavigationStack {
            Form {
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

                Section {
                    if typeSize.isAccessibilitySize {
                        Picker("Sort", selection: $sort) {
                            ForEach(ShowList.Sort.allCases) { Text($0.title).tag($0) }
                        }
                        .pickerStyle(.inline)
                        .labelsHidden()
                    } else {
                        Picker("Sort", selection: $sort) {
                            ForEach(ShowList.Sort.allCases) { Text($0.title).tag($0) }
                        }
                        .pickerStyle(.segmented)
                        .listRowBackground(Color.clear)
                        .listRowInsets(EdgeInsets())
                    }
                } header: {
                    SectionHeader("Sort")
                }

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
                                .foregroundStyle(Color.brand)
                        }
                    }
                    if !filter.text.isEmpty {
                        HStack {
                            Text("Band or venue contains \u{201C}\(filter.text)\u{201D}")
                                .foregroundStyle(Color.textSecondary)
                            Spacer(minLength: Space.x2)
                            Button("Clear") { filter.text = "" }
                                .foregroundStyle(Color.brand)
                        }
                    }
                } header: {
                    SectionHeader("Filter")
                } footer: {
                    Text("Picking a year clears the day, and a day clears the year.")
                        .foregroundStyle(Color.textMuted)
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
                    if filter.activeCount > 0 || savedSearch != nil {
                        Button("Clear filters", role: .destructive) {
                            filter = ShowList.Filter()
                            clearSavedSearch()
                        }
                            .foregroundStyle(Color.danger)
                    }
                } footer: {
                    Text("Songs, ratings, tours and more.")
                        .foregroundStyle(Color.textMuted)
                }
                .brandRow()
            }
            .brandScreen()
            .navigationTitle("Filter & sort")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Done") { dismiss() }
                }
            }
            .safeAreaInset(edge: .bottom) {
                Button { dismiss() } label: {
                    Text(matching == 1 ? "Show 1 show" : "Show \(matching) shows")
                        .font(.jakarta(size: 16, weight: .bold, relativeTo: .headline))
                        .frame(maxWidth: .infinity, minHeight: TouchTarget.minimum)
                }
                .buttonStyle(.borderedProminent)
                .tint(.brand)
                .foregroundStyle(Color.onAccent)
                .padding(.horizontal, Space.x4)
                .padding(.bottom, Space.x2)
            }
            .onAppear {
                if let date = filter.date, let value = ShowDateText.date(date) { day = value }
            }
        }
        .presentationDetents([.medium, .large])
    }
}
