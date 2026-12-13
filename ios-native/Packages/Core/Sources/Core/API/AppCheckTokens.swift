import FirebaseAppCheck
import FirebaseCore
import Foundation

/// An App Check token for this install, or nil when there isn't one.
///
/// Never throws: the functions only log a missing token today
/// (`netlify/functions/lib/appCheck.js`, log-only until Phillip turns on
/// `APP_CHECK_ENFORCE_FUNCTIONS`), so a request must never fail, or wait
/// long, because App Check couldn't answer.
public protocol AppCheckTokenProvider: Sendable {
    func appCheckToken() async -> String?
}

/// The token from Firebase App Check: App Attest in release builds on a
/// device, the debug provider in Debug builds and on the simulator
/// (`AppCheckSetup`). Firebase caches it and refreshes it before it expires,
/// so asking on every request costs nothing once one exists.
public struct FirebaseAppCheckTokens: AppCheckTokenProvider {
    /// How long a request waits for a token before going without one.
    static let wait: Duration = .seconds(3)

    public init() {}

    public func appCheckToken() async -> String? {
        guard FirebaseApp.app() != nil, AppCheckSetup.isInstalled else { return nil }
        return await withTaskGroup(of: String?.self) { group in
            group.addTask {
                do { return try await AppCheck.appCheck().token(forcingRefresh: false).token } catch {
                    #if DEBUG
                    print("[AppCheck] no token: \(error.localizedDescription)")
                    #endif
                    return nil
                }
            }
            group.addTask {
                try? await Task.sleep(for: Self.wait)
                return nil
            }
            let first = await group.next() ?? nil
            group.cancelAll()
            return first
        }
    }
}

/// Chooses the App Check provider. Must run before `FirebaseApp.configure()`.
///
/// - Release build on a device: App Attest (`AppAttestProvider`). The
///   entitlement is `com.apple.developer.devicecheck.appattest-environment`,
///   production in `MySetlistsRelease.entitlements`.
/// - Debug build, or any build on the simulator (App Attest doesn't run
///   there): the debug provider. Its token comes from the
///   `FIRAAppCheckDebugToken` launch environment variable, set in your own
///   copy of the scheme and registered in the Firebase console
///   (App Check → Apps → iOS → Manage debug tokens). Never commit one.
///   Without it, the SDK makes a token up, keeps it, and prints it to the
///   console once, ready to register.
/// - Debug build against the local emulators (`MYSETLISTS_EMULATORS`), and
///   the emulator tests (`disable()`): none. The emulators don't check App
///   Check, and nothing should reach the real App Check service from them.
///   "None" has to be said out loud: with no factory at all, Firebase falls
///   back to DeviceCheck.
public enum AppCheckSetup {
    nonisolated(unsafe) static var isInstalled = false

    public static func install() {
        #if DEBUG
        if let host = ProcessInfo.processInfo.environment["MYSETLISTS_EMULATORS"], !host.isEmpty {
            disable()
            return
        }
        #endif
        #if DEBUG || targetEnvironment(simulator)
        AppCheck.setAppCheckProviderFactory(AppCheckDebugProviderFactory())
        #else
        AppCheck.setAppCheckProviderFactory(AppAttestFactory())
        #endif
        isInstalled = true
    }

    /// No App Check provider at all, so no token requests. For emulator runs
    /// and tests; call before `FirebaseApp.configure`.
    public static func disable() {
        AppCheck.setAppCheckProviderFactory(NoAppCheckFactory())
        isInstalled = false
    }
}

final class NoAppCheckFactory: NSObject, AppCheckProviderFactory {
    func createProvider(with app: FirebaseApp) -> AppCheckProvider? { nil }
}

/// App Attest for release builds. nil (no App Check, so requests go without a
/// token and are only logged) on the rare device that can't attest.
final class AppAttestFactory: NSObject, AppCheckProviderFactory {
    func createProvider(with app: FirebaseApp) -> AppCheckProvider? {
        AppAttestProvider(app: app)
    }
}
