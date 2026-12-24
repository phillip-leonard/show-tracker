import SwiftUI

/// A person at the top of their screen, built the same way for you (Me) and
/// for a friend (DESIGN-RULES.md): the avatar, the name, "@handle" in mono,
/// an optional line under it ("Signed in with Apple") and tag ("Friend"),
/// an optional button at the trailing edge (share), then their stat tiles.
public struct ProfileHeader<Avatar: View, Accessory: View>: View {
    let name: String
    let handle: String?
    let detail: String?
    let tag: String?
    let tiles: [StatTile.Model?]
    /// A tap on a tile with a `key` (Me's totals open what they count).
    let tileAction: ((String) -> Void)?
    let avatar: Avatar
    let accessory: Accessory

    /// The avatar's size, for whatever draws it.
    public static var avatarSize: CGFloat { 64 }

    public init(name: String, handle: String? = nil, detail: String? = nil, tag: String? = nil,
                tiles: [StatTile.Model?] = [],
                tileAction: ((String) -> Void)? = nil,
                @ViewBuilder avatar: () -> Avatar,
                @ViewBuilder accessory: () -> Accessory = { EmptyView() }) {
        self.name = name
        self.handle = handle
        self.detail = detail
        self.tag = tag
        self.tiles = tiles
        self.tileAction = tileAction
        self.avatar = avatar()
        self.accessory = accessory()
    }

    @Environment(\.dynamicTypeSize) private var typeSize

    public var body: some View {
        VStack(alignment: .leading, spacing: Space.x4) {
            let layout = typeSize.isAccessibilitySize
                ? AnyLayout(VStackLayout(alignment: .leading, spacing: Space.x3))
                : AnyLayout(HStackLayout(alignment: .center, spacing: Space.x4))
            layout {
                avatar
                    .frame(width: Self.avatarSize, height: Self.avatarSize)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 3) {
                    Text(name)
                        .font(.brand(.xl, weight: .bold))
                        .foregroundStyle(Color.textPrimary)
                        .accessibilityAddTraits(.isHeader)
                    if let handle, !handle.isEmpty {
                        Text("@\(handle)")
                            .font(.number(.footnote, weight: .medium))
                            .foregroundStyle(Color.textSecondary)
                    }
                    if let detail, !detail.isEmpty {
                        Text(detail)
                            .font(.jakarta(size: 13, relativeTo: .footnote))
                            .foregroundStyle(Color.textSecondary)
                    }
                    if let tag {
                        Tag(tag, style: .tint).padding(.top, 2)
                    }
                }
                if !typeSize.isAccessibilitySize { Spacer(minLength: 0) }
                accessory
            }
            if tiles.contains(where: { $0 != nil }) {
                StatGrid(tiles, action: tileAction)
            }
        }
    }
}

#Preview("Profile header") {
    VStack(spacing: Space.x8) {
        ProfileHeader(name: "Alex Rivera", handle: "alex", detail: "Signed in with Apple",
                      tiles: [.count(212, one: "show", many: "shows"), .count(1914, one: "song", many: "songs"),
                              .count(91, one: "venue", many: "venues")]) {
            Circle().fill(Color.surfaceHover)
        } accessory: {
            Image(systemName: "square.and.arrow.up").foregroundStyle(Color.brand)
        }
        ProfileHeader(name: "Sam Lee", handle: "sam", tag: "Friend",
                      tiles: [.count(12, one: "together", many: "together"), .count(80, one: "show", many: "shows"),
                              .count(900, one: "song", many: "songs"), .count(40, one: "venue", many: "venues")]) {
            Circle().fill(Color.surfaceHover)
        }
    }
    .padding()
    .frame(maxHeight: .infinity, alignment: .top)
    .background(Color.bgBase)
}
