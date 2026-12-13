# App Store: native 4.0.107

Replaces the 4.0.99 submission, which Phillip is cancelling in App Store Connect. The folder is named for 4.0.105, but upload 4.0.107, the build from `main` after this PR. It has the same app as 4.0.106 (the follow-ups in #537), and the screenshots match it.

- `whats-new.txt`: the What's New text.
- `6.9-inch/`: 1320 × 2868, the required iPhone size.
- `6.5-inch/`: 1284 × 2778, in case App Store Connect asks for that slot.
- `6.3-inch/`: 1206 × 2622, for the 6.3-inch iPhone slot.
- Every PNG is opaque, because App Store Connect refuses screenshots with an alpha channel. Upload them in the order below.
- Taken on the iPhone 18 Pro Max simulator against the emulators (demo account).

| # | Caption | Subcaption |
|---|---|---|
| 1 | Every show you've been to | Setlists, ratings, bustouts and gaps |
| 2 | Your totals, one tap away (the Shows header, outlined) | Shows, artists and venues under Past and Upcoming |
| 3 | The setlist, first | Bustouts, gaps and how often you've heard each song |
| 4 | One page for every song | Your history with it, and the band's |
| 5 | You and every band | Your shows, firsts and most-heard songs |
| 6 | Your stats, all in one place | All time or any year, against last year |
| 7 | Your top bands and songs | Who you've seen most, and what they played |
| 8 | Search results in a tap | Bands, songs, venues and your shows as you type |
| 9 | Tours, runs, festivals and more | Everything you've collected, in one place |

## Header and Search Results (product page creative assets)

App Store Connect → the version → Product Page Information → **Header and Search Results**. These are wide banners, not iPhone screenshots ([Apple's spec](https://developer.apple.com/help/app-store-connect/reference/app-information/creative-assets-specifications/)).

- `header-and-search/header-3840x1646.png`: **Header**, 21:9. The text sits in the centre, inside the safe area.
- `header-and-search/search-results-3840x2560.png`: **Search Results**, 3:2.

Both are opaque PNGs in the new look: "Every show. Every setlist. / Every song you've heard.", with the show page and Shows (left), or the song page and Shows (right).
