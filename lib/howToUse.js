/**
 * The website's How to Use guide: every word on /how-to-use/.
 *
 * The app's guide is public/native/how-to-use.json. The two are separate on
 * purpose, because the labels and some features differ. Change this file
 * when something a person can see or do on the website changes.
 *
 * A topic is one task: where to go, then what happens, in the exact words on
 * the screen. Fields:
 *   account  it needs a free account (the page says so under the title)
 *   links    [{ href, label }], for pages anyone can open. Add `app: true`
 *            for one a signed-out visitor can't (it shows only inside the
 *            app), `signedOut: true` for one only they need, and
 *            `external: true` for another site
 *
 * CommonJS, so tests/web/howToUse.test.js can read it.
 */

// The same address as APP_STORE_URL in lib/comparePages.js, which is an ES
// module this file can't require.
const APP_STORE_URL = 'https://apps.apple.com/us/app/mysetlists-concert-tracker/id6760633144';

const HOW_TO_USE_SECTIONS = [
  {
    id: 'start',
    title: 'Start here',
    topics: [
      {
        title: 'What MySetlists does',
        body: 'MySetlists keeps a record of every concert you’ve been to: the setlist, your ratings, notes and photos. It turns them into stats, and it tracks the shows you have coming up. Every page is in the menu on the left. On a phone, open the menu with the button at the top of My Shows.',
      },
      {
        title: 'Try it without an account',
        body: 'On the home page, select “Try it first”. You can search for shows, add them, rate them and see your stats. Your shows are kept only on the device you’re using until you create an account.',
        links: [{ href: '/', label: 'Go to the home page', signedOut: true }],
      },
      {
        title: 'Create an account',
        body: 'On the home page, select “Start tracking” and tick the box to agree to the terms, then sign up with Google or an email address. It’s free. Shows you added without an account move into it, and you’ll see them on any device you sign in on.',
      },
    ],
  },
  {
    id: 'add-shows',
    title: 'Add shows you’ve been to',
    topics: [
      {
        title: 'Search for a show',
        body: 'Select “Search for a show” in the menu, type a band and select the search button. If more than one band comes up, pick yours. Add a year, venue or city to narrow the list, then select “Add Show” next to the night you were at. Its setlist comes with it.',
        links: [{ href: '/search/', label: 'Search for a show', app: true }],
      },
      {
        title: 'Add a whole tour',
        account: true,
        body: 'Open Tours and select “Add shows from a tour”. Search for the band and pick the tour. Tick the nights you went, then select “Add shows”.',
        links: [{ href: '/tours/', label: 'Open Tours', app: true }],
      },
      {
        title: 'Scan tickets',
        account: true,
        body: 'On My Shows, select “Scan / Import”. Under “Scan Tickets”, choose up to 10 photos of ticket stubs or screenshots of mobile tickets, then select “Analyze”. Check each show it finds before you add it.',
        links: [{ href: '/scan-import/', label: 'Open Scan / Import', app: true }],
      },
      {
        title: 'Import a spreadsheet or screenshot',
        body: 'On My Shows, select “Scan / Import” (or “Import” without an account), then “Import File”. Choose a CSV or Excel file, match its columns, check the list and import. “Download a template” gives you a file to fill in. With an account you can also choose a screenshot of your past events.',
      },
      {
        title: 'Bring over your setlist.fm account',
        account: true,
        body: 'On My Shows, select “Scan / Import”, then “setlist.fm”. Type your username and select “Find my shows” to get every show you marked “I was there”. You check the list before anything is saved. Most shows arrive without their songs, with a link to the setlist on setlist.fm.',
      },
      {
        title: 'Add a show by hand',
        body: 'Search for the band first. If nothing is found, “Add Manually” appears under the search. Fill in the band, venue and date, then select “Add Show”. With an account you can add the songs on the show’s page.',
      },
    ],
  },
  {
    id: 'show-page',
    title: 'A show’s page',
    topics: [
      {
        title: 'Rate the show and the venue',
        body: 'Open a show from My Shows. Pick a number from 1 to 10 for “Show rating” and another for “Venue rating”. Your show ratings feed your stats.',
      },
      {
        title: 'Fix a setlist',
        account: true,
        body: 'On a show, use “Add song” under the setlist to put in one that’s missing. Select “Edit setlist” to move a song or take one out. If you take out the wrong one, “Undo” brings it back.',
      },
      {
        title: 'Get a missing or newer setlist',
        account: true,
        body: 'On a show, select “Get setlist from” if it has none, or “Re-fetch from” to check for a newer one. If the newer one is different, choose “Accept” or “Keep current”. You keep your ratings and any songs you added.',
      },
      {
        title: 'Notes',
        account: true,
        body: 'On a show, select “Add show note” and write what you want to remember about the night. Only you can see it.',
      },
      {
        title: 'Photos and videos',
        account: true,
        body: 'On a show, find “Photos & Videos” and select “Add Photos” to upload a file or paste a YouTube link. Posters and photos of the paper setlist have their own places below. Other people with an account can see what you add. A file can be up to 10 MB, and a show can hold 50 MB.',
      },
      {
        title: 'Comments',
        account: true,
        body: 'On a show, write in the box under “Comments” and select “Post”. Type @ to mention a friend, and they’ll be told. Other people with an account can read and reply to your comments.',
      },
      {
        title: 'Listen to the night',
        body: 'On a show, open “Where to Stream This Show” for links to sites that may have it. If there’s a recording we can play, you’ll also see “Listen to This Night”.',
      },
      {
        title: 'Your night card',
        account: true,
        body: 'For a week after a show, its page has a “Your night” card with a few numbers from the night. Once the setlist is in, select “Share”, then “Make my card”, to get a picture to send or post. Your ratings and notes aren’t on it.',
      },
    ],
  },
  {
    id: 'upcoming',
    title: 'Upcoming shows',
    topics: [
      {
        title: 'Add a show you have tickets for',
        account: true,
        body: 'On My Shows, select “Add an upcoming show”, or “Add” next to “Upcoming” if you already have some. Fill in the band, venue and date. Open the show to tag the friends who are going. It won’t count in your stats until you’ve been.',
      },
      {
        title: 'Map, directions and places nearby',
        account: true,
        body: 'Select an upcoming show to see its venue on a map. “Directions”, “Bars nearby” and “Restaurants nearby” open Google Maps. If they’re missing, select the pencil and add the city.',
      },
      {
        title: 'Before you go',
        account: true,
        body: 'Some upcoming shows have venue details such as the bag policy, parking and box office hours. They’re under “From the venue” or “From Ticketmaster”. Check with the venue if something matters to you, because rules change.',
      },
      {
        title: 'After the show',
        account: true,
        body: 'When the date has passed, the show asks “Did you go?”. Select “Yes, add to My Shows” and it moves to your history, with its setlist if there is one yet. Select “I didn’t go” to remove it.',
      },
      {
        title: 'Tour dates',
        account: true,
        body: 'Tour Dates lists the upcoming shows of every band you follow. Pick one band, or show only dates near your home city. It’s updated once a day, and some shows can be missing, so check the band’s site before you make plans.',
        links: [{ href: '/tour-dates/', label: 'Open Tour Dates', app: true }],
      },
    ],
  },
  {
    id: 'stats',
    title: 'Stats',
    topics: [
      {
        title: 'Your stats',
        body: 'Stats counts your shows, bands, songs and venues. Use the tabs for your top artists, top venues, songs and runs. Select a band, venue or song to see the shows behind it.',
        links: [{ href: '/stats/', label: 'Open Stats', app: true }],
      },
      {
        title: 'Your show map',
        account: true,
        body: 'In Stats, select “Map” to see every city where you’ve been to a show. Select a city to list its shows. Only you can see your map.',
        links: [{ href: '/stats/map/', label: 'Open your map', app: true }],
      },
      {
        title: 'Shows that aren’t on the map',
        account: true,
        body: 'If we can’t tell where a venue is, its shows are listed under the map. Open that list and select “Find these for me”, or pick the right state or city yourself. You see what we found before anything is saved.',
      },
      {
        title: 'Year in Review',
        account: true,
        body: 'From early December to mid-January, My Shows and Stats link to a review of your year. It has your top bands and songs, your highlights and a card to share.',
      },
      {
        title: 'Your rank and Community',
        body: 'Community lists the people with the most shows and ratings, the top rated songs and the busiest venues. With an account, your own rank by number of shows is on your Profile. To stay off the lists, turn off “Show me on the community leaderboard” on your Profile.',
        links: [{ href: '/community/', label: 'Open Community', app: true }],
      },
    ],
  },
  {
    id: 'bands-songs-venues',
    title: 'Bands, songs and venues',
    topics: [
      {
        title: 'Follow a band',
        account: true,
        body: 'Select the bell on a show, or open a band under “By artist” on My Shows and select “Follow”. Its dates appear in Tour Dates, and we tell you when it announces a tour. Select it again to stop following.',
      },
      {
        title: 'Band pages',
        body: 'Some bands have a public page with their recent setlists, their most played songs and the ones they haven’t played in a while. Anyone can read these.',
        links: [{ href: '/artists/', label: 'See the bands' }],
      },
      {
        title: 'Song pages and gaps',
        account: true,
        body: 'In Stats, select “Songs”, choose a band and select a song, then “Song page”. It lists every time you’ve heard the song. The gap is how many of your shows by that band went by without it.',
      },
      {
        title: 'Make a poster',
        account: true,
        body: 'On My Shows, choose “By artist”, open a band and select “Make my poster”. It draws the songs you’ve heard that band play, ready to save or share.',
        links: [{ href: '/heard/', label: 'Songs I’ve heard: Goose, Phish, Umphrey’s McGee and King Gizzard' }],
      },
      {
        title: 'Venue pages',
        account: true,
        body: 'A venue’s page has your shows there, a map and places nearby. Open it from a venue on your Bucket List. On your show map, pick a city, then a venue, then “Venue page”.',
      },
      {
        title: 'Rate a venue',
        account: true,
        body: 'In Stats, find “Detailed breakdown” and select “Venues”. Select the venue, then “Rate Venue”, and give it 1 to 5 stars. You can also rate the sound and the sightlines, and write a review. Everyone can see these ratings.',
      },
    ],
  },
  {
    id: 'lists',
    title: 'Lists and trips',
    topics: [
      {
        title: 'Tours and runs',
        account: true,
        body: 'Tours groups your shows by tour. Runs, in Stats, are nights in a row by one band at one venue. Both are made for you from the shows you add.',
      },
      {
        title: 'Festivals',
        account: true,
        body: 'Open Festivals and select “New festival”. Type its name, and join it if someone has already added it. “Search lineup” finds the sets that were played, so you can add the ones you saw. Before an upcoming festival, “Your picks” ranks its lineup by the bands you’re likely to love.',
        links: [{ href: '/festivals/', label: 'Open Festivals', app: true }],
      },
      {
        title: 'Wishlist',
        account: true,
        body: 'The wishlist is for songs you want to hear live. Open Wishlist, search for a band and select the star next to each song. They’re listed under “Songs I want to see”.',
        links: [{ href: '/wishlist/', label: 'Open Wishlist', app: true }],
      },
      {
        title: 'Bucket list',
        account: true,
        body: 'The bucket list is for shows and venues you want to get to. Open Bucket List, choose “Shows” or “Venues” and add one. After you’ve been to a show on it, select “Mark Attended”.',
        links: [{ href: '/bucket-list/', label: 'Open Bucket List', app: true }],
      },
      {
        title: 'Meetups',
        account: true,
        body: 'On a show in your bucket list, select “Find or create meetup”. If someone going to that show has already started one, you can join it. Other people with an account can see a meetup and who’s in it.',
      },
      {
        title: 'Setlist photos',
        account: true,
        body: 'Setlist Photos has pictures of paper setlists that people here have added, and you can search them by band, venue or date. To add yours, open the show and select “Add Setlist Photos”.',
        links: [{ href: '/setlist-photos/', label: 'Open Setlist Photos', app: true }],
      },
    ],
  },
  {
    id: 'find',
    title: 'Find a show',
    topics: [
      {
        title: 'Filter and sort',
        body: 'On My Shows, type a band or venue in the filter box, or pick a year or a date. Sort by artist or rating, or choose “By artist” to group your shows. On a phone, tap “Filters” first.',
      },
      {
        title: 'Advanced and saved searches',
        account: true,
        body: 'Select “Advanced search” next to the filters to look by song, dates, tour, rating, friend or words in your notes. Select “Save search” to keep it. It then appears next to “Saved” on My Shows.',
      },
    ],
  },
  {
    id: 'friends',
    title: 'Friends',
    topics: [
      {
        title: 'Add friends',
        account: true,
        body: 'Open your Profile and select “Friends”, then “Add friend”. Type your friend’s email address and select “Send Request”. If they aren’t on MySetlists yet, use “Invite Friends” on your Profile to email them or copy a link.',
        links: [{ href: '/friends/', label: 'Open Friends', app: true }],
      },
      {
        title: 'Tag friends',
        account: true,
        body: 'Open a show from My Shows and select “Tag friends” to say who was with you. Each friend gets a request, and the show is added to their history only if they accept it. Requests you get are in Friends, under “Requests”.',
      },
      {
        title: 'Shows Together',
        account: true,
        body: 'In Friends, select “View” next to a friend to see the shows you were both at and how each of you rated them.',
      },
      {
        title: 'Friends’ activity',
        account: true,
        body: 'On your Profile, select “Activity” to see the shows your friends have been adding and rating.',
        links: [{ href: '/activity/', label: 'Open Activity', app: true }],
      },
    ],
  },
  {
    id: 'alerts',
    title: 'Alerts',
    topics: [
      {
        title: 'What we can tell you about',
        account: true,
        body: 'For bands you follow: a new tour, a date at a venue on your bucket list, and tickets going on sale near you. For your own shows: a message the day after, and a reminder on each show’s anniversary. We also tell you when someone replies to you or likes your comment or photo.',
      },
      {
        title: 'Turn alerts on or off',
        account: true,
        body: 'On your Profile, scroll to “Notifications”. Each alert has its own switches for push and email. For on-sale alerts, add your home city and how far you’d travel. To stop every email, turn off “All emails” under “Email Preferences”.',
        links: [{ href: '/profile/', label: 'Open your Profile', app: true }],
      },
    ],
  },
  {
    id: 'profile',
    title: 'Profile and privacy',
    topics: [
      {
        title: 'Name, photo and handle',
        account: true,
        body: 'On your Profile, select “Edit” to change your name or photo. Your handle is the end of your public web address. Type one under “Public Profile” and select “Claim”. It can’t be changed later.',
      },
      {
        title: 'Public profile',
        account: true,
        body: 'Your profile is private until you turn on “Make my profile public”. Then anyone with the link can see your shows, setlists and ratings. Your notes, photos, home city and lists are never on it. Select “Preview” to check it first.',
      },
      {
        title: 'What friends can see',
        account: true,
        body: 'Friends can see the shows you’ve added and how you rated them. They’re also told in Activity when you add or rate a show. To stop that, turn off “Show my activity to friends” on your Profile. To remove a friend, select “Remove” on their card in Friends.',
      },
      {
        title: 'Block and report',
        account: true,
        body: 'Use the flag on a comment or photo to report it to us. To block someone, select their name, then “Block”. You no longer see each other’s posts, and you stop being friends. You can undo it under “Blocked accounts” on your Profile.',
        links: [{ href: '/terms/#community-guidelines', label: 'Read the community guidelines' }],
      },
    ],
  },
  {
    id: 'your-data',
    title: 'Your data',
    topics: [
      {
        title: 'Export your data',
        account: true,
        body: 'On your Profile, find “Export your data” and select “Prepare my files”. You can then download your shows, your songs, or one file with everything.',
      },
      {
        title: 'Delete your account',
        account: true,
        body: 'At the bottom of your Profile, select “Delete My Account”. This removes your account and everything in it, and it can’t be undone. Export your data first if you want a copy.',
        links: [{ href: '/privacy/', label: 'Read the privacy policy' }],
      },
    ],
  },
];

