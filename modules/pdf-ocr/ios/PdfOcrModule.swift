import ExpoModulesCore
import PDFKit
import Vision

public class PdfOcrModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PdfOcr")
    Events("onProgress")

    AsyncFunction("recognize") { (uri: String, promise: Promise) in
      DispatchQueue.global(qos: .userInitiated).async {
        guard let url = URL(string: uri), let doc = PDFDocument(url: url) else {
          promise.reject("ERR_PDF", "Cannot open this PDF")
          return
        }
        let total = doc.pageCount
        var pages: [String] = []
        for index in 0..<total {
          autoreleasepool {
            if let page = doc.page(at: index) {
              pages.append(Self.read(page))
            }
          }
          self.sendEvent("onProgress", ["page": index + 1, "total": total])
        }
        promise.resolve(pages)
      }
    }
  }

  private static func read(_ page: PDFPage) -> String {
    let bounds = page.bounds(for: .mediaBox)
    let scale = 2200 / max(bounds.width, bounds.height, 1)
    let image = page.thumbnail(of: CGSize(width: bounds.width * scale, height: bounds.height * scale), for: .mediaBox)
    guard let cgImage = image.cgImage else { return "" }

    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = true
    let supported = (try? request.supportedRecognitionLanguages()) ?? []
    request.recognitionLanguages = ["ar-SA", "en-US"].filter { supported.contains($0) }
    try? VNImageRequestHandler(cgImage: cgImage).perform([request])

    let lines = (request.results ?? [])
      .compactMap { obs -> (CGRect, String)? in
        guard let text = obs.topCandidates(1).first?.string else { return nil }
        return (obs.boundingBox, text)
      }
      .sorted { $0.0.maxY > $1.0.maxY }

    var out = ""
    var last: CGRect?
    for (box, text) in lines {
      if let prev = last {
        out += (prev.minY - box.maxY) > box.height * 0.9 ? "\n\n" : "\n"
      }
      out += text
      last = box
    }
    return out
  }
}
