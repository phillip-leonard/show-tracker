import Foundation
import Testing
import UIKit
@testable import Core

/// The uploaded profile photo's path and shape, the same as the website's
/// (lib/profilePhotoPath.js), which storage.rules allows.
@Suite struct ProfilePhotoTests {
    @Test func pathIsTheAccountsOwnAvatar() {
        #expect(ProfilePhoto.path(uid: "abcDEF123_-") == "profilePhotos/abcDEF123_-/avatar.jpg")
        #expect(ProfilePhoto.path(uid: "") == nil)
        #expect(ProfilePhoto.path(uid: "../x") == nil)
        #expect(ProfilePhoto.path(uid: "a/b") == nil)
    }

    @Test func cropIsTheCentredSquare() {
        #expect(ProfilePhoto.squareCrop(width: 400, height: 300) == CGRect(x: 50, y: 0, width: 300, height: 300))
        #expect(ProfilePhoto.squareCrop(width: 300, height: 500) == CGRect(x: 0, y: 100, width: 300, height: 300))
    }

    @Test func versionIsAppended() {
        let date = Date(timeIntervalSince1970: 1.5)
        #expect(ProfilePhoto.versioned(URL(string: "https://x.test/a?alt=media&token=t")!, at: date) == "https://x.test/a?alt=media&token=t&v=1500")
        #expect(ProfilePhoto.versioned(URL(string: "https://x.test/a")!, at: date) == "https://x.test/a?v=1500")
    }

    @Test func aLargePictureBecomesA512SquareJPEG() throws {
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let png = UIGraphicsImageRenderer(size: CGSize(width: 1200, height: 800), format: format).pngData { ctx in
            UIColor.orange.setFill()
            ctx.fill(CGRect(x: 0, y: 0, width: 1200, height: 800))
        }
        let jpeg = try #require(ProfilePhoto.squareJPEG(from: png))
        let image = try #require(UIImage(data: jpeg))
        #expect(image.size == CGSize(width: 512, height: 512))
        #expect(jpeg.starts(with: [0xFF, 0xD8]))
        #expect(ProfilePhoto.squareJPEG(from: Data("not a picture".utf8)) == nil)
    }

    /// What Photos hands over from a phone: a HEIC, taken sideways.
    @Test func aPhonesHEICBecomesASquareJPEG() throws {
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        let wide = UIGraphicsImageRenderer(size: CGSize(width: 1200, height: 900), format: format).image { ctx in
            UIColor.systemTeal.setFill()
            ctx.fill(CGRect(x: 0, y: 0, width: 1200, height: 900))
        }
        let sideways = UIImage(cgImage: try #require(wide.cgImage), scale: 1, orientation: .right)
        let heic = try #require(sideways.heicData())
        let jpeg = try #require(ProfilePhoto.squareJPEG(from: heic))
        let image = try #require(UIImage(data: jpeg))
        #expect(image.size == CGSize(width: 512, height: 512))
    }

    /// The Photo screen is a route on the Me stack (4.0.84), and its web
    /// twin is the Profile page.
    @Test func photoScreenIsARoute() {
        #expect(AppRoute.profilePhoto.webURL.absoluteString == "https://mysetlists.net/profile/")
        #expect(AppRoute.profilePhoto != AppRoute.followedBands)
    }
}
