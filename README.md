# Countdown Widget

A small always-on-desktop countdown widget for macOS. Each upcoming event shows its name, the days left, and the hours, minutes and seconds left, updating live. Every event gets its own look, picked from its name.

![Themes](docs/themes.png)

## Install on a Mac

Needs macOS 13 or later.

1. Install the command line tools: open Terminal and run `xcode-select --install`. Click Install in the box that appears. Skip this if it says they are already installed.
2. Download the code:
   ```bash
   git clone https://github.com/onichan-27/countdown-widget.git
   cd countdown-widget
   ```
3. Build it. This takes under a minute and makes `Countdown.app`:
   ```bash
   ./build.sh
   ```
4. Start it:
   ```bash
   open Countdown.app
   ```
   If macOS says it can't verify the app, right-click `Countdown.app`, choose **Open**, then click **Open** again. The app is signed ad hoc, not by Apple.
5. Add your events with the **+** on the widget (see below).
6. To open it at every login, right-click the widget and turn on **Start at Login**. If macOS asks, allow it in System Settings under Login Items.
7. To quit, right-click the widget and choose **Quit**.

`build.sh` compiles `main.swift` with `swiftc`, so there is no Xcode project.

### Open it again after quitting

Double-click `Countdown.app`. To make that easier, put a shortcut on your Desktop by running this once from the `countdown-widget` folder:

```bash
ln -s "$PWD/Countdown.app" ~/Desktop/Countdown.app
```

Then double-click **Countdown** on your Desktop whenever you want the widget back. Keep the `countdown-widget` folder where it is, because the shortcut opens the app inside it. For one-click opening, drag the app to your Dock.

## Windows

The widget only runs on macOS: it uses Apple's Swift and AppKit and has no Windows version yet.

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
