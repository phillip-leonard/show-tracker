import SwiftUI
import Testing
import UIKit
@testable import DesignSystem

/// Tags in a `FlowLayout` (a setlist row's marks).
@MainActor @Suite struct TagTests {
    private func height(_ tag: DesignSystem.Tag, width: CGFloat) -> CGFloat {
        let host = UIHostingController(rootView: FlowLayout { tag })
        return host.sizeThatFits(in: CGSize(width: width, height: 1000)).height
    }

    @Test func aLongCoverNameWrapsAndKeepsItsHeight() {
        let short = height(DesignSystem.Tag("a-ha cover", style: .cover), width: 200)
        let long = height(DesignSystem.Tag("Emerson, Lake & Palmer with the London Philharmonic Orchestra cover", style: .cover), width: 200)
        #expect(long > short * 1.8)
    }

    @Test func otherTagsStayOnOneLine() {
        let short = height(DesignSystem.Tag("Seen 4×", style: .seen), width: 200)
        let long = height(DesignSystem.Tag("Seen 4× and a great deal more text than the row has room for", style: .seen), width: 200)
        #expect(abs(long - short) < 1)
    }
}
