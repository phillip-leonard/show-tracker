import Core
import DesignSystem
import SwiftUI
import UIKit

/// Me → Settings → Notifications (M4), one section: whether this iPhone
/// gets push (Stage 3, Part 5, as the web's PushAlertsCard), Alert settings
/// for the bands you follow (guests too, D-2), and Email notifications
/// (accounts with an address). Turning push on is offered only while
/// `config/app.iosPushOfferEnabled` is on (off today); with it off, the push
/// row stays hidden until permission has been decided, as the web does.
struct NotificationsSection: View {
    @Environment(SessionStore.self) private var session
    @Environment(\.scenePhase) private var scenePhase
    private let push = PushCenter.shared
    @State private var asking = false
    /// An account with an email address: the two email switches.
    let showsEmail: Bool

    private var offerEnabled: Bool { session.appConfig?.iosPushOfferEnabled == true }

    var body: some View {
        Section {
            pushRows
            NavigationLink { AlertSettingsView() } label: {
                MeRowLabel("Alert settings", systemImage: "slider.horizontal.3")
            }
            if showsEmail {
                NavigationLink { EmailNotificationsScreen() } label: {
                    MeRowLabel("Email notifications", systemImage: "envelope")
                }
            }
        } header: {
            SectionHeader("Notifications")
        } footer: {
            SectionFooter {
                Text(footer)
            }
        }
        .brandRow()
        .task { await push.refreshAuthorization() }
        // Changed in iOS Settings while the app was away.
        .onChange(of: scenePhase) { _, phase in if phase == .active { Task { await push.refreshAuthorization() } } }
    }

    @ViewBuilder private var pushRows: some View {
        switch push.authorization {
        case .authorized, .provisional, .ephemeral:
            LabeledContent {
                Text("On")
            } label: {
                MeRowLabel("Push notifications", systemImage: "bell.badge")
            }
        case .denied:
            LabeledContent {
                Text("Off")
            } label: {
                MeRowLabel("Push notifications", systemImage: "bell.slash")
            }
            Button {
                if let url = URL(string: UIApplication.openNotificationSettingsURLString) { UIApplication.shared.open(url) }
            } label: {
                MeRowLabel("Open iOS Settings", systemImage: "gear")
            }
        default:
            if offerEnabled {
                Button {
                    asking = true
                    Task { await push.requestPermission(offerEnabled: offerEnabled); asking = false }
                } label: {
                    HStack {
                        MeRowLabel("Turn on push notifications", systemImage: "bell.badge")
                        if asking { Spacer(); ProgressView() }
                    }
                }
                .disabled(asking)
            }
        }
    }

    /// One line for the section, by this iPhone's push state.
    private var footer: String {
        switch push.authorization {
        case .authorized, .provisional, .ephemeral:
            "Choose which alerts reach this iPhone in Alert settings."
        case .denied:
            "Push is off in iOS Settings. Alerts you chose by email still arrive."
        default:
            offerEnabled ? "Get band alerts and anniversaries on this iPhone."
                         : "Which alerts you get for the bands you follow, and how."
        }
    }
}

/// Me → Settings → Notifications → Email notifications (M4): the two email
/// switches (`EmailPreferencesSection`), accounts with an address only.
struct EmailNotificationsScreen: View {
    var body: some View {
        List {
            EmailPreferencesSection()
        }
        .brandScreen()
        .navigationTitle("Email notifications")
        .navigationBarTitleDisplayMode(.inline)
    }
}

/// Admins only, behind five taps on the version (C-7): this device's push
/// state and a test push to your own devices with a link, to check delivery
/// and where a tap lands (`send-test-push`, which checks the claim again).
struct PushDiagnosticsView: View {
    @Environment(SessionStore.self) private var session
    @Environment(ShowsStore.self) private var shows
    private let push = PushCenter.shared
    @State private var sending = false
    @State private var result: String?

    private var targets: [(String, String)] {
        var list: [(String, String)] = [("Notifications", "/notifications/"), ("Friends", "/friends/")]
        if let show = shows.shows.first { list.append(("Your latest show", AppRoute.show(id: show.id).webURL.absoluteString)) }
        if let upcoming = shows.upcoming.first { list.append(("An upcoming show", AppRoute.upcomingShow(id: upcoming.id).webURL.absoluteString)) }
        list.append(("A band (Goose)", "/bands/?band=goose"))
        return list
    }

    var body: some View {
        Form {
            Section {
                LabeledContent("Permission", value: Self.describe(push.authorization))
                LabeledContent("APNs token received", value: reg.apnsStatus)
                if let error = reg.apnsError {
                    problem("APNs", error, hint: PushRegistration.hint(forAPNsError: error))
                }
                VStack(alignment: .leading, spacing: 4) {
                    Text("FCM token")
                    Text(reg.fcmToken ?? (reg.apnsReceived ? "None" : "None: waits for the APNs token"))
                        .font(.mono(.caption))
                        .foregroundStyle(Color.textSecondary)
                        .textSelection(.enabled)
                }
                .accessibilityElement(children: .combine)
                if let error = reg.fcmError { problem("FCM", error, hint: nil) }
                LabeledContent("Registered for your account", value: push.registeredTokenSuffix.map { "…\($0)" } ?? "No")
                if let error = push.lastProblem { problem("Saving the token", error, hint: nil) }
                Button("Register again") { Task { await push.registerAgain(uid: session.user?.uid) } }
                if let token = reg.fcmToken {
                    Button("Copy FCM token") { UIPasteboard.general.string = token }
                }
            } header: {
                SectionHeader("This iPhone")
            } footer: {
                SectionFooter {
                    Text("APNs gives this iPhone a token, then Firebase turns it into the FCM token that pushes are sent to. The last error from either step shows here.")
                }
            }
            .brandRow()

            Section {
                ForEach(targets, id: \.1) { target in
                    Button(target.0) { Task { await send(link: target.1) } }
                        .disabled(sending)
                }
            } header: {
                SectionHeader("Send a test push to your devices")
            } footer: {
                SectionFooter {
                    if let result { Text(result) } else { Text("Each opens its link when tapped. Lock the phone or leave the app to see it arrive as a banner.") }
                }
            }
            .brandRow()
        }
        .brandScreen()
        .navigationTitle("Push")
        .navigationBarTitleDisplayMode(.inline)
        .task { await push.refreshAuthorization() }
    }

    private var reg: PushRegistration { push.registration }

    private func problem(_ step: String, _ error: String, hint: String?) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("\(step) error: \(error)").foregroundStyle(Color.danger).textSelection(.enabled)
            if let hint { Text(hint).font(.brand(.footnote)).foregroundStyle(Color.textSecondary) }
        }
    }

    private func send(link: String) async {
        sending = true
        defer { sending = false }
        do {
            let r = try await session.api.post(SendTestPushRequest.function, SendTestPushRequest(link: link), as: SendTestPushResponse.self)
            result = r.devices == 0 ? "No devices are registered for your account."
                : "Sent to \(r.devices) device\(r.devices == 1 ? "" : "s")\(r.dead > 0 ? "; \(r.dead) old one removed" : "")."
        } catch {
            result = error.message ?? "Couldn't send it."
        }
    }

    static func describe(_ status: UNAuthorizationStatus) -> String {
        switch status {
        case .authorized: "Allowed"
        case .denied: "Off in Settings"
        case .provisional: "Quiet (provisional)"
        case .ephemeral: "Ephemeral"
        case .notDetermined: "Not asked"
        @unknown default: "Unknown"
        }
    }
}
