import AppKit
import SwiftUI
import ServiceManagement

// MARK: - Data

struct Event: Codable, Equatable { let name: String; let date: String; let theme: String? }
struct Upcoming: Identifiable { let id: Int; let name: String; let when: Date; let theme: Theme }

let indiaTime = TimeZone(identifier: "Asia/Kolkata")!
let eventsURL: URL = {
    if let i = CommandLine.arguments.firstIndex(of: "--file"), i + 1 < CommandLine.arguments.count {
        return URL(fileURLWithPath: CommandLine.arguments[i + 1])
    }
    return FileManager.default.homeDirectoryForCurrentUser
        .appendingPathComponent("Library/Application Support/CountdownWidget/events.json")
}()

let sampleJSON = """
// One line per event, India time (24-hour clock). Copy a line to add another event, then save.
// The look is picked from the name. To choose it yourself, add a theme:
//   { "name": "Maths", "date": "2027-03-01 09:30", "theme": "exam" },
// Themes: exam, birthday, newyear, travel, festival, match, cricket, show, deadline, calendar
[
  { "name": "New Year 2027 (sample)", "date": "2027-01-01 00:00" },
]

"""

func parseDate(_ text: String) -> Date? {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = indiaTime
    f.isLenient = false
    for format in ["yyyy-MM-dd HH:mm:ss", "yyyy-MM-dd HH:mm", "yyyy-MM-dd"] {
        f.dateFormat = format
        if let d = f.date(from: text.trimmingCharacters(in: .whitespaces)) { return d }
    }
    return nil
}

/// Forgives trailing commas, and the curly quotes TextEdit can insert.
func decode(_ data: Data) -> [Event]? {
    let d = JSONDecoder()
    d.allowsJSON5 = true
    if let e = try? d.decode([Event].self, from: data) { return e }
    var text = String(decoding: data, as: UTF8.self)
    for q in ["\u{201C}", "\u{201D}", "\u{201E}"] { text = text.replacingOccurrences(of: q, with: "\"") }
    return try? d.decode([Event].self, from: Data(text.utf8))
}

/// Returns events sorted by date, plus a message if something in the file is wrong.
func loadEvents() -> (events: [Upcoming]?, problem: String?) {
    guard let data = try? Data(contentsOf: eventsURL) else { return (nil, "Can't read events.json") }
    guard let raw = decode(data) else {
        return (nil, "events.json has a typo")
    }
    var good: [Upcoming] = []
    var problem: String?
    for (i, e) in raw.enumerated() {
        if let d = parseDate(e.date) { good.append(Upcoming(id: i, name: e.name, when: d, theme: .pick(e.name, chosen: e.theme))) }
        else { problem = "Bad date for \(e.name)" }
        if let t = e.theme, !Theme.all.contains(where: { $0.id == t.lowercased() }) { problem = "No theme called \(t)" }
    }
    return (good.sorted { $0.when < $1.when }, problem)
}

func split(_ when: Date, from now: Date) -> (days: Int, clock: String) {
    let s = max(0, Int(when.timeIntervalSince(now).rounded(.up)))
    return (s / 86400, String(format: "%02d:%02d:%02d", s % 86400 / 3600, s % 3600 / 60, s % 60))
}

// MARK: - State

final class Model: ObservableObject {
    @Published var now = Date()
    @Published var events: [Upcoming] = []
    @Published var problem: String?
    @Published var hovering = false
    @Published var locked = false
    @Published var scale: CGFloat = {
        let v = UserDefaults.standard.double(forKey: "scale")
        return v > 0 ? min(3, max(0.6, v)) : 1
    }()
    private var lastModified: Date?

    var upcoming: [Upcoming] { events.filter { $0.when > now } }

    func tick() {
        // Checked by path each second, because editors replace the file when saving.
        let m = (try? FileManager.default.attributesOfItem(atPath: eventsURL.path))?[.modificationDate] as? Date
        if m == nil || m != lastModified {
            lastModified = m
            let r = loadEvents()
            if let e = r.events { events = e }   // keep the last good list on a typo
            problem = r.problem
        }
        now = Date()
    }
}

// MARK: - Themes
//
// Every event is its own piece of printed paper: an exam is an answer sheet, a trip
// is an airmail envelope, a show is a ticket. Flat inks only.

func ink(_ v: Int, _ a: Double = 1) -> Color {
    Color(.sRGB, red: Double(v >> 16 & 255) / 255, green: Double(v >> 8 & 255) / 255, blue: Double(v & 255) / 255, opacity: a)
}

struct Theme: Equatable {
    let id: String
    let words: [String]          // an event whose name has a word starting with one of these gets the theme
    let paper, text, soft: Color // soft: date and units
    let nameFont, numberFont: String
    let numberSize: CGFloat
    var titleFont: String? = nil   // for the event's name, when it differs from nameFont
    var titleSize: CGFloat = 16
    var top: CGFloat = 16        // where the text starts, below any artwork
    var left: CGFloat = 18

