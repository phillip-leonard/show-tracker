import Core
import DesignSystem
import SwiftUI

// Bring over a setlist.fm account (Add a show → Import shows → From
// setlist.fm; accounts only): username, "Is this you?", the whole list
// read a page at a time, a review by year, the import, the result. The
// web's components/SetlistfmImport.jsx; the steps are AttendedImportSession.

struct SetlistfmImportView: View {
    @Environment(ShowsStore.self) private var store
    let finish: () -> Void
    @State private var model: AttendedImportSession?

    var body: some View {
        Group {
            if let model {
                switch model.step {
                case .start: AccountStep(model: model)
                case .confirm: ConfirmStep(model: model)
                case .reading:
                    WorkingStep(title: "Reading \(model.account?.username ?? "")\u{2019}s shows", progress: model.progress,
                                verb: "checked", button: "Cancel") { model.startOver() }
                case .review: ReviewStep(model: model)
                case .importing:
                    WorkingStep(title: "Adding your shows", progress: model.progress, verb: "saved",
                                button: "Stop (keeps what\u{2019}s saved)") { model.stopImporting() }
                case .done: DoneStep(model: model, finish: finish)
                }
            } else {
                ProgressView()
            }
        }
        .navigationTitle("From setlist.fm")
        .navigationBarTitleDisplayMode(.inline)
        .navigationBarBackButtonHidden(model.map { $0.step != .start } ?? false)
        .onAppear { if model == nil { model = AttendedImportSession(source: store.attendedSource) } }
        // Leaving stops the reading or saving; what is saved stays.
        .onDisappear { model?.stopImporting() }
    }
}

func showsText(_ n: Int) -> String { n == 1 ? "1 show" : "\(n.formatted()) shows" }

/// setlist.fm's required credit, wherever its data is shown.
private struct SetlistfmCredit: View {
    var body: some View {
        Link(destination: SetlistCredit.setlistfmHome) {
            Text("Setlist data from setlist.fm").underline()
        }
        .font(.jakarta(size: 12, relativeTo: .caption))
        .foregroundStyle(Color.textSecondary)
    }
}

// MARK: - Username

private struct AccountStep: View {
    @Bindable var model: AttendedImportSession

    var body: some View {
        List {
            Section {
                TextField("setlist.fm username", text: $model.username)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .submitLabel(.search)
                    .onSubmit { Task { await model.find() } }
                Button { Task { await model.find() } } label: {
                    HStack(spacing: Space.x2) {
                        if model.looking { ProgressView() }
                        Text(model.looking ? "Looking" : "Find my shows")
                    }
                    .frame(maxWidth: .infinity)
                }
                .buttonStyle(.brandPrimary)
                .disabled(model.looking)
                if let problem = model.problem {
                    Text(problem).font(.brand(.sm)).foregroundStyle(Color.danger)
                }
            } header: {
                SectionHeader("Your setlist.fm username")
            } footer: {
                SectionFooter {
                    Text("Adds every show you marked \u{201C}I was there\u{201D}. You\u{2019}ll check the list before anything is saved.")
                }
            }
            .brandRow()

            Section {
                Text("The band, date, venue, city and tour of each show, with a link to its setlist on setlist.fm.")
                Text("Not the songs. setlist.fm doesn\u{2019}t let other apps keep its setlists, so these shows count in your show, band and venue numbers but not your song stats. Goose shows do get their songs, from the band\u{2019}s own archive.")
            } header: {
                SectionHeader("What comes over")
            }
            .font(.brand(.sm))
            .foregroundStyle(Color.textSecondary)
            .brandRow()
        }
        .brandScreen()
    }
}

// MARK: - Is this you?

private struct ConfirmStep: View {
    let model: AttendedImportSession

    var body: some View {
        List {
            if let account = model.account {
                Section {
                    Text("\(Text(account.username).foregroundStyle(Color.textPrimary).bold()) has \(account.total == 1 ? "1 attended show" : "\(account.total.formatted()) attended shows") on setlist.fm.")
                        .font(.brand(.base)).foregroundStyle(Color.textSecondary)
                    ForEach(account.latest) { row in
                        VStack(alignment: .leading, spacing: 2) {
                            Text(row.artist).font(.brand(.base, weight: .semibold)).foregroundStyle(Color.textPrimary)
                            Text(rowPlace(row)).font(.brand(.caption)).foregroundStyle(Color.textSecondary)
                        }
                        .accessibilityElement(children: .combine)
                    }
                    SetlistfmCredit()
                } header: {
                    SectionHeader("Is this you?")
                }
                .brandRow()

                Section {
                    Button { Task { await model.readAll() } } label: { Text("Yes, get my shows").frame(maxWidth: .infinity) }
                        .buttonStyle(.brandPrimary)
                    Button { model.startOver() } label: { Text("No, change username").frame(maxWidth: .infinity) }
                        .buttonStyle(.brandTertiary)
                }
                .listRowBackground(Color.clear)
                .listRowSeparator(.hidden)
            }
        }
        .brandScreen()
    }
}

