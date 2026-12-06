import Core
import DesignSystem
import SwiftUI

// One way to narrow a list, on every list (native 4.0.78, "Filters and
// search in new app should be consistent on all screens"): the search field
// (`ListSearch.prompt`), a Filter & sort button with how many filters are on,
// the Filter & sort sheet, and the filters in force as removable chips. Shows,
// Songs (all, one year's, one band's) and Advanced search use these.

/// The toolbar button that opens Filter & sort, badged with how many
/// filters are on.
struct FilterSortButton: View {
    let count: Int
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Image(systemName: count > 0 ? "line.3.horizontal.decrease.circle.fill" : "line.3.horizontal.decrease.circle")
                .overlay(alignment: .topTrailing) {
                    if count > 0 {
                        Text("\(count)")
                            .font(.monoLabel)
                            .foregroundStyle(Color.onAccent)
                            .padding(.horizontal, 4)
                            .frame(minWidth: 16, minHeight: 16)
                            .background(Color.brand, in: Capsule())
                            .offset(x: 8, y: -6)
                    }
                }
        }
        .accessibilityLabel("Filter and sort")
        .accessibilityValue(count == 0 ? "" : count == 1 ? "1 filter on" : "\(count) filters on")
    }
}

/// A filter in force: its chip's text, and what removing it does.
struct ActiveFilter: Identifiable {
    let id: String
    let title: String
    let remove: () -> Void

    /// The search field's text as a chip, or nil when there's no search.
    static func search(_ text: String, clear: @escaping () -> Void) -> ActiveFilter? {
        ListSearch.term(text).map { ActiveFilter(id: "search", title: "\u{201C}\($0)\u{201D}", remove: clear) }
    }
}

/// The filters in force, each a tap to remove, then Clear all when there's
/// more than one.
struct ActiveFilterChips: View {
    let filters: [ActiveFilter]
    var clearAll: (() -> Void)?

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: Space.x2) {
                ForEach(filters) { filter in FilterChip(filter.title, remove: filter.remove) }
                if filters.count > 1, let clearAll {
                    Button("Clear all", action: clearAll)
                        .font(.jakarta(size: 14, weight: .semibold, relativeTo: .subheadline))
                        .foregroundStyle(Color.brand)
                        .frame(minHeight: TouchTarget.minimum)
                }
            }
            .padding(.horizontal, Space.x4)
        }
    }
}

/// The Filter & sort sheet every list uses: the screen's own sections, Clear
/// all and Done at the top, and a button with how many results there are.
/// Changes apply as they're made.
struct FilterSortSheet<Content: View>: View {
    /// "Show 12 shows", "Show 40 songs".
    let showLabel: String
    let canClear: Bool
    let clear: () -> Void
    @ViewBuilder let content: () -> Content

    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Form { content() }
                .brandScreen()
                .navigationTitle("Filter & sort")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Clear all", action: clear).disabled(!canClear)
                    }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Done") { dismiss() }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    Button { dismiss() } label: {
                        Text(showLabel)
                            .font(.jakarta(size: 16, weight: .bold, relativeTo: .headline))
                            .contentTransition(.numericText())
                            .frame(maxWidth: .infinity, minHeight: TouchTarget.minimum)
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(.brand)
                    .foregroundStyle(Color.onAccent)
                    .padding(.horizontal, Space.x4)
                    .padding(.bottom, Space.x2)
                }
        }
        .presentationDetents([.medium, .large])
    }
}

/// The Sort section of Filter & sort: segmented when the choices are short
/// and the text isn't an accessibility size, a list of choices otherwise.
struct SortSection<Option: Hashable & Identifiable>: View {
    @Binding var selection: Option
    let options: [Option]
    let title: (Option) -> String

    @Environment(\.dynamicTypeSize) private var typeSize

    private var segmented: Bool {
        !typeSize.isAccessibilitySize && options.count <= 4 && options.allSatisfy { title($0).count <= 8 }
    }

    var body: some View {
        Section {
            if segmented {
                Picker("Sort", selection: $selection) {
                    ForEach(options) { Text(title($0)).tag($0) }
                }
                .pickerStyle(.segmented)
                .listRowBackground(Color.clear)
                .listRowInsets(EdgeInsets())
            } else {
                Picker("Sort", selection: $selection) {
                    ForEach(options) { Text(title($0)).tag($0) }
                }
                .pickerStyle(.inline)
                .labelsHidden()
            }
        } header: {
            SectionHeader("Sort")
        }
    }
}

/// "Show 1 song", "Show 12 songs".
func showCountLabel(_ count: Int, _ one: String, _ many: String) -> String {
    count == 1 ? "Show 1 \(one)" : "Show \(count) \(many)"
}
