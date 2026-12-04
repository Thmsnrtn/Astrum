import SwiftUI
import WebKit

@main
struct AstrumMacApp: App {
    @State private var web = WebStore()

    var body: some Scene {
        Window("Astrum", id: "main") {
            MainWindow(web: web)
                .frame(minWidth: 900, minHeight: 600)
        }
        .defaultSize(width: 1280, height: 860)
        .commands {
            SidebarCommands()
            CommandGroup(after: .textEditing) {
                Button("Search…") { web.openSearch() }
                    .keyboardShortcut("k", modifiers: .command)
            }
            CommandMenu("Go") {
                ForEach(Array(Spaces.all.enumerated()), id: \.element.id) { index, space in
                    Button(space.title) { web.go(space.rooms[0].id) }
                        .keyboardShortcut(KeyEquivalent(Character(String(index + 1))), modifiers: .command)
                }
            }
        }
    }
}

/// The main window: a system sidebar of the eight spaces and their rooms,
/// and the web app as the detail. macOS draws the sidebar and toolbar glass.
struct MainWindow: View {
    @Bindable var web: WebStore
    @State private var selection: String? = "sky"

    var body: some View {
        NavigationSplitView {
            List(selection: $selection) {
                ForEach(Spaces.all) { space in
                    Section {
                        ForEach(space.rooms) { room in
                            Label(room.title, systemImage: room.symbol).tag(room.id)
                        }
                    } header: {
                        Text(space.title)
                    }
                }
            }
            .navigationSplitViewColumnWidth(min: 200, ideal: 230, max: 300)
        } detail: {
            WebViewHost(webView: web.webView)
                .ignoresSafeArea(.container, edges: .top)
                .navigationTitle(title)
                .navigationSubtitle(subtitle)
                .toolbar {
                    ToolbarItem(placement: .primaryAction) {
                        Button { web.openSearch() } label: {
                            Label("Search", systemImage: "magnifyingglass")
                        }
                        .help("Search screens, actions and calculations (⌘K)")
                    }
                }
        }
        .onChange(of: selection) { _, new in
            if let new { web.go(new) }
        }
        .onChange(of: web.room) { _, new in
            if selection != new { selection = new }
        }
    }

    private var title: String {
        Spaces.space(containing: web.room)?.title ?? "Astrum"
    }

    private var subtitle: String {
        Spaces.room(web.room)?.title ?? ""
    }
}

struct WebViewHost: NSViewRepresentable {
    let webView: WKWebView
    func makeNSView(context: Context) -> WKWebView { webView }
    func updateNSView(_ nsView: WKWebView, context: Context) {}
}