    static let all: [Theme] = [
        Theme(id: "newyear", words: ["new year", "newyear", "nye"], paper: ink(0x0E3B2E), text: ink(0xF6EBCF), soft: ink(0xE3B65B),
              nameFont: "Didot-Bold", numberFont: "Didot-Bold", numberSize: 76),
        Theme(id: "birthday", words: ["birthday", "bday", "party", "anniversary"], paper: ink(0xBE1749), text: ink(0xFFF3DF), soft: ink(0xFFD25E),
              nameFont: "AvenirNext-Bold", numberFont: "SignPainter-HouseScript", numberSize: 100, titleFont: "SignPainter-HouseScript", titleSize: 25, top: 12),
        Theme(id: "cricket", words: ["cricket", "ipl", "test match", "t20", "odi"], paper: ink(0x2A6B3C), text: ink(0xFFFFFF), soft: ink(0xE4EFD9),
              nameFont: "DINAlternate-Bold", numberFont: "DINCondensed-Bold", numberSize: 78),
        Theme(id: "match", words: ["match", "football", "cup", "tournament", "league", "game", "marathon", "race"], paper: ink(0x2A6B3C), text: ink(0xFFFFFF), soft: ink(0xE4EFD9),
              nameFont: "DINAlternate-Bold", numberFont: "DINCondensed-Bold", numberSize: 78),
        Theme(id: "exam", words: ["exam", "test", "quiz", "gate", "jee", "neet", "upsc", "ssc", "cat", "midterm", "semester", "paper", "viva"], paper: ink(0x0E2B45), text: ink(0xFFF4DC), soft: ink(0xFFC53D),
              nameFont: "GillSans-Bold", numberFont: "GillSans-UltraBold", numberSize: 66, top: 15, left: 32),
        Theme(id: "travel", words: ["trip", "travel", "flight", "train", "vacation", "holiday", "tour", "trek", "goa", "visit"], paper: ink(0xF4F1E6), text: ink(0x1D2B3A), soft: ink(0x4A5866),
              nameFont: "Futura-Bold", numberFont: "Futura-CondensedExtraBold", numberSize: 72, top: 23, left: 23),
        Theme(id: "festival", words: ["diwali", "deepavali", "holi", "puja", "pooja", "eid", "navratri", "dussehra", "onam", "pongal", "rakhi", "raksha", "ganesh", "christmas", "festival", "wedding", "shaadi", "marriage", "engagement", "sangeet"], paper: ink(0x7B1531), text: ink(0xFFEFD0), soft: ink(0xF7C52B),
              nameFont: "Baskerville-Bold", numberFont: "Baskerville-Bold", numberSize: 72, top: 38),
        Theme(id: "show", words: ["movie", "film", "concert", "show", "play", "gig", "premiere", "release", "episode", "fest"], paper: ink(0xF0785A), text: ink(0x2A1210), soft: ink(0x4B1F18),
              nameFont: "Superclarendon-Bold", numberFont: "Superclarendon-Black", numberSize: 64),
        Theme(id: "deadline", words: ["deadline", "due", "submission", "submit", "assignment", "project", "launch", "bill", "payment"], paper: ink(0xFFCE00), text: ink(0x141414), soft: ink(0x3A3208),
              nameFont: "HelveticaNeue-CondensedBlack", numberFont: "HelveticaNeue-CondensedBlack", numberSize: 82),
        calendar,
    ]
    static let calendar = Theme(id: "calendar", words: [], paper: ink(0xFCFCFA), text: ink(0x1B1B1B), soft: ink(0x5C5A57),
                                nameFont: "AvenirNextCondensed-Heavy", numberFont: "AvenirNextCondensed-Heavy", numberSize: 74, top: 10)

    static func pick(_ name: String, chosen: String?) -> Theme {
        if let c = chosen?.lowercased(), let t = all.first(where: { $0.id == c }) { return t }
        let text = " " + name.lowercased().map { $0.isLetter || $0.isNumber ? String($0) : " " }.joined() + " "
        // Short words must match whole ("cat", "test"), longer ones may have an ending ("exams").
        return all.first { $0.words.contains { text.contains(" " + $0 + ($0.count > 4 ? "" : " ")) } } ?? calendar
    }
}

// MARK: - Artwork

/// Corner curve of macOS desktop widgets. It stays the same at every widget size, as theirs does.
let corner: CGFloat = 24
func rounded(_ height: CGFloat) -> RoundedRectangle { RoundedRectangle(cornerRadius: min(corner, height * 0.4), style: .continuous) }

let cardWidth: CGFloat = 290
let heroHeight: CGFloat = 184

struct Art: View, Equatable {
    let k: CGFloat   // size of the widget, 1 = normal
    let theme: Theme
    let days: Int
    let when: Date

    var body: some View {
        Canvas { context, size in
            var g = context
            g.scaleBy(x: k, y: k)
            let w = size.width / k, h = size.height / k
            g.fill(Path(CGRect(x: 0, y: 0, width: w, height: h)), with: .color(theme.paper))
            switch theme.id {
            case "exam": notebook(g, w, h)
            case "birthday": present(g, w, h)
            case "newyear": fireworks(g, w, h)
            case "travel": airmail(g, w, h)
            case "deadline": tape(g, w, h)
            case "festival": garland(g, w, h)
            case "match": pitch(g, w, h)
            case "cricket": oval(g, w, h)
            case "show": ticket(g, w, h)
            default: month(g, w, h)
            }
        }
    }

