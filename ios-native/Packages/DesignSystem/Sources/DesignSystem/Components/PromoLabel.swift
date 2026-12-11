import SwiftUI

/// The title of a card that offers something (Year in Review, "How many
/// Phish songs have you heard?", Relive this night): an SF Symbol in green,
/// a bold title and one line under it. The card itself is `brandSubtle`
/// (`.listRowBackground(Color.brandSubtle)` in a List).
public struct PromoLabel: View {
    let title: String
    let detail: String?
    let systemImage: String

    public init(_ title: String, detail: String? = nil, systemImage: String = "sparkles") {
        self.title = title
        self.detail = detail
        self.systemImage = systemImage
    }

    public var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.x3) {
            Image(systemName: systemImage)
                .font(.system(size: 17, weight: .semibold))
                .foregroundStyle(Color.brand)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.jakarta(size: 16, weight: .bold, relativeTo: .headline))
                    .foregroundStyle(Color.textPrimary)
                if let detail, !detail.isEmpty {
                    Text(detail)
                        .font(.jakarta(size: 13, relativeTo: .footnote))
                        .foregroundStyle(Color.textSecondary)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(.vertical, Space.x1)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}

#Preview("Promo") {
    List {
        PromoLabel("Your 2026 in review", detail: "Opens on mysetlists.net.")
            .listRowBackground(Color.brandSubtle)
        PromoLabel("How many Phish songs have you heard?", detail: "Every song you've heard live, and a poster to share.")
            .listRowBackground(Color.brandSubtle)
    }
    .scrollContentBackground(.hidden)
    .background(Color.bgBase)
}
