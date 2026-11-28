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

    View(PdfPagesView.self) {
      Events("onPageChange")
      Prop("uri") { (view: PdfPagesView, uri: String) in view.load(uri) }
      Prop("page") { (view: PdfPagesView, page: Int) in view.go(page) }
    }
  }

  private struct Line {
    var box: CGRect
    var parts: [(CGRect, String)]
  }

  private static let arabic = try! NSRegularExpression(pattern: "[\\u0600-\\u06FF]")
  private static let pageNumber = try! NSRegularExpression(pattern: "^[\\s\\d\\u0660-\\u0669\\-–—()]+$")

  private static func matches(_ regex: NSRegularExpression, _ text: String) -> Bool {
    regex.firstMatch(in: text, range: NSRange(text.startIndex..., in: text)) != nil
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

    let pieces = (request.results ?? [])
      .compactMap { obs -> (CGRect, String)? in
        guard let text = obs.topCandidates(1).first?.string, !text.isEmpty else { return nil }
        return (obs.boundingBox, text)
      }
      .sorted { $0.0.midY > $1.0.midY }

    var lines: [Line] = []
    for piece in pieces {
      if let last = lines.last, abs(piece.0.midY - last.box.midY) < min(piece.0.height, last.box.height) * 0.6 {
        lines[lines.count - 1].parts.append(piece)
        lines[lines.count - 1].box = last.box.union(piece.0)
      } else {
        lines.append(Line(box: piece.0, parts: [piece]))
      }
    }

    let texts: [(CGRect, String)] = lines.compactMap { line in
      let rtl = line.parts.contains { matches(arabic, $0.1) }
      let ordered = line.parts.sorted { rtl ? $0.0.maxX > $1.0.maxX : $0.0.minX < $1.0.minX }
      let text = ordered.map(\.1).joined(separator: " ")
      return matches(pageNumber, text) ? nil : (line.box, text)
    }
    guard !texts.isEmpty else { return "" }

    let heights = texts.map(\.0.height).sorted()
    let widths = texts.map(\.0.width).sorted()
    let lineHeight = heights[heights.count / 2]
    let fullWidth = widths[Int(Double(widths.count) * 0.8)]

    var out = texts[0].1
    for i in 1..<texts.count {
      let prev = texts[i - 1].0
      let cur = texts[i].0
      let gap = prev.minY - cur.maxY
      let shortPrev = prev.width < fullWidth * 0.7
      out += (gap > lineHeight * 0.9 || shortPrev) ? "\n\n" : "\n"
      out += texts[i].1
    }
    return out
  }
}

class PdfPagesView: ExpoView {
  let pdfView = PDFView()
  let onPageChange = EventDispatcher()
  private var target = 0
  private var loadedUri = ""

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    pdfView.autoScales = true
    pdfView.displayMode = .singlePageContinuous
    pdfView.displayDirection = .vertical
    pdfView.pageBreakMargins = UIEdgeInsets(top: 6, left: 0, bottom: 6, right: 0)
    pdfView.backgroundColor = UIColor(red: 0.96, green: 0.94, blue: 0.89, alpha: 1)
    addSubview(pdfView)
    NotificationCenter.default.addObserver(self, selector: #selector(pageChanged), name: .PDFViewPageChanged, object: pdfView)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    pdfView.frame = bounds
  }

  func load(_ uri: String) {
    guard uri != loadedUri, let url = URL(string: uri), let doc = PDFDocument(url: url) else { return }
    loadedUri = uri
    pdfView.document = doc
    DispatchQueue.main.async { self.go(self.target) }
  }

  func go(_ index: Int) {
    target = index
    guard let doc = pdfView.document, let page = doc.page(at: min(max(index, 0), doc.pageCount - 1)) else { return }
    pdfView.go(to: page)
  }

  @objc private func pageChanged() {
    guard let doc = pdfView.document, let page = pdfView.currentPage else { return }
    onPageChange(["page": doc.index(for: page), "total": doc.pageCount])
  }
}