    func circle(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) -> Path { Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)) }
    func box(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat, _ r: CGFloat = 0) -> Path { Path(roundedRect: CGRect(x: x, y: y, width: w, height: h), cornerRadius: r) }
    func line(_ pts: [(CGFloat, CGFloat)]) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: pts[0].0, y: pts[0].1))
        pts.dropFirst().forEach { p.addLine(to: CGPoint(x: $0.0, y: $0.1)) }
        return p
    }

    /// A squared notebook page at night, with a pencil underlining the days left.
    func notebook(_ g: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        let grid = ink(0x1B4261), coral = ink(0xFF6A4D)
        for x in stride(from: 11.0, to: w, by: 11) { g.stroke(line([(x, 0), (x, h)]), with: .color(grid), lineWidth: 0.7) }
        for y in stride(from: 8.0, to: h, by: 11) { g.stroke(line([(0, y), (w, y)]), with: .color(grid), lineWidth: 0.7) }
        g.stroke(line([(22, 0), (22, h)]), with: .color(coral), lineWidth: 1.6)
        let tip = CGPoint(x: w - 60, y: 138)
        var under = Path()
        under.move(to: CGPoint(x: 33, y: 141))
        under.addCurve(to: tip, control1: CGPoint(x: 95, y: 133), control2: CGPoint(x: 160, y: 146))
        g.stroke(under, with: .color(coral), style: StrokeStyle(lineWidth: 3.2, lineCap: .round))
        pencil(g, tip: tip, angle: 24)
    }

    func pencil(_ g: GraphicsContext, tip: CGPoint, angle: Double) {
        var p = g
        p.translateBy(x: tip.x, y: tip.y)
        p.rotate(by: .degrees(angle))
        let r: CGFloat = 14, wood: CGFloat = -36
        p.fill(box(-r, -190, r * 2, 190 + wood), with: .color(ink(0xFFB81F)))
        p.fill(box(-r, -190, 8, 190 + wood), with: .color(ink(0xFFD566)))
        p.fill(box(r - 8, -190, 8, 190 + wood), with: .color(ink(0xE08A00)))
        var cone = Path()
        cone.move(to: CGPoint(x: -r, y: wood - 1))
        for i in 0..<3 {
            let a = -r + CGFloat(i) * r * 2 / 3, b = a + r * 2 / 3
            cone.addQuadCurve(to: CGPoint(x: b, y: wood - 1), control: CGPoint(x: (a + b) / 2, y: wood - 12))
        }
        cone.addLine(to: CGPoint(x: 0, y: 0))
        cone.closeSubpath()
        p.fill(cone, with: .color(ink(0xF6DDB3)))
        p.fill(line([(-4.7, -12), (4.7, -12), (0, 0)]), with: .color(ink(0xFF6A4D)))
    }

    /// A wrapped present: tone-on-tone paper, a ribbon and a big bow.
    func present(_ g: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        let print = ink(0xA80F3D), gold = ink(0xFFC02E), shade = ink(0xE39A0B), deep = ink(0xB87400)
        // Confetti printed on the paper, in staggered rows
        for row in 0..<7 {
            for col in 0..<11 {
                let x = CGFloat(col) * 30 + (row % 2 == 0 ? 8 : 23), y = CGFloat(row) * 29 + 10
                var c = g
                c.translateBy(x: x, y: y)
                c.rotate(by: .degrees(Double((row * 47 + col * 71) % 180)))
                switch (row + col * 2) % 3 {
                case 0: c.fill(circle(0, 0, 3.4), with: .color(print))
                case 1: c.fill(box(-6, -1.8, 12, 3.6, 1.8), with: .color(print))
                default: c.fill(line([(-4.5, 4), (4.5, 4), (0, -4.5)]), with: .color(print))
                }
            }
        }
        let x = w - 66, y: CGFloat = 74
        g.fill(box(x - 14, 0, 28, h), with: .color(gold))
        g.fill(box(x - 14, 0, 4, h), with: .color(shade))
        g.fill(box(x + 10, 0, 4, h), with: .color(shade))
        for side in [-1.0, 1.0] {
            func p(_ dx: CGFloat, _ dy: CGFloat) -> CGPoint { CGPoint(x: x + dx * side, y: y + dy) }
            var tail = Path()
            tail.move(to: p(2, 2))
            tail.addQuadCurve(to: p(34, 66), control: p(26, 26))
            tail.addLine(to: p(38, 50)); tail.addLine(to: p(52, 54))
            tail.addQuadCurve(to: p(6, -4), control: p(38, 12))
            tail.closeSubpath()
            g.fill(tail, with: .color(shade))
            var loop = Path()
            loop.move(to: p(0, 0))
            loop.addCurve(to: p(52, -34), control1: p(14, -30), control2: p(34, -48))
            loop.addCurve(to: p(0, 4), control1: p(66, -16), control2: p(44, 16))
            loop.closeSubpath()
            g.fill(loop, with: .color(gold))
            var inside = Path()
            inside.move(to: p(12, -5))
            inside.addCurve(to: p(45, -26), control1: p(22, -22), control2: p(36, -34))
            inside.addCurve(to: p(12, -5), control1: p(52, -12), control2: p(32, 2))
            inside.closeSubpath()
            g.fill(inside, with: .color(deep))
        }
        g.fill(box(x - 11, y - 12, 22, 24, 7), with: .color(gold))
        g.fill(box(x - 4, y - 8, 2.5, 16, 1.2), with: .color(shade))
        g.fill(box(x + 2, y - 8, 2.5, 16, 1.2), with: .color(shade))
    }

    func fireworks(_ g: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        let gold = ink(0xE3B65B), cream = ink(0xF6EBCF), red = ink(0xD9583B)
        func burst(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat, _ rays: Int, _ c: Color) {
            for i in 0..<rays {
                let a = Double(i) / Double(rays) * 2 * .pi, long = i % 2 == 0, e = long ? r : r * 0.68
                let p = { (d: CGFloat) -> (CGFloat, CGFloat) in (x + CGFloat(cos(a)) * d, y + CGFloat(sin(a)) * d) }
                g.stroke(line([p(r * 0.24), p(e - 5)]), with: .color(c), style: StrokeStyle(lineWidth: long ? 2 : 1.2, lineCap: .round))
                let t = p(e)
                g.fill(circle(t.0, t.1, long ? 2.2 : 1.4), with: .color(c))
            }
        }
        burst(w - 72, 70, 54, 24, gold)
        burst(w - 25, 136, 27, 16, cream)
        burst(w - 108, 143, 20, 14, red)
    }

    func airmail(_ g: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        let red = ink(0xC8372D), blue = ink(0x1F4E8C), b: CGFloat = 9
        var edge = g
        var ring = Path(CGRect(x: 0, y: 0, width: w, height: h))
        ring.addPath(box(b, b, w - b * 2, h - b * 2, 15))
        edge.clip(to: ring, style: FillStyle(eoFill: true))
        for (i, x) in stride(from: -h, to: w + h, by: 18).enumerated() {
            edge.fill(line([(x, 0), (x + 10, 0), (x + 10 - h, h), (x - h, h)]), with: .color(i % 2 == 0 ? red : blue))
        }
        // Stamp
        let sx = w - 84, sy: CGFloat = 23, sw: CGFloat = 60, sh: CGFloat = 72
        g.fill(box(sx, sy, sw, sh), with: .color(ink(0xE2D9BF)))
        for i in 0...10 { for y in [sy, sy + sh] { g.fill(circle(sx + CGFloat(i) * 6, y, 1.8), with: .color(theme.paper)) } }
        for i in 0...12 { for x in [sx, sx + sw] { g.fill(circle(x, sy + CGFloat(i) * 6, 1.8), with: .color(theme.paper)) } }
        var s = g
        s.clip(to: box(sx + 6, sy + 6, sw - 12, sh - 12))
        s.fill(box(sx, sy, sw, sh), with: .color(ink(0xF0B44C)))
        s.fill(circle(sx + 40, sy + 24, 8), with: .color(red))
        s.fill(line([(sx, sy + 60), (sx + 22, sy + 24), (sx + 46, sy + 60)]), with: .color(ink(0x2F6F73)))
        s.fill(line([(sx + 22, sy + 24), (sx + 16, sy + 34), (sx + 21, sy + 31), (sx + 25, sy + 35), (sx + 29, sy + 34.5)]), with: .color(theme.paper))
        s.fill(line([(sx + 24, sy + 60), (sx + 44, sy + 36), (sx + 64, sy + 60)]), with: .color(ink(0x245457)))
        s.fill(box(sx, sy + 54, sw, 20), with: .color(blue))
        // Postmark
        let px = sx - 2, py = sy + 72
        for r in [22.0, 16.0] { g.stroke(circle(px, py, r), with: .color(theme.text.opacity(0.75)), lineWidth: 1.3) }
        g.draw(Text(stamp).font(.custom("Futura-Medium", size: 8.5)).foregroundColor(theme.text), at: CGPoint(x: px, y: py))
        for i in 0..<4 {
            var p = Path()
            let y = py - 11 + CGFloat(i) * 7
            p.move(to: CGPoint(x: px + 23, y: y))
            for k in 0..<3 {
                let x = px + 23 + CGFloat(k) * 18
                p.addCurve(to: CGPoint(x: x + 18, y: y), control1: CGPoint(x: x + 6, y: y - 5), control2: CGPoint(x: x + 12, y: y + 5))
            }
            g.stroke(p, with: .color(theme.text.opacity(0.75)), lineWidth: 1.3)
        }
    }
    var stamp: String {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_IN"); f.timeZone = indiaTime; f.dateFormat = "d MMM"
        return f.string(from: when)
    }

    func tape(_ g: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        func strip(_ cx: CGFloat, _ cy: CGFloat, _ angle: Double, _ base: Color, _ bar: Color) {
            var t = g
            t.translateBy(x: cx, y: cy)
            t.rotate(by: .degrees(angle))
            t.clip(to: box(-200, -15, 400, 30))
            t.fill(box(-200, -15, 400, 30), with: .color(base))
            for x in stride(from: -220.0, to: 220.0, by: 34.0) { t.fill(line([(x, 15), (x + 17, 15), (x + 34, -15), (x + 17, -15)]), with: .color(bar)) }
        }
        strip(w - 42, 92, 62, ink(0xFFFFFF), theme.text)
        strip(w - 30, 92, -52, ink(0xFFFFFF), ink(0xD7301F))
    }

    func garland(_ g: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        let orange = ink(0xF08A12), yellow = ink(0xF7C52B), leaf = ink(0x3F7A3A)
        let swags = 4, span = w / CGFloat(swags)
        for s in 0..<swags {
            for i in 0...8 {
                let t = CGFloat(i) / 8, x = (CGFloat(s) + t) * span, y = 3 + 4 * t * (1 - t) * 21
                g.fill(circle(x, y, 5.6), with: .color(i % 2 == 0 ? orange : yellow))
                g.fill(circle(x, y, 2), with: .color(i % 2 == 0 ? yellow : orange))
            }
        }
        for s in 1..<swags {
            let x = CGFloat(s) * span
            g.fill(line([(x - 5, 8), (x + 5, 8), (x, 25)]), with: .color(leaf))
        }
        // Diya
        let x = w - 60, y = h - 44
        var bowl = Path()
        bowl.move(to: CGPoint(x: x - 42, y: y - 3))
        bowl.addQuadCurve(to: CGPoint(x: x + 42, y: y - 3), control: CGPoint(x: x, y: y + 9))
        bowl.addQuadCurve(to: CGPoint(x: x - 42, y: y - 3), control: CGPoint(x: x, y: y + 54))
        g.fill(bowl, with: .color(ink(0xC9572B)))
        for i in -2...2 { g.fill(circle(x + CGFloat(i) * 11, y + 12 - CGFloat(i * i) * 1.4, 2.3), with: .color(yellow)) }
        func flame(_ s: CGFloat, _ c: Color) {
            var f = Path()
            f.move(to: CGPoint(x: x, y: y + 2 - 52 * s))
            f.addCurve(to: CGPoint(x: x, y: y + 2), control1: CGPoint(x: x + 8 * s, y: y - 30 * s), control2: CGPoint(x: x + 26 * s, y: y + 2))
            f.addCurve(to: CGPoint(x: x, y: y + 2 - 52 * s), control1: CGPoint(x: x - 26 * s, y: y + 2), control2: CGPoint(x: x - 8 * s, y: y - 30 * s))
            g.fill(f, with: .color(c))
        }
        flame(1, orange); flame(0.62, yellow); flame(0.3, theme.text)
    }

    func mow(_ g: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        for i in stride(from: 0, to: 10, by: 2) { g.fill(box(CGFloat(i) * w / 10, 0, w / 10, h), with: .color(ink(0x256236))) }
    }
    func pitch(_ g: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        mow(g, w, h)
        let chalk = GraphicsContext.Shading.color(ink(0xFFFFFF, 0.9)), m = h / 2
        g.stroke(box(-30, 8, w + 22, h - 16, 16), with: chalk, lineWidth: 2)
        g.stroke(box(w - 70, m - 56, 62, 112), with: chalk, lineWidth: 2)
        g.stroke(box(w - 32, m - 27, 24, 54), with: chalk, lineWidth: 2)
        g.fill(circle(w - 50, m, 2.5), with: chalk)
        var d = Path()
        d.addArc(center: CGPoint(x: w - 50, y: m), radius: 34, startAngle: .degrees(126), endAngle: .degrees(234), clockwise: false)
        g.stroke(d, with: chalk, lineWidth: 2)
    }
    func oval(_ g: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        mow(g, w, h)
        let cx = w - 70, m = h / 2, chalk = GraphicsContext.Shading.color(.white)
        g.stroke(Path(ellipseIn: CGRect(x: cx - 58, y: m - 80, width: 116, height: 160)), with: chalk, style: StrokeStyle(lineWidth: 2, dash: [7, 5]))
        g.fill(box(cx - 13, m - 50, 26, 100), with: .color(ink(0xD9B77E)))
        for s in [-1.0, 1.0] {
            let y = m + 38 * s
            g.stroke(line([(cx - 13, y), (cx + 13, y)]), with: chalk, lineWidth: 1.5)
            for i in -1...1 { g.fill(circle(cx + CGFloat(i) * 4, y + 5 * s, 1.5), with: .color(ink(0x3B2414))) }
        }
        g.fill(circle(cx + 27, m + 20, 6), with: .color(ink(0xB3261E)))
        g.stroke(line([(cx + 23, m + 16), (cx + 31, m + 24)]), with: chalk, style: StrokeStyle(lineWidth: 1.2, dash: [1.5, 1.5]))
    }

    func ticket(_ g: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        let x = w - 78
        g.fill(box(x, 0, 78, h), with: .color(ink(0xF9E3C4)))
        g.stroke(line([(x, 12), (x, h - 10)]), with: .color(theme.text), style: StrokeStyle(lineWidth: 1.5, dash: [4, 4]))
        let bars: [CGFloat] = [3, 1, 2, 4, 1, 1, 3, 2, 1, 4, 2, 1, 3, 1, 2, 2, 4, 1, 2, 3, 1, 1, 4, 2, 3, 1, 2, 1, 4, 2]
        var y: CGFloat = 20
        for (i, b) in bars.enumerated() where y + b < h - 20 {
            if i % 2 == 0 { g.fill(box(w - 34, y, 20, b * 1.7), with: .color(theme.text)) }
            y += b * 1.7 + (i % 2 == 0 ? 0 : 0.6)
        }
        var t = g
        t.translateBy(x: x + 23, y: h / 2)
        t.rotate(by: .degrees(-90))
        t.draw(Text("Admit one").font(.custom("Superclarendon-Bold", size: 19)).foregroundColor(theme.text), at: .zero)
    }

    /// The event's own month, with its day ringed.
    func month(_ g: GraphicsContext, _ w: CGFloat, _ h: CGFloat) {
        let red = ink(0xD3321F)
        g.fill(box(0, 0, w, 36), with: .color(red))
        var c = Calendar(identifier: .gregorian)
        c.timeZone = indiaTime
        let day = c.component(.day, from: when), count = c.range(of: .day, in: .month, for: when)!.count
        let first = c.date(byAdding: .day, value: 1 - day, to: when)!
        let offset = (c.component(.weekday, from: first) + 5) % 7   // weeks start on Monday
        let x0 = w - 119, y0: CGFloat = 62
        for d in 1...count {
            let i = d - 1 + offset, p = CGPoint(x: x0 + CGFloat(i % 7) * 16.5, y: y0 + CGFloat(i / 7) * 18)
            if d == day { g.fill(circle(p.x, p.y, 8.5), with: .color(red)) }
            g.draw(Text("\(d)").font(.custom("AvenirNextCondensed-DemiBold", size: 11))
                .foregroundColor(d == day ? .white : i % 7 == 6 ? red : theme.text), at: p)
        }
    }
}