const HOW_TO_USE_FAQS = [
  {
    q: 'Where do setlists come from?',
    a: 'Most come from setlist.fm. Phish setlists come from Phish.net and Goose setlists from El Goose. For Grateful Dead, Keller Williams, Karl Denson’s Tiny Universe, Tea Leaf Green, Galactic and moe., we use the Internet Archive.',
  },
  {
    q: 'Why is my setlist missing or wrong?',
    a: 'These sources are written by fans, so a new show can take a few days to appear. Open the show and check again with “Get setlist from” or “Re-fetch from”. You can also fix it yourself with “Add song” and “Edit setlist”.',
  },
  {
    q: 'Why did my setlist.fm shows come without songs?',
    a: 'setlist.fm doesn’t let us store the setlists from an account import. Each show has a link to its setlist there. Goose shows are the exception, because their setlists come from El Goose.',
  },
  {
    q: 'Who can see my shows?',
    a: 'Only you and the friends you’ve accepted, unless you turn on a public profile. Your notes are only for you.',
  },
  {
    q: 'What can I do without an account?',
    a: 'You can search for shows, add them, import a spreadsheet, rate shows, see your stats and read band pages. Friends, photos, upcoming shows, alerts and anything other people can see need a free account.',
  },
  {
    q: 'Which files can I import?',
    a: 'CSV and Excel files (.csv, .xlsx and .xls). With an account you can also import a screenshot of your past events. You see everything before it’s added.',
  },
  {
    q: 'Why are there two venue ratings?',
    a: 'The 1 to 10 rating on a show is about that night, and it’s yours. The 1 to 5 stars you give a venue are about the place itself, and everyone can see them.',
  },
  {
    q: 'Is there an iPhone app?',
    a: 'Yes, for iPhone and iPad. Sign in with the same account to see the same shows. The app has its own guide, under Me, then Settings.',
    links: [{ href: APP_STORE_URL, label: 'MySetlists on the App Store', external: true }],
  },
];

module.exports = { HOW_TO_USE_SECTIONS, HOW_TO_USE_FAQS };
