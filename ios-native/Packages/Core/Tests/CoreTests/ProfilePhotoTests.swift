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
}