/// Ticket edges have a bite at each end of the tear line.
struct CardShape: Shape {
    let k: CGFloat
    let theme: Theme
    func path(in r: CGRect) -> Path {
        let p = rounded(r.height).path(in: r)
        guard theme.id == "show" else { return p }
        var bites = Path()
        for y in [r.minY, r.maxY] { bites.addEllipse(in: CGRect(x: r.maxX - 86 * k, y: y - 8 * k, width: 16 * k, height: 16 * k)) }
        return p.subtracting(bites)
    }
}

// MARK: - View

struct Clock: View {
    let left: (days: Int, clock: String)
    let theme: Theme
    let size: CGFloat   // already scaled
    var body: some View {
        let parts = left.clock.split(separator: ":").map(String.init)
        HStack(alignment: .firstTextBaseline, spacing: size * 0.3) {
            ForEach(0..<3, id: \.self) { i in
                HStack(alignment: .firstTextBaseline, spacing: 1.5) {
                    // The hidden zeros hold the width, so the digits don't shuffle about.
                    Text("00").hidden().overlay(alignment: .trailing) { Text(parts[i]).fixedSize() }
                        .font(.custom(theme.nameFont, size: size))
                    Text(["h", "m", "s"][i]).font(.custom(theme.nameFont, size: size * 0.72)).foregroundStyle(theme.soft)
                }
            }
        }
        .monospacedDigit()
    }
}

