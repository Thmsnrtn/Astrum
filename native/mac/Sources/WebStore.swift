import Foundation
import Observation
import OSLog
import WebKit

let shellLog = Logger(subsystem: "com.astrum.mac", category: "shell")

/// The one long-lived web view that runs the React app and its engines.
/// The page is served from the app bundle (Resources/web, copied from the
/// repository's dist/ at build time) through a custom scheme, so module
/// scripts, WASM and storage all work without a local server.
@MainActor
@Observable
final class WebStore {
    static let scheme = "astrum"
    static let start = URL(string: "astrum://localhost/index.html")!

    let webView: WKWebView
    /// The room the web app is showing, as reported by the page.
    var room: String = "sky"

    private let bridge = Bridge()

    init() {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: Self.scheme)
        config.websiteDataStore = .default()
        let content = WKUserContentController()
        // Tell the page it is inside the shell before any of its scripts run.
        content.addUserScript(WKUserScript(source: Self.bootScript,
                                           injectionTime: .atDocumentStart, forMainFrameOnly: true))
        content.add(bridge, name: "astrum")
        config.userContentController = content

        webView = WKWebView(frame: .zero, configuration: config)
        webView.isInspectable = true
        webView.allowsBackForwardNavigationGestures = false
        bridge.store = self
        webView.navigationDelegate = bridge
        webView.load(URLRequest(url: Self.start))
    }

    func go(_ roomId: String) {
        guard roomId != room else { return }
        room = roomId
        call("window.astrumGo && window.astrumGo(\(Self.jsString(roomId)))")
    }

    func openSearch() {
        call("window.astrumSearch && window.astrumSearch()")
    }

    private func call(_ js: String) {
        webView.evaluateJavaScript(js) { _, _ in }
    }

    fileprivate func receive(_ body: Any) {
        guard let msg = body as? [String: Any], let type = msg["type"] as? String else { return }
        switch type {
        case "room":
            guard let id = msg["id"] as? String else { return }
            shellLog.info("room \(id, privacy: .public)")
            if id != room { room = id }
        case "error":
            shellLog.error("page error: \(String(describing: msg["message"] ?? ""), privacy: .public)")
        default:
            break
        }
    }

    /// Runs before the page's own scripts: marks the shell, and forwards
    /// uncaught errors to the system log (Console, or `log stream`).
    private static let bootScript = """
    window.__ASTRUM_NATIVE__ = true;
    (function(){
      var post = function(m){ try { window.webkit.messageHandlers.astrum.postMessage(m); } catch (e) {} };
      window.addEventListener('error', function(e){ post({ type: 'error', message: String(e.message || e) }); });
      window.addEventListener('unhandledrejection', function(e){ post({ type: 'error', message: 'unhandled rejection: ' + String(e.reason) }); });
    })();
    """

    private static func jsString(_ s: String) -> String {
        let data = try? JSONSerialization.data(withJSONObject: [s])
        let arr = data.flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]"
        return String(arr.dropFirst().dropLast())
    }
}

/// Message handler kept separate (and weak to the store) so the user content
/// controller's strong reference does not keep the store alive forever.
@MainActor
private final class Bridge: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    weak var store: WebStore?
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        store?.receive(message.body)
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        shellLog.info("page loaded \(webView.url?.absoluteString ?? "", privacy: .public)")
    }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: any Error) {
        shellLog.error("page failed: \(error.localizedDescription, privacy: .public)")
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: any Error) {
        shellLog.error("page failed to start: \(error.localizedDescription, privacy: .public)")
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        // The crash test watches for this: reload rather than leave a blank window.
        shellLog.fault("web content process terminated; reloading")
        webView.reload()
    }
}

/// Serves files from the bundle's web folder. Unknown paths fall back to
/// index.html, and nothing outside the folder can be read.
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    private let root: URL = (Bundle.main.resourceURL ?? URL(fileURLWithPath: "/"))
        .appendingPathComponent("web", isDirectory: true).standardizedFileURL

    func webView(_ webView: WKWebView, start task: any WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var rel = url.path
        if rel.isEmpty || rel == "/" { rel = "/index.html" }
        var file = root.appendingPathComponent(String(rel.dropFirst())).standardizedFileURL
        if !file.path.hasPrefix(root.path + "/") || !FileManager.default.fileExists(atPath: file.path) {
            file = root.appendingPathComponent("index.html")
        }
        do {
            let data = try Data(contentsOf: file)
            let headers = [
                "Content-Type": Self.mime(file.pathExtension),
                "Content-Length": String(data.count),
                "Cache-Control": "no-cache",
            ]
            let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!
            task.didReceive(response)
            task.didReceive(data)
            task.didFinish()
        } catch {
            task.didFailWithError(error)
        }
    }

    func webView(_ webView: WKWebView, stop task: any WKURLSchemeTask) {}

    private static func mime(_ ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json", "webmanifest": return "application/json"
        case "wasm": return "application/wasm"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "webp": return "image/webp"
        case "ico": return "image/x-icon"
        case "woff2": return "font/woff2"
        case "woff": return "font/woff"
        case "txt": return "text/plain; charset=utf-8"
        default: return "application/octet-stream"
        }
    }
}
