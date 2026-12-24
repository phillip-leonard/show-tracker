import Foundation
import Testing

/// Fails when a screen draws text in a system font (DESIGN-RULES.md, "Type
/// and spacing"). Text uses `.brand`, `.number` or `.jakarta`; `.mono` only
/// where the web is `font-mono`. Reads the sources of the app, Features and
/// DesignSystem from the checkout the tests were built in.
///
/// SF Symbols are sized by the system font on purpose: a `.font(…)` on an
/// `Image` passes. What's left goes in `allowed`, with a reason.
@Suite struct SystemFontGuardTests {
    struct Allowed { let file: String; let line: String; let why: String }

    static let allowed: [Allowed] = [
        // Symbols the check can't see are symbols.
        .init(file: "MediaViewer.swift", line: ".font(.title3.weight(.semibold))", why: "The Close button's xmark, icon only"),
        .init(file: "ShowDetail.swift", line: "Image(systemName: \"chevron.right\"))\").font(.caption2.weight(.semibold))", why: "The chevron inside the place's text"),
        .init(file: "ListeningViews.swift", line: ".font(.system(size: 20))", why: "A platform's emoji"),
        // SF Mono, where the web's same element is font-mono.
        .init(file: "ShowDetail.swift", line: ".font(.mono(.footnote))", why: "A song's position in the setlist"),
        .init(file: "ShowDetail.swift", line: "font: .mono(.subheadline, weight: .bold)", why: "The community rating"),
        .init(file: "NotificationsView.swift", line: "Text(code).font(.mono(.caption, weight: .semibold))", why: "A presale code"),
        .init(file: "ProfileExtrasViews.swift", line: ".font(.mono(.caption))", why: "The public profile's address"),
        .init(file: "BrandRow.swift", line: ".font(monoNumbers ? .mono(", why: "Ranks and counts in the top bands, songs and venues"),
        .init(file: "SongViews.swift", line: ".font(.mono(.subheadline, weight: .semibold))", why: "The song list's count or gap"),
        // The developer's identifiers.
        .init(file: "PushViews.swift", line: ".font(.mono(.caption))", why: "The push token"),
        .init(file: "FirstLaunchReportView.swift", line: ".font(.mono(.footnote))", why: "The first-launch report"),
    ]

