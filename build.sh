#!/bin/zsh
# Rebuilds Countdown.app from main.swift
set -e
cd "${0:A:h}"
A=Countdown.app/Contents
mkdir -p $A/MacOS
swiftc -swift-version 5 -O main.swift -o $A/MacOS/Countdown
cat > $A/Info.plist <<'P'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>local.countdown-widget</string>
<key>CFBundleName</key><string>Countdown</string>
<key>CFBundleExecutable</key><string>Countdown</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>LSUIElement</key><true/>
</dict></plist>
P
codesign --force -s - Countdown.app