struct WidgetView: View {
    @ObservedObject var model: Model
    var k: CGFloat { model.scale }
    static let dateStyle: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_IN")
        f.timeZone = indiaTime
        f.dateFormat = "EEE d MMM, h:mm a"
        return f
    }()

    var body: some View {
        let events = model.upcoming
        VStack(spacing: 6 * k) {
            if let next = events.first { hero(next) } else { empty }
            ForEach(events.dropFirst().prefix(5)) { strip($0) }
            if events.count > 6 { note("\(events.count - 6) more") }
            if let p = model.problem { note(p) }
        }
        .frame(width: cardWidth * k)
        .fixedSize()
        .overlay(alignment: .bottomTrailing) { if model.hovering && !model.locked { grip } }
        .overlay(alignment: .topTrailing) { if model.hovering { plus } }
        .environment(\.colorScheme, .light)
    }

    func hero(_ e: Upcoming) -> some View {
        let left = split(e.when, from: model.now), t = e.theme
        return VStack(alignment: .leading, spacing: 0) {
            Text(e.name).font(.custom(t.titleFont ?? t.nameFont, size: t.titleSize * k)).lineLimit(1).truncationMode(.tail)
                .foregroundStyle(t.id == "calendar" ? .white : t.text)
                .frame(width: (t.id == "calendar" ? 254 : t.id == "exam" ? 190 : 160) * k, alignment: .leading)
            Text(Self.dateStyle.string(from: e.when)).font(.custom(t.nameFont, size: 12 * k)).foregroundStyle(t.soft)
                .padding(.top, (t.id == "calendar" ? 13 : t.titleFont != nil ? 5 : 2) * k)
            Spacer(minLength: 0)
            HStack(alignment: .firstTextBaseline, spacing: 5 * k) {
                Text("\(left.days)").foregroundStyle(t.id == "exam" ? t.soft : t.text).font(.custom(t.numberFont, size: t.numberSize * (left.days > 99 ? 0.78 : 1) * k)).monospacedDigit()
                Text(left.days == 1 ? "day" : "days").font(.custom(t.nameFont, size: 17 * k))
            }
            .frame(height: 62 * k)
            Spacer(minLength: 0)
            Clock(left: left, theme: t, size: 18 * k)
        }
        .foregroundStyle(t.text)
        .padding(.top, t.top * k)
        .padding(.bottom, (t.id == "travel" ? 20 : 15) * k)
        .padding(.leading, t.left * k)
        .frame(width: cardWidth * k, height: heroHeight * k, alignment: .topLeading)
        .background(Art(k: k, theme: t, days: left.days, when: e.when).equatable())
        .clipShape(CardShape(k: k, theme: t))
        .accessibilityElement(children: .combine)
    }

    func strip(_ e: Upcoming) -> some View {
        let left = split(e.when, from: model.now), t = e.theme
        return VStack(alignment: .leading, spacing: 3 * k) {
            Text(e.name).font(.custom(t.nameFont, size: 13 * k)).lineLimit(1)
            HStack(alignment: .firstTextBaseline) {
                Text("\(left.days) \(left.days == 1 ? "day" : "days")").font(.custom(t.nameFont, size: 15 * k)).monospacedDigit()
                Spacer()
                Clock(left: left, theme: t, size: 13 * k)
            }
        }
        .foregroundStyle(t.text)
        .padding(.horizontal, 18 * k)
        .frame(width: cardWidth * k, height: 54 * k)
        .background(t.paper)
        .clipShape(rounded(54 * k))
        .accessibilityElement(children: .combine)
    }

    /// Opens the Events window. HostView handles the click.
    static let plusArea = CGRect(x: 14, y: 14, width: 30, height: 30)   // from the top right corner
    var plus: some View {
        Image(systemName: "plus").font(.system(size: 14, weight: .bold)).foregroundStyle(.white)
            .frame(width: 30, height: 30).background(Circle().fill(.black.opacity(0.78)))
            .padding(14)
            .accessibilityLabel("Add event")
    }

    /// Shown under the pointer, so it is clear the widget can be resized.
    var grip: some View {
        Canvas { g, _ in
            g.fill(Path(roundedRect: CGRect(x: 0, y: 0, width: 18, height: 18), cornerRadius: 5), with: .color(.black.opacity(0.7)))
            for d in [5.0, 9.0] {
                var p = Path()
                p.move(to: CGPoint(x: 14, y: 14 - d)); p.addLine(to: CGPoint(x: 14 - d, y: 14))
                g.stroke(p, with: .color(.white), style: StrokeStyle(lineWidth: 1.5, lineCap: .round))
            }
        }
        .frame(width: 18, height: 18).padding(4)
        .accessibilityHidden(true)
    }

    func note(_ text: String) -> some View {
        Text(text).font(.custom("AvenirNextCondensed-DemiBold", size: 13 * k)).foregroundStyle(ink(0x1B1B1B))
            .padding(.horizontal, 18 * k)
            .frame(width: cardWidth * k, height: 30 * k, alignment: .leading)
            .background(ink(0xFCFCFA)).clipShape(rounded(30 * k))
    }

    var empty: some View {
        VStack(alignment: .leading, spacing: 3 * k) {
            Text("No upcoming events").font(.custom("AvenirNextCondensed-Heavy", size: 17 * k))
            Text("Click here to add one.").font(.custom("AvenirNextCondensed-DemiBold", size: 13 * k))
        }
        .foregroundStyle(ink(0x1B1B1B))
        .padding(18 * k)
        .frame(width: cardWidth * k, alignment: .leading)
        .background(ink(0xFCFCFA)).clipShape(rounded(80 * k))
    }
}