private func rowPlace(_ row: AttendedRow) -> String {
    let region = [row.city, row.state.flatMap { $0.isEmpty ? nil : $0 } ?? row.country].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: ", ")
    return [ShowDateText.display(row.date), row.venue ?? "", region].filter { !$0.isEmpty }.joined(separator: " · ")
}

// MARK: - Reading and saving

private struct WorkingStep: View {
    let title: String
    let progress: (done: Int, total: Int)
    let verb: String
    let button: String
    let stop: () -> Void

    var body: some View {
        VStack(spacing: Space.x4) {
            Text(title).font(.brand(.lg, weight: .semibold)).multilineTextAlignment(.center)
            ProgressView(value: Double(progress.done), total: Double(max(progress.total, 1)))
                .tint(.brand)
            Text("\(progress.done.formatted()) of \(showsText(progress.total)) \(verb). Keep the app open.")
                .font(.brand(.sm)).foregroundStyle(Color.textSecondary).multilineTextAlignment(.center)
            Button(button, action: stop).buttonStyle(.brandSecondary)
        }
        .padding(Space.x6)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .brandScreen()
        .interactiveDismissDisabled()
        // A phone that locks itself midway would stop the work.
        .onAppear { UIApplication.shared.isIdleTimerDisabled = true }
        .onDisappear { UIApplication.shared.isIdleTimerDisabled = false }
    }
}

// MARK: - Review

private struct ReviewStep: View {
    @Environment(ShowsStore.self) private var store
    let model: AttendedImportSession
    @State private var open: Set<String>?

    var body: some View {
        List {
            Section {
                Text(model.canAddAny ? "Untick anything you don\u{2019}t want. Nothing is saved until you import." : "All of these are already in your shows.")
                    .foregroundStyle(Color.textPrimary)
                ForEach(notes, id: \.self) { Text($0).foregroundStyle(Color.textSecondary) }
                if let gapText { Text(gapText).foregroundStyle(Color.attention) }
                SetlistfmCredit()
            }
            .font(.brand(.sm))
            .brandRow()

            ForEach(model.years) { year in
                YearSection(model: model, year: year, isOpen: Binding(
                    get: { shownOpen.contains(year.year) },
                    set: { on in var next = shownOpen; if on { next.insert(year.year) } else { next.remove(year.year) }; open = next }))
            }
        }
        .brandScreen()
        .interactiveDismissDisabled()
        .toolbar {
            ToolbarItem(placement: .cancellationAction) { Button("Start over") { model.startOver() } }
            ConfirmToolbarItem {
                Button("Import \(model.picked.count.formatted())") { Task { await model.importPicked(into: store) } }
                    .disabled(model.picked.isEmpty)
                    .accessibilityLabel("Import \(showsText(model.picked.count))")
            }
        }
    }

    /// A short list starts open; a long one with its newest year.
    private var shownOpen: Set<String> {
        if let open { return open }
        let total = model.years.reduce(0) { $0 + $1.shows.count }
        return Set((total <= 60 ? model.years : Array(model.years.prefix(1))).map(\.year))
    }

    private var notes: [String] {
        var out: [String] = []
        if model.alreadyLogged > 0, model.canAddAny { out.append("\(showsText(model.alreadyLogged)) \(model.alreadyLogged == 1 ? "is" : "are") already in your shows.") }
        if model.future > 0 { out.append("\(showsText(model.future)) still to come \(model.future == 1 ? "was" : "were") left out.") }
        if model.unreadable > 0 { out.append("\(model.unreadable == 1 ? "1 entry has" : "\(model.unreadable) entries have") no band or date on setlist.fm and can\u{2019}t be added.") }
        return out
    }

    private var gapText: String? {
        switch model.gap {
        case .none: nil
        case .dailyLimit: "That\u{2019}s as much of setlist.fm as one account can read in a day. \(showsText(model.missed)) \(model.missed == 1 ? "is" : "are") left: import these now, then come back tomorrow for the rest."
        case .pagesFailed: "setlist.fm didn\u{2019}t answer for \(showsText(model.missed)). Import these now, then run this again to get the rest."
        }
    }
}

private struct YearSection: View {
    let model: AttendedImportSession
    let year: AttendedImport.Year
    @Binding var isOpen: Bool

    var body: some View {
        let addable = year.addable
        let ticked = addable.count { model.picked.contains($0.id) }
        let all = !addable.isEmpty && ticked == addable.count
        Section {
            HStack(spacing: Space.x3) {
                Tick(state: all ? .on : ticked > 0 ? .some : .off, enabled: !addable.isEmpty,
                     label: "Every show from \(year.year)") { model.setPicked(addable, !all) }
                Button { isOpen.toggle() } label: {
                    HStack {
                        Text(year.year).font(.number(.headline, weight: .semibold)).foregroundStyle(Color.textPrimary)
                        Spacer()
                        Text(addable.isEmpty ? "All in your shows" : "\(ticked) of \(showsText(addable.count))")
                            .font(.brand(.sm)).foregroundStyle(Color.textSecondary)
                        Image(systemName: "chevron.down").imageScale(.small).foregroundStyle(Color.textMuted)
                            .rotationEffect(.degrees(isOpen ? 180 : 0))
                    }
                    .frame(minHeight: TouchTarget.minimum)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityHint(isOpen ? "Hides the shows" : "Shows the shows")
            }
            if isOpen {
                ForEach(year.shows) { show in
                    AttendedShowRow(show: show, picked: model.picked.contains(show.id)) { model.setPicked([show], $0) }
                }
            }
        }
        .brandRow()
    }
}

private struct AttendedShowRow: View {
    let show: AttendedShow
    let picked: Bool
    let pick: (Bool) -> Void