    static let packages = URL(filePath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent().deletingLastPathComponent()

    /// Xcode Cloud builds the tests on one machine and runs them on another
    /// without the checkout. There is nothing to read there, so the two tests
    /// that read the sources are skipped; they run wherever this file exists.
    static let hasCheckout = FileManager.default.fileExists(atPath: #filePath)

    static func sources() throws -> [URL] {
        let roots = ["Features/Sources", "DesignSystem/Sources", "../App"].map { packages.appending(path: $0).standardizedFileURL }
        return roots.flatMap { root in
            (FileManager.default.enumerator(at: root, includingPropertiesForKeys: nil)?.compactMap { $0 as? URL } ?? [])
                .filter { $0.pathExtension == "swift" && !["Typography.swift", "Fonts.swift"].contains($0.lastPathComponent) }
        }
    }

    @Test(.enabled(if: hasCheckout, "No checkout on this machine")) func textUsesTheBrandFont() throws {
        let files = try Self.sources()
        #expect(files.count > 60, "Found the sources")
        var used = Set<Int>()
        for file in files {
            for (number, line) in Self.problems(in: try String(contentsOf: file, encoding: .utf8)) {
                let hits = Self.allowed.indices.filter { Self.allowed[$0].file == file.lastPathComponent && line.contains(Self.allowed[$0].line) }
                used.formUnion(hits)
                #expect(!hits.isEmpty, "\(file.lastPathComponent):\(number) draws text in a system font: \(line). Use .brand, .number or .jakarta.")
            }
        }
        for i in Self.allowed.indices where !used.contains(i) {
            Issue.record("The allow list has \(Self.allowed[i].why) (\(Self.allowed[i].file)), which is gone. Remove it.")
        }
    }

    @Test(arguments: [
        ("Text(\"a\").font(.caption)", true),
        ("Text(\"a\")\n    .font(.footnote.weight(.semibold))", true),
        ("Text(\"a\")\n    .font(.system(size: 12))", true),
        ("Text(\"a\").font(empty ? .body : .brand(.body))", true),
        ("Text(\"a\").font(.mono(.caption))", true),
        ("label.font = .systemFont(ofSize: 13)", true),
        ("Text(\"a\").font(.brand(.caption, weight: .semibold))", false),
        ("Text(\"a\").font(.number(.caption))", false),
        ("Text(\"a\").font(.jakarta(size: 13, relativeTo: .footnote))", false),
        ("Image(systemName: \"star\")\n    .foregroundStyle(.red)\n    .font(.caption)", false),
        ("// .font(.caption) is the system's", false),
    ])
    func tellsTextFromSymbols(_ source: String, _ isProblem: Bool) {
        #expect(Self.problems(in: source).isEmpty != isProblem)
    }

    /// The app's default font would flatten the text iOS only styles while it
    /// has no font (SystemStyledText.swift, States.swift), so screens use the shared pieces.
    @Test(.enabled(if: hasCheckout, "No checkout on this machine")) func systemStyledTextUsesTheSharedPieces() throws {
        for file in try Self.sources() where !["SystemStyledText.swift", "States.swift"].contains(file.lastPathComponent) {
            for (line, fix) in Self.flattened(in: try String(contentsOf: file, encoding: .utf8)) {
                Issue.record("\(file.lastPathComponent):\(line) loses its size or weight. Use \(fix).")
            }
        }
    }

    @Test(arguments: [
        ("} footer: {\n    Text(\"a\")\n}", 1),
        ("} footer: {\n    SectionFooter {\n        Text(\"a\")", 0),
        ("} header: {\n    Text(\"a\")\n}", 1),
        ("} header: {\n    SectionHeader(\"a\")\n}", 0),
        ("Section(\"a\") {", 1),
        ("RecapSection(\"a\") {", 0),
        ("ToolbarItem(placement: .confirmationAction) {", 1),
        ("ContentUnavailableView.search(text: query)", 1),
    ])
    func findsFlattenedText(_ source: String, _ count: Int) {
        #expect(Self.flattened(in: source).count == count)
    }

    static func flattened(in text: String) -> [(Int, String)] {
        let rules: [(Regex<Substring>, String)] = [
            (/footer: \{\s*(?!\s|SectionFooter)/, "SectionFooter"),
            (/header: \{\s*Text\(/, "SectionTitle or SectionHeader"),
            (/(?:^|[^A-Za-z])Section\("/, "Section(titled:)"),
            (/placement: \.confirmationAction/, "ConfirmToolbarItem"),
            (/ContentUnavailableView[\s({.]/, "EmptyState or UnavailableState"),
        ]
        return rules.flatMap { rule, fix in
            text.matches(of: rule).map { (text[..<$0.range.lowerBound].filter { $0 == "\n" }.count + 1, fix) }
        }
    }

    /// The lines that set a system font on something that isn't an image.
    static func problems(in source: String) -> [(Int, String)] {
        let lines = source.components(separatedBy: "\n").map { line in
            line.trimmingCharacters(in: .whitespaces).hasPrefix("//") ? "" : line
        }
        // The brand helpers, with their arguments, then what's left.
        let brand = /\.(brand|number|jakarta)\((?:[^()]|\([^()]*\))*\)/
        let style = /\.font\(.*\.(system\(|largeTitle|title[23]?|headline|subheadline|body|callout|footnote|caption2?)(?![A-Za-z0-9])/
        let system = /[sS]ystemFont\(ofSize|preferredFont\(forTextStyle|Font\.system\(|\.mono\(|design: \.monospaced|\.monospaced\(\)/
        return lines.enumerated().compactMap { i, line in
            let rest = line.replacing(brand, with: "")
            if rest.contains(system) { return (i + 1, line.trimmingCharacters(in: .whitespaces)) }
            guard rest.contains(style) || rest.contains(/\.font\(\.system\(/) else { return nil }
            let owner = owner(of: i, in: lines)
            if owner.contains("Image("), !owner.contains("Text(") { return nil }
            return (i + 1, line.trimmingCharacters(in: .whitespaces))
        }
    }

    /// The view a modifier on its own line hangs on: the nearest line above
    /// with less indentation.
    private static func owner(of index: Int, in lines: [String]) -> String {
        let line = lines[index]
        guard line.trimmingCharacters(in: .whitespaces).hasPrefix(".") else { return line }
        let indent = line.prefix { $0 == " " }.count
        for above in lines[..<index].reversed() where !above.trimmingCharacters(in: .whitespaces).isEmpty {
            if above.prefix(while: { $0 == " " }).count < indent { return above }
        }
        return ""
    }
}