// MARK: - Events window

/// Changes events.json. Every change starts from what is in the file at that moment.
final class Editor: ObservableObject {
    struct Row: Identifiable { let id: Int; let event: Event; let when: Date? }

    @Published var rows: [Row] = []
    @Published var name = ""
    @Published var when = Date()
    @Published var look = ""            // empty means picked from the name
    @Published var editing: Event?      // nil while adding a new event
    @Published var removed: (event: Event, index: Int)?
    @Published var message: String?
    var changed: () -> Void = {}

    static let stamp: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = indiaTime; f.dateFormat = "yyyy-MM-dd HH:mm"
        return f
    }()

    private func read() -> [Event]? {
        guard let data = try? Data(contentsOf: eventsURL) else { return [] }   // no file yet
        let list = decode(data)
        if list == nil { message = "The events file has a typo, so nothing was changed. Fix it with Open File." }
        return list
    }
    private func write(_ list: [Event]) -> Bool {
        let e = JSONEncoder()
        e.outputFormatting = [.withoutEscapingSlashes, .sortedKeys]
        let lines = list.compactMap { try? e.encode($0) }.map { "  " + String(decoding: $0, as: UTF8.self) }
        do {
            try FileManager.default.createDirectory(at: eventsURL.deletingLastPathComponent(), withIntermediateDirectories: true)
            try ("[\n" + lines.joined(separator: ",\n") + "\n]\n").write(to: eventsURL, atomically: true, encoding: .utf8)
        } catch {
            message = "Couldn't save: \(error.localizedDescription)"
            return false
        }
        message = nil
        reload()
        changed()
        return true
    }

    func reload() {
        guard let list = read() else { return }
        rows = list.enumerated().map { Row(id: $0.offset, event: $0.element, when: parseDate($0.element.date)) }
            .sorted { ($0.when ?? .distantFuture) < ($1.when ?? .distantFuture) }
    }

    func startNew() {
        editing = nil
        name = ""
        look = ""
        var c = Calendar(identifier: .gregorian)
        c.timeZone = indiaTime
        when = c.date(bySettingHour: 9, minute: 0, second: 0, of: Date().addingTimeInterval(86400))!
    }
    func start(_ row: Row) {
        editing = row.event
        name = row.event.name
        look = Theme.all.first { $0.id == row.event.theme?.lowercased() }?.id ?? ""
        when = row.when ?? Date().addingTimeInterval(86400)
    }

    var trimmed: String { name.trimmingCharacters(in: .whitespacesAndNewlines) }
    var canSave: Bool { !trimmed.isEmpty && when > Date() }

    func save() {
        guard canSave, var list = read() else { return }
        let event = Event(name: trimmed, date: Self.stamp.string(from: when), theme: look.isEmpty ? nil : look)
        if let old = editing, let i = list.firstIndex(of: old) { list[i] = event } else { list.append(event) }
        if write(list) { removed = nil; startNew() }
    }
    func delete(_ row: Row) {
        guard var list = read(), let i = list.firstIndex(of: row.event) else { return }
        list.remove(at: i)
        if write(list) {
            removed = (row.event, i)
            if editing == row.event { startNew() }
        }
    }
    func undo() {
        guard let r = removed, var list = read() else { return }
        list.insert(r.event, at: min(r.index, list.count))
        if write(list) { removed = nil }
    }
}

struct EventsView: View {
    @ObservedObject var editor: Editor
    static let looks = [("exam", "Exam"), ("birthday", "Birthday"), ("newyear", "New Year"), ("travel", "Trip"), ("festival", "Festival or wedding"),
                        ("match", "Football"), ("cricket", "Cricket"), ("show", "Movie or concert"), ("deadline", "Deadline"), ("calendar", "Calendar")]

    var body: some View {
        HStack(alignment: .top, spacing: 0) {
            form.frame(width: 220).padding(20)
            Divider()
            list.frame(width: 290)
        }
        .frame(height: 400)
        .environment(\.timeZone, indiaTime)
        .environment(\.locale, Locale(identifier: "en_IN"))
    }

