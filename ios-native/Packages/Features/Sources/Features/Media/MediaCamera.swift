import Core
import SwiftUI
import UIKit
import UniformTypeIdentifiers

/// "Take photo" and "Record video" next to the library in the upload sheet
/// (the web's file input offers the camera on a phone). Only shown where a
/// camera exists: never in the simulator.
@MainActor
enum MediaCamera {
    enum Kind: String, Identifiable {
        case photo, video
        var id: String { rawValue }
    }

    /// What the camera took.
    enum Capture {
        case photo(Data)
        /// A copy of the recording in the temporary folder; the caller
        /// removes it once it's prepared.
        case video(URL)
    }

    /// A video longer than this wouldn't fit 10 MB even made smaller.
    static let maxVideoSeconds: TimeInterval = 60

    static var canTakePhotos: Bool { UIImagePickerController.isSourceTypeAvailable(.camera) }

    static var canRecordVideo: Bool {
        canTakePhotos && (UIImagePickerController.availableMediaTypes(for: .camera) ?? []).contains(UTType.movie.identifier)
    }
}

/// The system camera for one photo or one video.
struct MediaCameraPicker: UIViewControllerRepresentable {
    let kind: MediaCamera.Kind
    let done: (MediaCamera.Capture?) -> Void
    @Environment(\.dismiss) private var dismiss

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let picker = UIImagePickerController()
        picker.sourceType = .camera
        switch kind {
        case .photo:
            picker.mediaTypes = [UTType.image.identifier]
            picker.cameraCaptureMode = .photo
        case .video:
            picker.mediaTypes = [UTType.movie.identifier]
            picker.cameraCaptureMode = .video
            picker.videoMaximumDuration = MediaCamera.maxVideoSeconds
            picker.videoQuality = .typeMedium
        }
        picker.delegate = context.coordinator
        return picker
    }

    func updateUIViewController(_ controller: UIImagePickerController, context: Context) {}

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    final class Coordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let parent: MediaCameraPicker
        init(_ parent: MediaCameraPicker) { self.parent = parent }

        func imagePickerController(_ picker: UIImagePickerController, didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            parent.done(Self.capture(info))
            parent.dismiss()
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) {
            parent.done(nil)
            parent.dismiss()
        }

        /// The photo as JPEG (`MediaPreparation` resizes it and keeps no
        /// metadata), or the recording copied out before the picker's
        /// temporary file goes away.
        static func capture(_ info: [UIImagePickerController.InfoKey: Any]) -> MediaCamera.Capture? {
            if let url = info[.mediaURL] as? URL {
                let copy = FileManager.default.temporaryDirectory.appendingPathComponent("\(UUID().uuidString).\(url.pathExtension)")
                guard (try? FileManager.default.copyItem(at: url, to: copy)) != nil else { return nil }
                return .video(copy)
            }
            if let image = info[.originalImage] as? UIImage, let data = image.jpegData(compressionQuality: 0.95) {
                return .photo(data)
            }
            return nil
        }
    }
}