    var body: some View {
        Button { pick(!picked) } label: {
            HStack(alignment: .top, spacing: Space.x3) {
                TickImage(state: picked ? .on : .off, enabled: show.canAdd)
                VStack(alignment: .leading, spacing: 2) {
                    Text(show.row.artist).font(.brand(.base, weight: .semibold)).foregroundStyle(Color.textPrimary)
                    Text(rowPlace(show.row)).font(.brand(.caption)).foregroundStyle(Color.textSecondary)
                    if let why { Text(why).font(.brand(.caption)).foregroundStyle(show.review.status == .possible ? Color.attention : Color.textSecondary) }
                }
                Spacer(minLength: 0)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(!show.canAdd)
        .opacity(show.canAdd ? 1 : 0.6)
        .accessibilityElement(children: .combine)
        .accessibilityValue(show.canAdd ? (picked ? "ticked" : "not ticked") : "")
    }

    private var why: String? {
        switch show.review.status {
        case .new, .future: nil
        case .logged: "Already in your shows"
        case .repeat: "Same band, venue and day as another show here. One is kept."
        case .possible: "Maybe already in your shows\(show.review.existing?.venue.flatMap { $0.isEmpty ? nil : ", at \($0)" } ?? ""). Tick it if it\u{2019}s a different show."
        }
    }
}

private enum TickState { case on, some, off }

private struct TickImage: View {
    let state: TickState
    let enabled: Bool

    var body: some View {
        Image(systemName: state == .on ? "checkmark.circle.fill" : state == .some ? "minus.circle.fill" : "circle")
            .font(.title3)
            .foregroundStyle(!enabled ? Color.textMuted.opacity(0.4) : state == .off ? Color.textMuted : Color.brand)
            .frame(width: 28, height: 28)
            .accessibilityHidden(true)
    }
}

private struct Tick: View {
    let state: TickState
    let enabled: Bool
    let label: String
    let toggle: () -> Void

    var body: some View {
        Button(action: toggle) {
            TickImage(state: state, enabled: enabled).frame(minHeight: TouchTarget.minimum).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(!enabled)
        .accessibilityLabel(label)
        .accessibilityValue(state == .on ? "ticked" : state == .some ? "some ticked" : "not ticked")
    }
}

// MARK: - Done

private struct DoneStep: View {
    let model: AttendedImportSession
    let finish: () -> Void

    var body: some View {
        let out = model.outcome
        List {
            Section {
                if out.added > 0 {
                    Label("\(showsText(out.added)) added", systemImage: "checkmark.circle.fill")
                        .font(.brand(.lg, weight: .semibold)).foregroundStyle(Color.brand)
                } else {
                    Text("No shows were added").font(.brand(.lg, weight: .semibold)).foregroundStyle(Color.textPrimary)
                }
                if out.already > 0 {
                    Text("\(showsText(out.already)) \(out.already == 1 ? "was" : "were") already in your shows.").foregroundStyle(Color.textSecondary)
                }
                if let stopped = stoppedText(out) { Text(stopped).foregroundStyle(Color.attention) }
            }
            .font(.brand(.sm))
            .brandRow()

            if !out.failed.isEmpty {
                Section {
                    ForEach(out.failed.prefix(50)) { row in
                        VStack(alignment: .leading, spacing: 2) {
                            Text(row.artist).font(.brand(.sm, weight: .semibold))
                            Text(rowPlace(row)).font(.brand(.caption)).foregroundStyle(Color.textSecondary)
                        }
                    }
                } header: {
                    SectionHeader("\(showsText(out.failed.count)) couldn\u{2019}t be saved")
                }
                .brandRow()
            }
        }
        .brandScreen()
        .toolbar {
            ToolbarItem(placement: .cancellationAction) {
                Button(out.left > 0 ? "Run it again" : "Another account") { model.startOver() }
            }
            ConfirmToolbarItem { Button("Done") { finish() } }
        }
    }

    private func stoppedText(_ out: AttendedImportSession.Outcome) -> String? {
        switch out.stopped {
        case .no: nil
        case .cancelled: "You stopped with \(showsText(out.left)) to go. Run this again any time to add the rest."
        case .offline: "We lost the connection with \(showsText(out.left)) to go. What\u{2019}s saved is safe. Run this again to add the rest."
        case .limit: "That\u{2019}s as many shows as one account can add in a day. Run this again tomorrow to add the last \(showsText(out.left))."
        case .refused(let why): "\(why) \(showsText(out.left)) \(out.left == 1 ? "is" : "are") left."
        }
    }
}
