# Key inspector

What you select on the canvas opens on the right: with one key selected, that key's
settings; with several, what can be set for all of them. With nothing selected the
panel is closed. What can be done to the selection — mirror, rotate, duplicate… — is
[along its bottom](/guide/builder/overview#selection-toolbar).

![One key selected, with its settings on the right](/images/builder/inspector.webp)

It shows what the current [step](/guide/builder/overview#steps-bar) is about: in
**Layout** what the key is, what it does and where it sits; in **Wiring** its row,
column and own pin.

## Type

What the position _is_ (`keyboard.keys[i].element`):

| Type       | Adds                                                              |
| ---------- | ----------------------------------------------------------------- |
| **Key**    | A single binding per layer. **Round** draws it as a round button. |
| **Knob**   | Turn right, turn left and press bindings.                         |
| **Slider** | A level (volume, brightness…) or up / down keys.                  |

The panel's title says which it is, and under it its position, row and column. A knob,
a slider and a part also say how many pins they still need; click that to go to the
**Pins** step.

## Binding

For a **Key**, the **What it does · {layer}** section shows the current binding as
a cap preview with **Edit binding** and **Clear binding**. Editing opens the
[binding picker](/guide/builder/layers-and-bindings#the-binding-picker).

For a **Knob**, **What it does · {layer}** has three slots — **Rotate ↻
(CW)**, **Rotate ↺ (CCW)**, **Press**.

For a **Slider**, **What it does · {layer}** picks one of:

| Choice                                            | Sets                                                                                                                                                                                |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Volume**, **Screen brightness**                 | The computer's level, between **Bottom** and **Top** in **Steps**. Sent as up / down steps: the computer never reports its level back, so the two can drift until you reach an end. |
| **Backlight**, **RGB brightness**, **RGB colour** | The keyboard's own level, so the slider and the light always match.                                                                                                                 |
| **Keys you pick**                                 | **Slide up** and **Slide down** bindings, sent once per step (**Steps over the travel**), from the same picker as a key.                                                            |
| **Scroll**                                        | The mouse wheel.                                                                                                                                                                    |

Turn on **Motorized slider** for a fader with a motor: **Moves to** (the level
it sets, each layer's saved spot, a value from the app, or never), **Feel**
(smooth, notches, spring to centre) and **Touch stops the motor**. Its motor
and touch pins join the [Pins panel](/guide/builder/layout#pins). "A value from
the app" works while the app is running.

::: tip
Analog input is exported as firmware guidance; the board-side wiring is added
by hand.
:::

## Place

In key units: **X**, **Y**, **Width**, **Height** and **Angle °** with **Reset
angle**, plus quick widths (**1u**, **1.25u**, **1.5u**, **1.75u**, **2u**, **2.25u**,
**2.75u**, **6.25u**) and **2u tall**. These map to `x`/`y`/`w`/`h`/`r`. A key turns
about its middle; once turned, **Pivot X** / **Pivot Y** (→ `rx`/`ry`) appear.

## Matrix position {#matrix-wiring-row-column}

Set the key's electrical position (→ `matrix: [row, col]`):

- **Row** / **Column** dropdowns (each option shows its pin, e.g. `Row 2 · GP6`).
- Status line: _"Wired to {rowPin} × {colPin}"_ (e.g. **Wired to GP0 × GP8**).
- **Keep R2 · C5 when moved** — the key keeps this row and column wherever it
  moves (a lock shows on its cap). **Let it follow its position** hands it back
  to Auto.
- A red notice when another key uses the same slot — _"R2 · C5 is used twice"_.
- **Snap to grid on row/col change** and **Keep column stagger when snapping**.

## Direct GPIO pin

A single direct-wired GPIO for this key (→ `pin`), labelled by element:
**Direct GPIO pin (optional)** for a key, **Encoder pin A (direct)** for an
encoder, **ADC pin** for a slider. Placeholder `e.g. GP29`. Export metadata for
now.

## Layout variant

When the board has [layout variants](/guide/builder/overview#layout-variants),
a **Layout variant** dropdown tags the key into one (→ `variant`); the default is
**Common (all variants)**.

## Several keys

Select several keys (drag a marquee on empty canvas, or `Ctrl/Cmd + A`): the panel's
title counts them, and its settings apply to all of them.

| Step       | Controls                                                           |
| ---------- | ------------------------------------------------------------------ |
| **Layout** | **Reset to 1u**                                                    |
| **Wiring** | **Set all to row** + **Apply**; **Number columns from** + **By X** |

## Next

[Layers & bindings →](/guide/builder/layers-and-bindings)
