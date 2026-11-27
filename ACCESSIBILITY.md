# Screen reader support in this VIA build

This is the VIA web app (`the-via/app`) patched so a keyboard can be configured
with a screen reader. It is an unofficial test build.

## Running it

Build it with Node.js 18 or later:

```
npm ci
npx via-keyboards public/definitions
npx vite build
```

Then serve the `dist` folder from `localhost` or over `https://`, for example
with `npx vite preview`, and open it in **Chrome or Edge**. VIA reaches the
keyboard over WebHID, which other browsers lack, and which browsers only allow
on secure origins (localhost counts). Press **Authorize device** and pick the
keyboard in the browser's device chooser.

## Connecting a keyboard

Until a keyboard is ready, the Configure page shows a **Connecting a keyboard**
section under the Authorize device button. It says which of these applies, and
reads it out when it changes:

* **Nothing connected yet.** Press Authorize device and pick the keyboard. If
  the keyboard is not in the browser's list, its firmware probably does not have
  VIA enabled.
* **VIA has no definition for the keyboard.** This is common for boards that
  are not in VIA's online database. Use **Load definition file…** to pick the
  keyboard's VIA `.json`, which keyboard makers usually offer as the "VIA file"
  or "VIA JSON". The keyboard then connects straight away, without authorizing
  it again. VIA remembers the file, so this is needed only once.
* **The file doesn't fit.** If the file is for a different keyboard (vendor or
  product ID don't match), is not valid JSON, or is the wrong definition
  version, the section says exactly that.
* **Vendor ID 0xFEED.** This is QMK's placeholder ID, and VIA refuses definition
  files for it. The firmware has to be rebuilt with its own vendor ID first.
* **Not a VIA keyboard.** The device didn't answer like VIA firmware. A
  wireless receiver, such as a Keychron Link, shows up in the browser's list
  next to the keyboard but does not answer. Choose the keyboard itself, on its
  USB cable. VIA drops its permission for the receiver, so it is reported only
  once.

Once the keymap has loaded you hear "*name* is connected and ready", and focus
moves to the keyboard grid.

## Using the keymap

The **Keymap** section has a **Keyboard** heading (press H in browse mode). Below
it is a grid with one row per physical row of keys, each key named after what it
does now: "Esc", "1", "Left bracket", "Caps Lock", "MO(1)".

| In the keyboard grid | |
|---|---|
| Arrow keys | Move between keys. Up and Down go to the key physically above or below. |
| Home / End | First or last key in the row; with Ctrl, the whole keyboard. |
| Page Up / Page Down | Previous or next layer, staying on the same key. |
| Enter | Go to the keycode list for the selected key. |

### Layers and Mac/Windows modes

Layers are named after what they do, worked out from the keymap: "Layer 2,
Windows layout", "Layer 3, Windows Fn layer". A layer reached by holding a key
is an Fn layer. A layer that nothing switches to is a base layout. With two base
layouts, Option before Command on the bottom row means Mac, and Windows key
before Alt means Windows.

Before the grid is a note saying which layer is shown and how it is reached
(for example "active while holding the key set to MO(3) on the Windows layout,
row 6 key 6"). After the note is a **Layer** list box. On Fn layers,
transparent keys say what they pass through to: "Transparent, passes through to
the Windows layout: Grave".

**Keychron keyboards** report which layout their Mac/Windows switch selects.
The keymap opens on that layer, and it is marked "keyboard is set to this" in
the layer list and on the layer buttons. Flip the switch and you hear "Your
keyboard switched to Layer 0, Mac layout". If you were looking at the old
layout, the view follows. The keyboard is asked every two seconds, using
Keychron's read-only `0xA3` command, and only Keychron keyboards are asked.

Changing a key announces the layer too: "Row 4 key 12 on the Windows layout set
to Caps Lock."

### Layer keys

The **Layers** category in the keycode list, and any layer key on the
keyboard, is named after what the key does and the layer it reaches. Its
description is one short sentence, based on QMK's documented behaviour,
followed by the QMK code:

| Name | Description |
|---|---|
| Hold for layer 3, Windows Fn layer | On only while held, like Fn. MO(3) |
| Toggle layer 1, Mac Fn layer | Press to turn on, press again to turn off. TG(1) |
| Hold or tap-lock layer 1, Mac Fn layer | Hold like Fn, or tap 5 times to lock it on. TT(1) |
| Next key from layer 3, Windows Fn layer | Press, then the next key comes from that layer. OSL(3) |
| Switch to layer 0, Mac layout | Turns off all other layers except the base layer. TO(0) |
| Set base layer to layer 2, Windows layout | Like a Mac/Windows switch. Lasts until power off. DF(2) |
| Space, or hold for layer 1, Mac Fn layer | Tap for Space, hold for the layer. LT(1,KC_SPC) |
| Fn1: hold for layer 1, Mac Fn layer | Held together with Fn2, gives layer 3 instead. FN_MO13 |

VIA lists layer keys for layers 0 to 9. Keys for layers your keyboard doesn't
have say "not on this keyboard".

Moving to a key selects it, the same as clicking it on the drawing. In browse
mode, NVDA's table commands (Ctrl+Alt+arrows) move by row and column, and Enter
on a key does the same as above.

| In the keycode list | |
|---|---|
| Arrow keys, Home, End | Move between keycodes. |
| Type letters | Jump to a keycode by name: "ca" finds Caps Lock. |
| Enter | Assign it to the selected key. |
| Escape | Back to the keyboard grid. |

Focus arrives on the key's current keycode, so you hear what it does now. After
an assignment you hear for example *"Row 4 key 12 set to Caps Lock. Next, row 5
key 1: Left Ctrl."* VIA moves on to the next key by itself (fast remap; this can
be turned off in Settings).

