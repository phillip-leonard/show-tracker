import Core
import DesignSystem
import SwiftUI
import UIKit

/// Puts the chosen appearance (`AppAppearance`) on the app's windows.
///
/// On the window, not with `preferredColorScheme`: everything in it follows at
/// once, sheets, alerts, menus and maps included, and going back to System
/// works while a sheet is open. A window gets it as it becomes visible, which
/// is before its first frame, so the wrong colors never flash.
@MainActor
public enum AppearanceControl {
    private static var observer: (any NSObjectProtocol)?

    /// Call at launch, before any window exists.
    public static func start() {
        guard observer == nil else { return }
        observer = NotificationCenter.default.addObserver(
            forName: UIWindow.didBecomeVisibleNotification, object: nil, queue: nil
        ) { note in
            nonisolated(unsafe) let window = note.object as? UIWindow
            MainActor.assumeIsolated { window?.overrideUserInterfaceStyle = AppAppearance.stored().interfaceStyle }
        }
    }

    static func apply(_ appearance: AppAppearance) {
        for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
            for window in scene.windows { window.overrideUserInterfaceStyle = appearance.interfaceStyle }
        }
    }
}

/// Me → Settings → Appearance, for guests too.
struct AppearanceSection: View {
    @AppStorage(AppAppearance.key) private var appearance = AppAppearance.standard

    var body: some View {
        Section {
            Picker(selection: $appearance) {
                ForEach(AppAppearance.allCases) { Text($0.label).tag($0) }
            } label: {
                MeRowLabel("Appearance", systemImage: "circle.lefthalf.filled")
            }
            .pickerStyle(.menu)
            .onChange(of: appearance) { _, new in AppearanceControl.apply(new) }
        } header: {
            SectionHeader("Display")
        } footer: {
            SectionFooter {
                Text("System follows this device's own light or dark setting.")
            }
        }
        .brandRow()
    }
}
