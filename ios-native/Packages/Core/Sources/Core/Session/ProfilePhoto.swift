import FirebaseCrashlytics
import FirebaseStorage
import Foundation
import UIKit

/// Uploading a profile photo from the phone (web 5.60.59, native 4.0.82).
/// The same file the website writes (lib/profilePhotoPath.js,
/// lib/profilePhoto.js): a square JPEG, 512 across at most, at
/// `profilePhotos/{uid}/avatar.jpg`, which storage.rules lets only the
/// account itself write and account deletion removes. The answer is the
/// download URL to save as `photoURL`, with a version so a cached copy of
/// the old picture isn't shown.
public enum ProfilePhoto {
    public static let file = "avatar.jpg"
    public static let side: CGFloat = 512
    public static let maxBytes = 5 * 1024 * 1024

    /// nil for anything that isn't a Firebase uid shape.
    public static func path(uid: String) -> String? {
        guard (1...128).contains(uid.count),
              uid.allSatisfy({ $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "_" || $0 == "-") })
        else { return nil }
        return "profilePhotos/\(uid)/\(file)"
    }

    /// The centred square of a picture this size, in its own pixels.
    public static func squareCrop(width: CGFloat, height: CGFloat) -> CGRect {
        let s = min(width, height)
        return CGRect(x: (width - s) / 2, y: (height - s) / 2, width: s, height: s)
    }

    /// The download URL with a version on it.
    public static func versioned(_ url: URL, at date: Date) -> String {
        let millis = Int64((date.timeIntervalSince1970 * 1000).rounded())
        let joiner = url.absoluteString.contains("?") ? "&" : "?"
        return "\(url.absoluteString)\(joiner)v=\(millis)"
    }

    /// A square JPEG of the picture, `side` across at most; nil if the data
    /// isn't a picture.
    public static func squareJPEG(from data: Data) -> Data? {
        guard let image = UIImage(data: data), let cg = image.normalizedCGImage() else { return nil }
        let crop = squareCrop(width: CGFloat(cg.width), height: CGFloat(cg.height))
        guard crop.width > 0, let square = cg.cropping(to: crop) else { return nil }
        let out = min(crop.width, side)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = true
        let rendered = UIGraphicsImageRenderer(size: CGSize(width: out, height: out), format: format).image { _ in
            UIImage(cgImage: square).draw(in: CGRect(x: 0, y: 0, width: out, height: out))
        }
        return rendered.jpegData(compressionQuality: 0.85)
    }

    /// Uploads the picture and answers the URL to save with `setPhotoURL`.
    public static func upload(_ data: Data, uid: String) async throws(ProfileSettingError) -> String {
        guard let path = path(uid: uid) else { throw .accountRequired }
        guard let jpeg = squareJPEG(from: data) else { throw .invalid("That picture couldn’t be opened. Try another.") }
        guard jpeg.count < maxBytes else { throw .invalid("That picture is too large.") }
        let ref = Storage.storage().reference(withPath: path)
        let metadata = StorageMetadata()
        metadata.contentType = "image/jpeg"
        metadata.cacheControl = "public, max-age=86400"
        do {
            _ = try await ref.putDataAsync(jpeg, metadata: metadata)
            let url = try await ref.downloadURL()
            return versioned(url, at: Date())
        } catch {
            // Recorded, so a failure on a phone says why (4.0.84).
            Crashlytics.crashlytics().record(error: error, userInfo: ["stage": "Profile photo upload"])
            throw .failed("Your photo couldn’t be uploaded. Check your connection and try again.")
        }
    }
}

private extension UIImage {
    /// The picture drawn upright (a phone photo's orientation is metadata).
    func normalizedCGImage() -> CGImage? {
        if imageOrientation == .up, let cg = cgImage { return cg }
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        return UIGraphicsImageRenderer(size: size, format: format).image { _ in
            draw(in: CGRect(origin: .zero, size: size))
        }.cgImage
    }
}
