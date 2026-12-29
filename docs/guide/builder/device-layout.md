# Designing a device

Besides keyboards, the Builder lays out **mice, gamepads and flight sticks**.
You place the controls, and the Builder draws the body around them. Use it to
design a new device, or to re-draw one that Remappr could only show in a
generic layout.

![A new gamepad design in the Builder: the controls on the canvas, the body drawn around them, and the Layout panel with shell parameters and Add control](/images/builder/device-new.webp)

## Starting a design

Open the Builder from the Start Page. Below the keyboard starts, the start
dialog has **Or design a device**: **Mouse**, **Gamepad** or **Flight stick**.
Each starts from a stock layout of that form, named _"My mouse"_, _"My
gamepad"_ or _"My flight stick"_, and the dialog carries on through the same
five steps as a keyboard: **Firmware** (the targets that build this device),
**Features** (the same [feature cards](/guide/builder/identity-and-hardware#feature-cards)
as a keyboard, the ones that suit this kind of device marked **Suggested**),
**Controller & pins** (the board, and the keyboard's
[Pins panel](/guide/builder/layout#pins) with a pin per control: one per button,
two per wheel, an analog pin per stick axis or trigger, chip select and motion
for the sensor on SPI, a battery pin when the board can't read the battery
itself) and **Check**. Afterwards the same panel sits in the **Controller &
pins** group, the firmware's own settings (pointer, power, radio) in
**Firmware**.

The header has the design's name with the form and the number of controls under it,
e.g. _"Gamepad layout · 16 controls"_. The name opens the design's menu: **Save to
library**, **Open the library…**, **New design…**, **Add a layout variant** and **Edit
as JSON** (see [Layout JSON](#layout-json)). **Open in editor** opens the design in the
[device editor](/guide/devices/device-editor) as a session-only demo device, to try
bindings on it.

## Placing controls

Controls are placed in key units (1U = 19.05 mm), like keyboard keys.

| Do                   | To                                         |
| -------------------- | ------------------------------------------ |
| **Drag** a control   | Move it on the ¼U grid.                    |
| **Alt**-drag (**⌥**) | Place it freely, off the grid.             |
| **Arrow keys**       | Nudge it ¼U. **Shift**+arrow nudges 1U.    |
| **Delete**           | Remove it (new designs only).              |
| **R** / **Shift+R**  | Turn it 15° / back.                        |
| **M**                | Mirror it to the other side (new designs). |
| **Ctrl/⌘ + D**       | Copy it (new designs).                     |
| **Esc**              | Deselect.                                  |

### Steps, actions and search

A device has three of the keyboard's [steps](/guide/builder/overview#steps-bar):
**Layout** flags controls that cover most of another one shown with them, **Pins** (new
designs only) counts the pins still to set, and **Firmware** asks for a target.

A selected control opens on the right, with
[what can be done to it](/guide/builder/overview#selection-toolbar) along the bottom:
**Mirror to right side** / **left side** (a copy on the other side of the device's
centre line, rotation mirrored — greyed out when a control already sits there or it is
on the line), **Rotate**, **Duplicate** and **Delete**. Copies are named _"… copy"_ and
lose the printed marking. Re-drawing a connected device offers only **Rotate**.

**/** or the search button finds controls to add, the device's and its firmware's
settings, the header's actions and the selected control's edits, and every control by name.

### The Device panel

In the Layout step the left panel shows the whole device: its name, the number of
controls, the footprint, and the **shell parameters** that shape the body.

| Form             | Shell parameters                        |
| ---------------- | --------------------------------------- |
| **Mouse**        | Edge padding, palm length               |
| **Gamepad**      | Side padding, grip width, grip angle    |
| **Flight stick** | Grip padding, base padding, shaft width |

**Add control** adds one of each kind: Button, Scroll wheel, Analog stick,
Analog trigger, Directional pad, Optical sensor, Rotary encoder, Analog axis.
It lands on the canvas, ready to drag into place.

### The Control panel

Select a control to edit it:

- **Position (U)**: X, Y, width and height, with size presets.
- **Rotation**: the angle, in 5° steps, and **Reset**.
- **Shape**: how the control is drawn (round, pill, stick, d-pad, trigger…).
- **Shell**: which part of the body it sits on (a gamepad's body or top; a
  flight stick's head, shaft or base). The body refits around each zone.
  **On the edge / back** draws it outside the body, for side buttons and
  paddles.
- **Callout**: which side its callout goes in the device editor (**Auto**,
  **Left**, **Right**), and its **Name**.

### Layout variants

A new design can have more than one layout — say a gamepad with or without
back paddles. **Add a layout variant** in the design's menu adds the first, and the
bar over the canvas switches between them: picking one dims the controls that belong to the
others and fits the body to the ones left, and a control's **Layout variant**
tags it into one; the default is **Common (all variants)**.
The first variant is the device's default (`layouts` and each control's
`variant` in the layout JSON).

## Re-drawing a device

A device that did not report a layout opens in the device editor with a
generic drawing and a **Fix layout** button. **Edit layout** in the editor's
toolbar does the same for any device that allows it. Both open the Builder
on that device, in fix mode:

![Fix mode for the Vector Pad: the Re-drawing banner, and Apply to device in the header](/images/builder/device-fix.webp)

The banner reads _"Re-drawing **…** — move, resize and rename its controls;
its inputs stay the same."_ You can move, resize, rotate and rename controls,
but not add or remove them: the device has the inputs it has.

- **Apply to device** takes the drawing back to the device editor. A drawing
  that no longer fits the device's inputs is refused: _"This layout does not
  fit the device"_.
- **Default layout** drops your drawing and goes back to the device's own.

Remappr remembers an applied drawing for that device model, so the next time
it connects it is drawn your way.

## Layout JSON

**Layout JSON** (or **View / edit layout JSON** in the Layout panel) opens
_"Device layout"_: the whole layout as JSON, positions in key units, in the
same editor as the keymap's JSON. Mistakes are underlined as you type, and
**Ctrl/⌘+Space** suggests fields and values. Edit it and **Apply layout**, or
**Revert** to the drawing on the canvas. The JSON is checked again before it is
applied.

## Next

- [The device editor →](/guide/devices/device-editor)
- [Mice, controllers & more →](/guide/devices/overview)
