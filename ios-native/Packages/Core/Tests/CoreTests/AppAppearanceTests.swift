import Foundation
import Testing
import UIKit
@testable import Core

@Suite struct AppAppearanceTests {
    private func defaults() throws -> UserDefaults {
        let name = "AppAppearanceTests.\(UUID().uuidString)"
        let defaults = try #require(UserDefaults(suiteName: name))
        defaults.removePersistentDomain(forName: name)
        return defaults
    }

    @Test func isDarkUntilYouChoose() throws {
        #expect(AppAppearance.stored(in: try defaults()) == .dark)
    }

    @Test(arguments: AppAppearance.allCases)
    func keepsTheChoice(_ choice: AppAppearance) throws {
        let defaults = try defaults()
        defaults.set(choice.rawValue, forKey: AppAppearance.key)
        #expect(AppAppearance.stored(in: defaults) == choice)
    }

    @Test func anUnknownValueIsDark() throws {
        let defaults = try defaults()
        defaults.set("sepia", forKey: AppAppearance.key)
        #expect(AppAppearance.stored(in: defaults) == .dark)
    }

    @Test func setsTheWindow() {
        #expect(AppAppearance.allCases.map(\.interfaceStyle) == [.unspecified, .light, .dark])
        #expect(AppAppearance.allCases.map(\.label) == ["System", "Light", "Dark"])
    }
}
