# Countdown Widget

A small always-on-desktop countdown widget for **macOS and Windows**. Each upcoming event shows its name, the days left, and the hours, minutes and seconds left, updating live. Every event gets its own look, picked from its name.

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

## Install on Windows

Needs Windows 10 or 11 (64-bit). Nothing to install first.

1. Open the [latest release](https://github.com/onichan-27/countdown-widget/releases/latest) and download **Countdown-win32-x64.zip** (about 150 MB).
2. Right-click the zip, choose **Extract All**, and extract it somewhere you'll keep it, such as your Documents folder.
3. Open the extracted folder and double-click **Countdown.exe**. The widget appears at the top right of your screen.
4. If Windows says **Windows protected your PC**, click **More info**, then **Run anyway**. The app isn't signed with a paid certificate, so Windows warns about every new app from an unknown publisher.
5. Add your events with the **+** on the widget (see below).
6. To open it at every login, right-click the widget and turn on **Start at Login**.
7. To quit, right-click the widget and choose **Quit**, or right-click the Countdown icon in the system tray near the clock.

![Themes on Windows](docs/windows-themes.png)

To open it again later, double-click `Countdown.exe`. Right-click it and choose **Send to**, then **Desktop (create shortcut)**, for a shortcut on your Desktop.

On Windows:

- It is an ordinary window with no title bar, so apps you open can cover it. Turn on **Keep on Top** to keep it in front. Click the Countdown icon in the system tray to bring it back.
- Your events are in `%APPDATA%\CountdownWidget\events.json`.
- Drag it to move it. Drag the small handle at the bottom right, or right-click and choose **Size**, to resize it.
- The Windows version uses open-licence fonts that look like the ones on the Mac. Their licences are in `windows/fonts`.

### Build it yourself on Windows, Mac or Linux

Needs [Node.js](https://nodejs.org) 20 or later.

```bash
cd windows
npm install
npm start          # run it
npm run package    # build dist/Countdown-win32-x64.zip
```

`npm test` checks the date and theme logic, and `npm run selftest` clicks through the Events window and checks the saved file.

## Adding events

Point at the widget and click **+**, or double-click it, or right-click and choose **Add or Edit Events**. Type a name, pick a date and time, and click **Add Event**. Events that have passed drop off by themselves.

![Events window](docs/events-window.png)

On Windows the same window looks like this:

![Events window on Windows](docs/windows-events.png)

On a Mac, events are stored in `~/Library/Application Support/CountdownWidget/events.json` (on Windows, `%APPDATA%\\CountdownWidget\\events.json`). You can also edit that file by hand (right-click, **Open File**); changes show up within a second:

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

- Drag to move it. On a Mac, drag an edge or corner to resize it; on both, use right-click, **Size**.
- On a Mac it sits on the desktop, behind app windows, on every Space. **Keep on Top** changes that.
- **Start at Login** is in the right-click menu.

## Notes

On a Mac, the first launch creates a sample `events.json`. Size and position are remembered in `~/Library/Preferences/local.countdown-widget.plist`.
