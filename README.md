# Countdown Widget

A small always-on-desktop countdown widget for macOS. Each upcoming event shows its name, the days left, and the hours, minutes and seconds left, updating live. Every event gets its own look, picked from its name.

![Themes](docs/themes.png)

## Build and run

Needs macOS 13 or later and the Xcode command line tools (`xcode-select --install`).

```bash
./build.sh
open Countdown.app
```

`build.sh` compiles `main.swift` with `swiftc` and signs the app ad hoc, so there is no Xcode project.

## Adding events

Point at the widget and click **+**, or double-click it, or right-click and choose **Add or Edit Events**. Type a name, pick a date and time, and click **Add Event**. Events that have passed drop off by themselves.

![Events window](docs/events-window.png)

Events are stored in `~/Library/Application Support/CountdownWidget/events.json`. You can also edit that file by hand (right-click, **Open File**); changes show up within a second:

```json
[
  { "name": "Gate Exam", "date": "2027-02-06 09:30" },
  { "name": "Maths", "date": "2027-03-01 09:30", "theme": "exam" }
]
```

Times are India time (Asia/Kolkata). The theme is optional.

## Themes

The look comes from words in the name, or from `"theme"`: `exam`, `birthday`, `newyear`, `travel`, `festival`, `match`, `cricket`, `show`, `deadline`, `calendar`.

## Using it

- Drag to move it. Drag an edge or corner, or use right-click, **Size**, to resize.
- It sits on the desktop, behind app windows, on every Space. **Keep on Top** changes that.
- **Start at Login** is in the right-click menu.

## Notes

The first launch creates a sample `events.json`. Size and position are remembered in `~/Library/Preferences/local.countdown-widget.plist`.
