import Core
import Foundation
import Observation

/// Which tab is showing, each tab's stack, and the web page on top, if any.
/// Links (universal links, `mysetlists://`) come in through `handle(_:)`;
/// `DeepLink` (Core) decides where they go, from the table lib/deepLinks.js
/// shares.
@MainActor
@Observable
public final class AppRouter {
    public var tab: AppTab = .shows
    public var paths: [AppTab: [AppRoute]] = [:]
    /// Asks the Shows tab to clear its filters and show the Timeline, with
    /// `showsListYear` as its year filter: goes up by one each time
    /// (`openShowsList`); the Shows tab watches it.
    public var showsListReset = 0
    public private(set) var showsListYear: String?
    /// A page shown in SFSafariViewController.
    public var web: WebPage?
    /// Me's segment (restyle Part 8): kept for the app's run, and set by a
    /// link into Me to the segment its screen lives under.
    public var meSegment: MeSegment = .library

    public struct WebPage: Identifiable, Equatable {
        public let url: URL
        public var id: URL { url }
    }

    public init() {}

    /// Follows a link. Returns false for one that isn't ours. Works while
    /// signed out too: the shell opens where the link pointed once someone
    /// signs in.
    @discardableResult
    public func handle(_ url: URL) -> Bool {
        guard let resolved = DeepLink.resolve(url) else { return false }
        if let ref = resolved.referral { Referral.remember(ref) }
        apply(resolved.action)
        return true
    }

    public func apply(_ action: DeepLinkAction) {
        switch action {
        case .open(let tab, let route):
            self.tab = tab
            if tab == .me { meSegment = MeSegment.home(for: route) }
            // A link starts a fresh trail on its tab, so back goes to the
            // tab's root, not to wherever it was (DeepLinkListener.jsx).
            paths[tab] = route.map { [$0] } ?? []
        case .web(let url):
            web = WebPage(url: url)
        }
    }

    public func show(_ url: URL) { web = WebPage(url: url) }

    /// Pushes a screen on the tab that's showing, for a tap that can't be a
    /// `NavigationLink` (a context menu item).
    public func push(_ route: AppRoute) { paths[tab, default: []].append(route) }

    /// The Shows tab at its root as a timeline: every show, or one year's
    /// (Stats' Shows and Years tiles). The year is the Shows tab's own
    /// filter, a chip you tap to clear, matched with `ShowDate.year` as
    /// Stats counts.
    public func openShowsList(year: String? = nil) {
        paths[.shows] = []
        tab = .shows
        showsListYear = year
        showsListReset += 1
    }

    /// A show page to open scrolled to its comments, once (an activity
    /// entry about a comment). The page clears it when it has scrolled.
    public var commentsFor: String?

    /// Opens one of your shows with its comments in view.
    public func openComments(showId: String) {
        commentsFor = showId
        push(.show(id: showId))
    }

    /// A different person signed in, or nobody: start from Shows.
    public func reset() {
        tab = .shows
        paths = [:]
        showsListReset = 0
        showsListYear = nil
        web = nil
        meSegment = .library
    }
}
