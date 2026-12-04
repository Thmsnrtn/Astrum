import Foundation

/// The eight spaces of the design (docs/mac/design.md §3), each holding the
/// existing web rooms it will absorb. Room ids are the web app's tab ids
/// (src/ui/nav.js); the shell switches rooms through `window.astrumGo(id)`.
struct Room: Identifiable, Hashable {
    let id: String
    let title: String
    let symbol: String
}

struct Space: Identifiable, Hashable {
    let id: String
    let title: String
    let symbol: String
    let rooms: [Room]
}

enum Spaces {
    static let all: [Space] = [
        Space(id: "today", title: "Today", symbol: "sun.horizon", rooms: [
            Room(id: "sky", title: "Now", symbol: "clock"),
            Room(id: "altar", title: "Altar", symbol: "flame"),
        ]),
        Space(id: "sky", title: "Sky", symbol: "moon.stars", rooms: [
            Room(id: "planets", title: "Planets", symbol: "circle.circle"),
            Room(id: "aspects", title: "Aspects", symbol: "triangle"),
            Room(id: "transits", title: "Transits", symbol: "arrow.triangle.2.circlepath"),
            Room(id: "ephemeris", title: "Ephemeris", symbol: "list.bullet.rectangle"),
            Room(id: "mansions", title: "Mansions", symbol: "moonphase.waning.crescent"),
            Room(id: "lunar", title: "Lunar Cycle", symbol: "moonphase.full.moon"),
            Room(id: "decans", title: "Decans", symbol: "sparkle"),
            Room(id: "stars", title: "Fixed Stars", symbol: "star"),
            Room(id: "lots", title: "Lots", symbol: "seal"),
            Room(id: "fractal", title: "Fractal", symbol: "circle.dotted.circle"),
            Room(id: "cycles", title: "Cycles", symbol: "infinity"),
        ]),
        Space(id: "calendar", title: "Calendar", symbol: "calendar", rooms: [
            Room(id: "calendar", title: "Month", symbol: "calendar"),
            Room(id: "elect", title: "Find a Time", symbol: "scope"),
            Room(id: "almanac", title: "Almanac", symbol: "book.pages"),
        ]),
        Space(id: "charts", title: "Charts", symbol: "square.on.square", rooms: [
            Room(id: "natal", title: "My Chart", symbol: "person.crop.circle"),
            Room(id: "horary", title: "Questions", symbol: "questionmark.bubble"),
            Room(id: "geomancy", title: "Geomancy", symbol: "circle.grid.2x2"),
            Room(id: "chapters", title: "Chapters", symbol: "chart.bar.xaxis"),
        ]),
        Space(id: "works", title: "Works", symbol: "wand.and.stars", rooms: [
            Room(id: "work", title: "Workings", symbol: "flame"),
            Room(id: "rite", title: "Rite", symbol: "text.book.closed"),
            Room(id: "talisman", title: "Talismans", symbol: "seal"),
            Room(id: "sigils", title: "Sigils", symbol: "scribble"),
            Room(id: "athanor", title: "Athanor", symbol: "flask"),
        ]),
        Space(id: "court", title: "Court", symbol: "person.3", rooms: [
            Room(id: "spirits", title: "Spirit Court", symbol: "person.3"),
        ]),
        Space(id: "record", title: "Record", symbol: "book.closed", rooms: [
            Room(id: "journal", title: "Journal", symbol: "book.closed"),
            Room(id: "omens", title: "Omens", symbol: "eye"),
            Room(id: "review", title: "Results", symbol: "chart.dots.scatter"),
            Room(id: "recall", title: "Recall", symbol: "magnifyingglass"),
        ]),
        Space(id: "library", title: "Library", symbol: "books.vertical", rooms: [
            Room(id: "grimoire", title: "Canon", symbol: "checkmark.seal"),
            Room(id: "learn", title: "Study", symbol: "graduationcap"),
        ]),
    ]

    static func room(_ id: String) -> Room? {
        all.lazy.flatMap(\.rooms).first { $0.id == id }
    }

    static func space(containing roomId: String) -> Space? {
        all.first { $0.rooms.contains { $0.id == roomId } }
    }
}