The categories (Basic, Media, Macro, Layers, Special, Lighting) are tabs before
the list. In **Special**, the last button, **Any**, opens a dialog where you can
type any QMK keycode, such as `KC_F13` or `LT(1,KC_SPC)`. Enter confirms and
Escape cancels.

Layers are a group of toggle buttons ("Layer 0 pressed"), and the sections
(Keymap, Layouts, Lighting, Macros, Save + Load) are tabs on the left.

## Use a second keyboard to navigate

A notice says this on first visit. VIA writes each change to the keyboard the
moment you make it. If you remap a key you are navigating with, or assign Reset,
the keyboard you are using can stop working halfway through. The Test tab and the
macro recorder also capture key presses, from every keyboard.

## What changed

* `src/components/a11y/` — the keyboard grid, a live region for announcements,
  a visually hidden helper, the second-keyboard notice, and the connection
  help with its **Load definition file** button (`connection-help.tsx`).
* `src/utils/layer-roles.ts` and `src/components/a11y/use-layer-info.ts`:
  layer names and roles, what transparent keys pass through to, and the
  Keychron default-layer poll (`getKeychronDefaultLayer` in
  `keyboard-api.ts`).
* `src/utils/definition-file.ts` — reads a definition file in either version
  and either format, and gives readable errors. The Design tab uses the same
  helpers.
* VIA used to revoke the browser's permission for a keyboard it had no
  definition for (`devicesThunks.ts`). It no longer does, so loading the file
  connects the keyboard without authorizing it again.
* **A device that never answers no longer stalls everything.** VIA waited
  forever for each reply (`keyboard-api.ts`, `shims/node-hid.ts`). A Keychron
  Link receiver accepts VIA's first query and never answers. Once it had been
  chosen in the device list, every later scan hung, and the keyboard beside it
  never connected. Replies now time out after 2 seconds. A device that fails is
  reported once and forgotten, and its warning only pops up if nothing else
  connected.
* **A keyboard listed after a silent device got the wrong protocol.** This bug
  is in VIA's original code (`devicesThunks.ts`). After dropping devices that
  failed, VIA read each remaining device's protocol version by its position in
  the shortened list. A keyboard listed after a silent receiver inherited the
  receiver's failure, was taken to need a V2 definition, and rejected its V3
  file as "no definition".
* VIA's own warning dialogs ("Keyboard definition needed", "Not a VIA
  keyboard") now have a name and their message as the description. Before
  this, a screen reader announced only "OK, button".
* `src/utils/spoken-keycode.ts` — readable names for keycodes: symbols as
  words, two-legend keys by their unshifted legend, "Keypad" prefixes, and
  descriptions with the QMK code.
* `src/utils/a11y-keyboard.ts` — rows by physical position, nearest key
  above or below, and focus handoff between the grid and the keycode list.
* The keycode picker (`keycode.tsx`): real buttons with one tab stop for the
  list, tabs for categories, type-ahead, Escape back to the grid, and
  announcements. A held Enter assigns once, not to every key in turn.
* The section menu and layer buttons have tab and toggle semantics, and the top
  navigation is made of real links. Before this they were `<span>`s, because
  wouter clones an element child instead of rendering an `<a>`.
* The "type a keycode" dialog is a real dialog. It focuses its field, Enter
  confirms, Escape closes, and focus returns to the button that opened it.
* Encoder controls say which action they set ("Rotate Clockwise: KC_VOLU").
* The on/off switches, list boxes and sliders in **Layouts**, custom menus
  (such as Keychron's Lighting menu), standard **Lighting** and **Settings**
  are named after the text beside them ("Split Backspace, checkbox"). Before,
  they had no name. The on/off switch also no longer drops focus to the top of
  the page every time it is toggled.
* In the Test tab, Tab and Enter/Space on links and buttons keep working, so
  you can leave it. They used to be swallowed.
* The 2D keyboard drawing is hidden from screen readers, since it has no text.
  The 3D one is left alone, because it contains the Authorize device button.
  Keyboard focus is visible again; the app had turned focus outlines off.

## Not done yet

* **Lighting**: the colour picker is still mouse-only. The other lighting
  controls are standard sliders and dropdowns.
* **Macros**: the macro editor has not been reviewed. Its text "script mode" is
  probably the easiest way in.
* **Key Tester**: it does not announce which keys have been tested.
* **Design** and **Debug** tabs: not touched.
