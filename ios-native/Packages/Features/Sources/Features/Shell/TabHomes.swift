import Core
import DesignSystem
import SwiftUI

// Each tab's root, until its feature is built (DECISIONS.md, "Build order").

// ShowsHome is Features/Shows/ShowsHome.swift (Stage 1, Part 2).

// FriendsHome is Features/Friends/FriendsHome.swift (Stage 3, Part 2b).

// SearchHome is Features/Search/SearchViews.swift (Stage 4, 4-12).

/// A screen a link or a tap can reach before it's built: what it will be,
/// and the same page on the web meanwhile.
struct RoutePlaceholder: View {
    @Environment(AppRouter.self) private var router
    let route: AppRoute

    var body: some View {
        UnavailableState(title, systemImage: symbol,
                         message: detail) {
            Button("Open on mysetlists.net") { router.show(route.webURL) }
        }
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
    }

    var title: String {
        switch route {
        case .show, .upcomingShow: "Show"
        case .band: "Band"
        case .song, .bandSong: "Song"
        case .songs, .bandSongs: "Songs"
        case .runs, .run: "Runs"
        case .tours, .tour: "Tours"
        case .tourDates, .venueDates: "Tour dates"
        case .statsList(let kind, _): kind.title
        case .showMap: "Your show map"
        case .wishlist, .wishlistArtist: "Wishlist"
        case .bucketList, .bucketListVenues: "Bucket list"
        case .community: "Community"
        case .festivals, .festival: "Festivals"
        case .setlistPhotos: "Setlist photos"
        case .advancedSearch, .advancedSearchWith: "Advanced search"
        case .artistGroups: "By artist"
        case .yourNotes: "Your notes"
        case .followedBands: "Bands you follow"
        case .profilePhoto: "Photo"
        case .showsTogether: "Shows together"
        case .venue: "Venue"
        case .yearInReview(_, let year): "\(year) in Review"
        case .myShows(let filter): filter.title
        case .notifications: "Notifications"
        case .activity: "Activity"
        case .myPoster: "My poster"
        case .heardSave: "Save shows"
        case .howToUse: "How to use MySetlists"
        case .feedback: "Send feedback"
        case .roadmap: "Roadmap"
        }
    }

    var symbol: String {
        switch route {
        case .show: "music.mic"
        case .upcomingShow: "calendar"
        case .band: "guitars"
        case .song, .bandSong, .songs, .bandSongs: "music.note"
        case .runs, .run: "calendar.day.timeline.left"
        case .tours, .tour: "map"
        case .tourDates, .venueDates: "calendar"
        case .statsList: "list.number"
        case .showMap: "map"
        case .wishlist, .wishlistArtist: "star"
        case .bucketList, .bucketListVenues: "checklist"
        case .community: "person.3"
        case .festivals, .festival: "tent"
        case .setlistPhotos: "photo.on.rectangle"
        case .advancedSearch, .advancedSearchWith: "line.3.horizontal.decrease.circle"
        case .artistGroups: "music.mic"
        case .yourNotes: "text.bubble"
        case .followedBands: "bell"
        case .profilePhoto: "person.crop.circle"
        case .showsTogether: "person.2"
        case .venue: "building.columns"
        case .yearInReview: "sparkles"
        case .myShows: "list.bullet"
        case .notifications: "bell"
        case .activity: "bolt.heart"
        case .myPoster: "sparkles"
        case .heardSave: "square.and.arrow.down"
        case .howToUse: "book"
        case .feedback: "square.and.pencil"
        case .roadmap: "map"
        }
    }

    var detail: String {
        switch route {
        case .show(let id), .upcomingShow(let id): "Show \(id)"
        case .band(let slug): slug
        case .song(let band, let song): [band, song].compactMap { $0 }.joined(separator: " · ")
        case .bandSong(let band, let song): "\(band) · \(song)"
        case .songs, .runs, .tours, .tourDates, .venueDates: ""
        case .bandSongs(let artist): artist
        case .run(let key), .tour(let key): key
        case .statsList(_, let year): year ?? "All time"
        case .wishlist: ""
        case .wishlistArtist(let artist): artist.name
        case .showMap, .bucketList, .bucketListVenues, .community, .advancedSearch, .advancedSearchWith, .festivals, .setlistPhotos: ""
        case .artistGroups, .yourNotes, .followedBands, .profilePhoto: ""
        case .showsTogether(_, let name): name
        case .festival(let id): id
        case .venue(let key): key
        case .yearInReview: "A year of shows"
        case .myShows(let filter): filter.artist ?? ""
        case .notifications, .activity, .heardSave, .howToUse, .feedback, .roadmap: ""
        case .myPoster(let artist): artist
        }
    }
}