    var form: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(editor.editing == nil ? "New event" : "Edit event").font(.title3.weight(.semibold))
            TextField("Event name", text: $editor.name).textFieldStyle(.roundedBorder).controlSize(.large)
                .onSubmit { editor.save() }
            DatePicker("Date", selection: $editor.when, displayedComponents: .date).datePickerStyle(.graphical).labelsHidden()
            DatePicker("Time", selection: $editor.when, displayedComponents: .hourAndMinute).datePickerStyle(.stepperField)
            Picker("Look", selection: $editor.look) {
                Text("Match the name").tag("")
                Divider()
                ForEach(Self.looks, id: \.0) { Text($0.1).tag($0.0) }
            }
            Spacer(minLength: 0)
            HStack {
                Button(editor.editing == nil ? "Add Event" : "Save Changes") { editor.save() }
                    .keyboardShortcut(.defaultAction).disabled(!editor.canSave)
                if editor.editing != nil { Button("Cancel") { editor.startNew() }.keyboardShortcut(.cancelAction) }
                if !editor.trimmed.isEmpty && editor.when <= Date() {
                    Text("Pick a later time").font(.callout).foregroundStyle(.secondary)
                }
            }
        }
    }

    var list: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Your events").font(.title3.weight(.semibold)).padding(.horizontal, 20).padding(.top, 20).padding(.bottom, 8)
            if editor.rows.isEmpty { Text("Events you add will show up here.").foregroundStyle(.secondary).padding(.horizontal, 20) }
            ScrollView {
                VStack(spacing: 2) { ForEach(editor.rows) { row($0) } }.padding(.horizontal, 12)
            }
            if let r = editor.removed {
                HStack {
                    Text("Deleted \(r.event.name)").lineLimit(1)
                    Spacer()
                    Button("Undo") { editor.undo() }
                }
                .padding(.horizontal, 20).padding(.vertical, 12)
            }
            if let m = editor.message { Text(m).foregroundStyle(.red).fixedSize(horizontal: false, vertical: true).padding(20) }
        }
    }

    func row(_ r: Editor.Row) -> some View {
        let t = Theme.pick(r.event.name, chosen: r.event.theme), passed = (r.when ?? .distantFuture) <= Date()
        return HStack(spacing: 10) {
            RoundedRectangle(cornerRadius: 5, style: .continuous).fill(t.id == "calendar" ? ink(0xD3321F) : t.paper)
                .overlay(RoundedRectangle(cornerRadius: 5, style: .continuous).strokeBorder(Color.primary.opacity(0.3), lineWidth: 1))
                .frame(width: 9, height: 34)
            VStack(alignment: .leading, spacing: 1) {
                Text(r.event.name).fontWeight(.medium).lineLimit(1)
                Text(r.when.map { WidgetView.dateStyle.string(from: $0) + (passed ? ", passed" : "") } ?? "Date not understood")
                    .font(.callout).foregroundStyle(.secondary)
            }
            Spacer(minLength: 4)
            Button { editor.start(r) } label: { Image(systemName: "pencil").frame(width: 24, height: 24) }
                .help("Edit").accessibilityLabel("Edit \(r.event.name)")
            Button { editor.delete(r) } label: { Image(systemName: "trash").frame(width: 24, height: 24) }
                .help("Delete").accessibilityLabel("Delete \(r.event.name)")
        }
        .buttonStyle(.borderless)
        .padding(.horizontal, 8).padding(.vertical, 6)
        .background(RoundedRectangle(cornerRadius: 8, style: .continuous).fill(Color.primary.opacity(editor.editing == r.event ? 0.08 : 0)))
    }
}

// MARK: - Window

/// Which sides of the widget are being pulled.
struct Pull { var left = false, right = false, top = false, bottom = false
    var any: Bool { left || right || top || bottom }
}

final class HostView: NSHostingView<WidgetView> {
    var menuProvider: (() -> NSMenu)?
    var onHover: ((Bool) -> Void)?
    var onOpen: (() -> Void)?
    var locked = false
    var onResize: ((Pull, NSEvent) -> Void)?

    override func hitTest(_ point: NSPoint) -> NSView? { super.hitTest(point) == nil ? nil : self }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func rightMouseDown(with event: NSEvent) {
        if let m = menuProvider?() { NSMenu.popUpContextMenu(m, with: event, for: self) }
    }

