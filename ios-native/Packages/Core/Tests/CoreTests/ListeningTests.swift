import Foundation
import Testing
@testable import Core

/// Cleaning Relisten's free-text fields (Part 4, RESTYLE-AUDIT §7.7): a
/// source's label can be a paragraph or HTML. The answer's shape, the pick
/// and the short list are `ListeningTests` in SongIndexTests.swift.
struct ListeningCleanupTests {
    static func answer(_ json: String) throws -> Listening {
        try JSONDecoder().decode(Listening.self, from: Data(json.utf8))
    }

    static let three = """
    {"found":true,"recordings":[
      {"id":"a","label":"SBD","isSoundboard":true,"taper":"Charlie Miller","transferrer":"  ","lineage":"Master > DAT >\\n FLAC","avgRating":4.66,"numReviews":12,"url":"https://relisten.net/phish/1997/11/22?source=a","linkLabel":"Listen on Relisten"},
      {"id":"b","label":"<p>Schoeps MK4 &amp; Nak CM-300<br>FOB, <b>DFC</b></p>","isSoundboard":false,"numReviews":0,"url":"https://archive.org/details/b"},
      {"id":"c","url":"not a url at all with spaces"}
    ],"streaming":[{"name":"relisten.net","url":"https://relisten.net/phish/1997/11/22","label":"Relisten"},{"name":"broken"}]}
    """

    @Test func freeTextIsCleanedToOneLine() throws {
        let l = try Self.answer(Self.three)
        #expect(l.recordings.map(\.id) == ["a", "b", "c"])
        let a = l.recordings[0]
        #expect(a.title == "Soundboard" && a.isSoundboard)
        #expect(a.credit == "Taper: Charlie Miller", "a blank transferrer is no credit")
        #expect(a.lineage == "Master > DAT > FLAC", "the chain on one line")
        #expect(a.avgRating == 4.66 && a.numReviews == 12)
        #expect(a.linkLabel == "Listen on Relisten")
        let b = l.recordings[1]
        #expect(b.title == "Schoeps MK4 & Nak CM-300 FOB, DFC", "HTML and line breaks cleaned to one line")
        #expect(b.linkLabel == "Listen")
        let c = l.recordings[2]
        #expect(c.title == "Recording" && c.linkLabel == "Listen")
        #expect(l.streaming.map(\.name) == ["relisten.net"], "a platform without a link is left out")
    }

    @Test func oneLineCleansFreeText() {
        #expect(Listening.oneLine(nil) == nil)
        #expect(Listening.oneLine("  \n ") == nil)
        #expect(Listening.oneLine("<b></b>") == nil)
        #expect(Listening.oneLine("AUD &lt;Neumann&gt;  \t matrix") == "AUD <Neumann> matrix")
        #expect(Listening.oneLine("a&amp;lt;b") == "a&lt;b", "decoded once, not twice")
    }

}
