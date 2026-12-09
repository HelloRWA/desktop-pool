import AppKit

// Renders a 512x512 Desktop Pool app icon: glossy 8-ball on green felt.
// Usage: swift make-icon.swift <output-png-path>

let size = 512
let outputPath = CommandLine.arguments[1]

let image = NSImage(size: NSSize(width: size, height: size))
image.lockFocus()

// Rounded-square felt background
let bgRect = NSRect(x: 0, y: 0, width: size, height: size)
NSBezierPath(roundedRect: bgRect, xRadius: 96, yRadius: 96).addClip()
let felt = NSGradient(colors: [
    NSColor(red: 0.09, green: 0.52, blue: 0.31, alpha: 1.0),
    NSColor(red: 0.03, green: 0.27, blue: 0.15, alpha: 1.0)
])!
felt.draw(in: bgRect, angle: -90)

// Black 8-ball body
let ballRect = NSRect(x: 96, y: 88, width: 320, height: 320)
let ballPath = NSBezierPath(ovalIn: ballRect)
NSColor(red: 0.06, green: 0.06, blue: 0.07, alpha: 1.0).setFill()
ballPath.fill()

// White number disc
let discRect = NSRect(x: 196, y: 188, width: 120, height: 120)
NSColor.white.setFill()
NSBezierPath(ovalIn: discRect).fill()

// Number 8
let paragraph = NSMutableParagraphStyle()
paragraph.alignment = .center
let attrs: [NSAttributedString.Key: Any] = [
    .font: NSFont.systemFont(ofSize: 92, weight: .heavy),
    .foregroundColor: NSColor(red: 0.05, green: 0.05, blue: 0.06, alpha: 1.0),
    .paragraphStyle: paragraph
]
NSString(string: "8").draw(in: NSRect(x: 196, y: 202, width: 120, height: 104), withAttributes: attrs)

// Glossy highlight
let glossRect = NSRect(x: 128, y: 296, width: 176, height: 104)
let gloss = NSGradient(colors: [
    NSColor(white: 1.0, alpha: 0.5),
    NSColor(white: 1.0, alpha: 0.0)
])!
gloss.draw(in: NSBezierPath(ovalIn: glossRect), angle: -90)

// Rim stroke
NSColor(white: 1, alpha: 0.12).setStroke()
ballPath.lineWidth = 4
ballPath.stroke()

image.unlockFocus()

guard
    let tiff = image.tiffRepresentation,
    let bitmap = NSBitmapImageRep(data: tiff),
    let png = bitmap.representation(using: .png, properties: [:])
else {
    fputs("failed to encode PNG\n", stderr)
    exit(1)
}
try png.write(to: URL(fileURLWithPath: outputPath))
print("icon written to \(outputPath)")
