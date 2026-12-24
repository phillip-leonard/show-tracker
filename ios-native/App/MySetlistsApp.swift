import Core
import DesignSystem
import Features
import GoogleSignIn
import SwiftUI

@main
struct MySetlistsApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @State private var session = SessionStore()
    @State private var router = AppRouter()
    private let push = PushCenter.shared

    var body: some Scene {
        WindowGroup {
            AppRootView()
                .environment(session)
                .environment(router)
                // Text with no font of its own reads in Plus Jakarta Sans at the
                // system's body size; sheets, covers and lists inherit it.
                .font(.brand(.body))
                .preferredColorScheme(.dark) // dark only in v1 (docs/ios-native/DECISIONS.md)
                .onAppear { if !AppEnvironment.isHostingTests { session.start() } }
                .onOpenURL { url in
                    // Google's sign-in returns through the reversed-client-id scheme.
                    if GIDSignIn.sharedInstance.handle(url) { return }
                    // Universal links and mysetlists:// (Core's DeepLink, the
                    // table lib/deepLinks.js shares). A ?ref= is kept for the
                    // next account sign-in, or used now if one is signed in.
                    guard router.handle(url) else { return }
                    Task { await session.useReferralIfSignedIn() }
                }
                // A tapped push opens its link like any other (Stage 3, Part 5).
                .onChange(of: push.pendingLink) { _, url in
                    guard let url else { return }
                    push.pendingLink = nil
                    router.handle(url)
                }
        }
    }
}