    func pull(at p: NSPoint) -> Pull {   // window coordinates, origin bottom left
        let s = bounds.size, corner: CGFloat = 22, edge: CGFloat = 7
        let nearX = min(p.x, s.width - p.x), nearY = min(p.y, s.height - p.y)
        let isCorner = nearX < corner && nearY < corner
        return Pull(left: p.x < (isCorner ? corner : edge), right: s.width - p.x < (isCorner ? corner : edge),
                    top: s.height - p.y < (isCorner ? corner : edge), bottom: p.y < (isCorner ? corner : edge))
    }
    override func mouseDown(with event: NSEvent) {
        let at = event.locationInWindow, fromCorner = CGPoint(x: bounds.width - at.x, y: bounds.height - at.y)
        if event.clickCount == 2 || rootView.model.upcoming.isEmpty || WidgetView.plusArea.contains(fromCorner) {
            onOpen?()
            return
        }
        if locked { return }
        let p = pull(at: event.locationInWindow)
        if p.any { onResize?(p, event) } else { window?.performDrag(with: event) }
    }

    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        trackingAreas.filter { $0.owner === self && $0.userInfo?["pointer"] != nil }.forEach(removeTrackingArea)
        addTrackingArea(NSTrackingArea(rect: .zero, options: [.activeAlways, .inVisibleRect, .mouseMoved, .mouseEnteredAndExited],
                                       owner: self, userInfo: ["pointer": true]))
    }
    override func mouseEntered(with event: NSEvent) { onHover?(true) }
    override func mouseExited(with event: NSEvent) { onHover?(false); NSCursor.arrow.set() }
    override func mouseMoved(with event: NSEvent) {
        if locked { NSCursor.arrow.set(); return }
        let p = pull(at: event.locationInWindow)
        if !p.any { NSCursor.openHand.set() }
        else if !p.top && !p.bottom { NSCursor.resizeLeftRight.set() }
        else if !p.left && !p.right { NSCursor.resizeUpDown.set() }
        else { NSCursor.crosshair.set() }
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    let model = Model()
    let editor = Editor()
    var eventsWindow: NSWindow?
    var panel: NSPanel!
    var host: HostView!
    var timer: Timer?

    var onTop: Bool {
        get { UserDefaults.standard.object(forKey: "floatAboveApps") as? Bool ?? false }
        set { UserDefaults.standard.set(newValue, forKey: "floatAboveApps"); applyLevel() }
    }

    func applicationDidFinishLaunching(_ n: Notification) {
        if !FileManager.default.fileExists(atPath: eventsURL.path) {
            try? FileManager.default.createDirectory(at: eventsURL.deletingLastPathComponent(), withIntermediateDirectories: true)
            try? sampleJSON.write(to: eventsURL, atomically: true, encoding: .utf8)
        }
        model.tick()

        host = HostView(rootView: WidgetView(model: model))
        host.menuProvider = { [weak self] in self?.makeMenu() ?? NSMenu() }
        host.locked = locked
        model.locked = locked
        host.onOpen = { [weak self] in self?.showEvents() }
        editor.changed = { [weak self] in self?.model.tick(); DispatchQueue.main.async { self?.resize() } }
        NSApp.mainMenu = editMenu()
        host.onHover = { [weak self] in self?.model.hovering = $0 }
        host.onResize = { [weak self] in self?.trackResize($0, $1) }
        let size = host.fittingSize
        panel = NSPanel(contentRect: NSRect(origin: .zero, size: size),
                        styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = true
        panel.hidesOnDeactivate = false
        panel.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]

        panel.contentView = host

        if !panel.setFrameUsingName("CountdownWidget"), let v = NSScreen.main?.visibleFrame {
            panel.setFrameOrigin(NSPoint(x: v.maxX - size.width - 20, y: v.maxY - size.height - 20))
        }
        panel.setFrameAutosaveName("CountdownWidget")
        applyLevel()
        resize()
        panel.orderFrontRegardless()

        let t = Timer(timeInterval: 1, repeats: true) { [weak self] _ in
            self?.model.tick()
            DispatchQueue.main.async { self?.resize() }
        }
        t.tolerance = 0.05
        RunLoop.main.add(t, forMode: .common)
        timer = t
    }

    /// While locked, the widget can't be dragged or resized with the pointer.
    var locked: Bool {
        get { UserDefaults.standard.object(forKey: "locked") as? Bool ?? false }
        set { UserDefaults.standard.set(newValue, forKey: "locked"); host.locked = newValue; model.locked = newValue }
    }
    @objc func toggleLock() { locked.toggle() }

    /// Normally just above the desktop icons and behind every app window.
    func applyLevel() {
        panel.level = onTop ? .floating
            : NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) + 1)
    }

    /// Fit the content, keeping the top edge where the user put it.
    func resize() {
        let s = host.fittingSize
        var f = panel.frame
        guard s.width > 0, abs(s.height - f.height) > 0.5 || abs(s.width - f.width) > 0.5 else { return }
        f.origin.y += f.height - s.height
        f.size = s
        panel.setFrame(f, display: true)
        DispatchQueue.main.async { self.panel.invalidateShadow() }
    }

    /// Follows the pointer until the button is released. The opposite side stays put.
    func trackResize(_ pull: Pull, _ down: NSEvent) {
        let start = panel.frame, scale = model.scale, from = panel.convertPoint(toScreen: down.locationInWindow)
        while let e = panel.nextEvent(matching: [.leftMouseDragged, .leftMouseUp]), e.type != .leftMouseUp {
            let at = panel.convertPoint(toScreen: e.locationInWindow)
            let dx = pull.right ? at.x - from.x : pull.left ? from.x - at.x : 0
            let dy = pull.top ? at.y - from.y : pull.bottom ? from.y - at.y : 0
            let byWidth = 1 + dx / start.width, byHeight = 1 + dy / start.height
            let factor = abs(byWidth - 1) > abs(byHeight - 1) ? byWidth : byHeight
            setScale(scale * factor, from: start, at: scale, keepRight: pull.left, keepBottom: pull.top)
        }
        resize()
    }

    func setScale(_ wanted: CGFloat, from start: NSRect, at old: CGFloat, keepRight: Bool = false, keepBottom: Bool = false) {
        let k = min(3, max(0.6, wanted)), f = k / old
        model.scale = k
        UserDefaults.standard.set(Double(k), forKey: "scale")
        let size = NSSize(width: start.width * f, height: start.height * f)
        panel.setFrame(NSRect(x: keepRight ? start.maxX - size.width : start.minX,
                              y: keepBottom ? start.minY : start.maxY - size.height,
                              width: size.width, height: size.height), display: true)
        DispatchQueue.main.async { self.panel.invalidateShadow() }
    }

    @objc func pickSize(_ item: NSMenuItem) {
        setScale(CGFloat(item.tag) / 100, from: panel.frame, at: model.scale)
        if let v = panel.screen?.visibleFrame {   // growing must not push it off the screen
            var f = panel.frame
            f.origin.x = max(v.minX, min(f.minX, v.maxX - f.width))
            f.origin.y = max(v.minY, min(f.minY, v.maxY - f.height))
            panel.setFrame(f, display: true)
        }
    }

    func makeMenu() -> NSMenu {
        let m = NSMenu()
        func add(_ title: String, _ action: Selector, on: Bool = false) {
            let i = NSMenuItem(title: title, action: action, keyEquivalent: "")
            i.target = self
            i.state = on ? .on : .off
            m.addItem(i)
        }
        add("Add or Edit Events…", #selector(showEvents))
        add("Open File", #selector(openFile))
        m.addItem(.separator())
        let sizes = NSMenu()
        for (title, percent) in [("Small", 75), ("Normal", 100), ("Large", 150), ("Extra Large", 200)] {
            let i = NSMenuItem(title: title, action: #selector(pickSize), keyEquivalent: "")
            i.target = self
            i.tag = percent
            i.state = Int((model.scale * 100).rounded()) == percent ? .on : .off
            sizes.addItem(i)
        }
        let size = NSMenuItem(title: "Size", action: nil, keyEquivalent: "")
        size.submenu = sizes
        m.addItem(size)
        add("Lock Position", #selector(toggleLock), on: locked)
        add("Keep on Top", #selector(toggleTop), on: onTop)
        add("Start at Login", #selector(toggleLogin), on: SMAppService.mainApp.status == .enabled)
        m.addItem(.separator())
        add("Quit", #selector(quit))
        return m
    }

    @objc func showEvents() {
        editor.reload()
        editor.removed = nil
        if eventsWindow?.isVisible != true { editor.startNew() }
        if eventsWindow == nil {
            let w = NSWindow(contentViewController: NSHostingController(rootView: EventsView(editor: editor)))
            w.title = "Countdown Events"
            w.styleMask = [.titled, .closable]
            w.isReleasedWhenClosed = false
            w.center()
            eventsWindow = w
        }
        NSApp.activate(ignoringOtherApps: true)
        eventsWindow?.makeKeyAndOrderFront(nil)
    }
    @objc func openFile() {
        let textEdit = URL(fileURLWithPath: "/System/Applications/TextEdit.app")
        NSWorkspace.shared.open([eventsURL], withApplicationAt: textEdit, configuration: NSWorkspace.OpenConfiguration())
    }
    /// Never shown, but it makes copy, paste, undo and Command-W work in the Events window.
    func editMenu() -> NSMenu {
        let bar = NSMenu(), item = NSMenuItem(), m = NSMenu(title: "Edit")
        for (t, a, k) in [("Undo", "undo:", "z"), ("Cut", "cut:", "x"), ("Copy", "copy:", "c"), ("Paste", "paste:", "v"),
                          ("Select All", "selectAll:", "a"), ("Close", "performClose:", "w")] {
            m.addItem(withTitle: t, action: Selector((a)), keyEquivalent: k)
        }
        item.submenu = m
        bar.addItem(item)
        return bar
    }
    @objc func toggleTop() { onTop.toggle() }
    @objc func toggleLogin() {
        let s = SMAppService.mainApp
        do {
            if s.status == .enabled { try s.unregister() } else { try s.register() }
            if s.status == .requiresApproval { SMAppService.openSystemSettingsLoginItems() }
        } catch {
            NSApp.activate(ignoringOtherApps: true)
            NSAlert(error: error).runModal()
        }
    }
    @objc func quit() { NSApp.terminate(nil) }
}

// MARK: - Start

if CommandLine.arguments.contains("--print") {
    let r = loadEvents(), now = Date()
    for e in r.events ?? [] where e.when > now {
        let l = split(e.when, from: now)
        print("\(e.name) | \(l.days) days | \(l.clock) | \(e.theme.id)")
    }
    if let p = r.problem { print("problem: \(p)") }
    exit(0)
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.accessory)
app.run()
