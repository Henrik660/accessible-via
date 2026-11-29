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
| Hold for layer 1, Mac Fn layer, with Ctrl | On only while held, with Ctrl held too. LM(1,MOD_LCTL) |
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

Keys that send a modifier along with them are named in words, like every other
key:

| You type in Any | The key is called |
|---|---|
| `LCTL(KC_C)` | Ctrl + C |
| `LCTL(LSFT(KC_ESC))` | Ctrl + Shift + Esc |
| `RALT(KC_E)` | Right Alt + E |
| `MEH(KC_A)` | Ctrl + Shift + Alt + A |
| `MT(MOD_LCTL,KC_A)` | A, or hold for Ctrl (description: "Tap for A, hold for Ctrl.") |
| `OSM(MOD_LSFT)` | Next key with Shift |

The description ends with the QMK code as VIA writes it, which can be a
shorter alias than the one you typed: `C(KC_C)` for `LCTL(KC_C)`. VIA doesn't
accept QMK's mod-tap shorthand `LCTL_T(KC_A)`; type `MT(MOD_LCTL,KC_A)`.

Layers are a group of toggle buttons ("Layer 0 pressed"), and the sections
(Keymap, Layouts, Lighting, Macros, Save + Load) are tabs on the left.
Activating a section tab, even from browse mode, leaves focus on that tab, so
the next Tab goes into the section.

Above the section tabs are two menu buttons: **Host keyboard layout** (the
layout your computer uses, which sets how keys are named) and **Keyboard**
(which connected keyboard you are configuring, and Authorize New). Enter or
Down arrow opens one, with focus on the current choice. Up and Down move,
Enter chooses, and Escape closes it.

## Lighting

Every lighting control is reached with Tab, and every change goes to the
keyboard the moment you make it, the way Vial does it. On a Keychron V6 Max the
order after the **Lighting** tab is: the **Backlight** tab, **Lighting** (on or
off), **Brightness**, **Effect**, **Effect Speed** (only for effects that
move), and **Color** (only for effects that use one). In browse mode, H jumps
to the "Lighting: Backlight" heading just before them, and again to the
**Lighting keys** list after them.

* **Lighting** is a toggle button: NVDA says "pressed" while the lights are
  on. Space turns them off or back on, with the effect they had. It is the
  same as choosing "None" in **Effect**, which is how QMK switches the lights
  off.
* **Keys on the keyboard.** Each lighting control's description names the
  keys that change it, for the layout the keyboard is set to: Brightness says
  "Brightness up: Fn + W ... Brightness down: Fn + S ...". NVDA reads it after
  the control when you Tab to it. The **Lighting keys** list after the controls
  has all of them, for every layout, worked out from the keymap: "Lighting on
  or off: Fn + knob press; Fn + Tab". A key that only does it on the Mac or
  Windows layout says so. Knobs are included ("Fn + turn knob right").
* **The pane follows the keyboard.** While the Lighting tab is open the app
  asks the keyboard for its lighting settings every second. Press Fn + Tab on
  the keyboard and the toggle button changes to not pressed, and the app says
  "Lighting off". Brightness, effect and colour changes made with the keys
  are read out the same way ("Brightness 104", "Color: Blue, hue 240
  degrees..."). The control you are on is not read twice: NVDA already says
  its new value.
* **Other keyboards.** Everything here comes from the keyboard's own
  definition and keymap, so it changes with the keyboard:

  | Keyboard's lighting | What you get |
  |---|---|
  | None | No Lighting tab, no Lighting keycode category, nothing read in the background. |
  | RGB matrix (like the V6 Max) | As described above. |
  | RGB underglow | The toggle is called **Underglow**, and so is the list: "Underglow on or off". |
  | Single-colour backlight | No on/off toggle: VIA can't switch a plain backlight off, and its "Backlight Effect" list only turns breathing on or off. Only the backlight keys (BL_) are listed. |
  | Backlight and underglow | Toggle only on the **Underglow** tab. The list tells them apart: "Underglow brightness up", "Backlight brightness up". |
  | The maker's own lighting menu and keys (Wilba, RAMA) | No toggle, since the app can't know what their values mean. Their own lighting keys are listed by name ("Brightness up"), and the menu still follows the keyboard. |
  | Older firmware (VIA's v2 page) | The list, for that board's lighting type. No toggle and no live updates there. |

  Loading a definition file for a different keyboard than the one plugged in
  doesn't apply it: the connection help says which keyboard the file is for.
* **Effect** and the other lists are ordinary combo boxes. Up and Down
  arrows switch the effect straight away, so you can feel or see each one as
  you go. There is no Enter to confirm. Alt+Down opens the whole list.
* **On/off switches** are checkboxes. Space turns them on or off on the
  keyboard at once.
* **Color** is a button that says the current colour ("Color: Green, hue 120
  degrees, saturation 100 percent"). Enter or Space opens the colour picker,
  with focus on its **Preset** list:

  | In the colour picker | |
  |---|---|
  | Preset | QMK's named colours: Red, Coral, Orange, Gold, Yellow, Chartreuse, Green, Spring green, Turquoise, Cyan, Azure, Blue, Purple, Magenta, Pink, White. Reads "Custom" when the colour isn't one of them. |
  | Hue | Slider round the colour wheel. Each step says the colour name and its angle ("Cyan, 186 degrees"). Page Up/Down take bigger steps. |
  | Saturation | Slider from white (0 percent) to full colour (100 percent). |
  | Hex code | Before the Preset list (Shift+Tab). Type a code such as `ff8800` and press Enter. |
  | Done, or Escape | Closes the picker and returns to the Color button. Tabbing out of the picker also closes it. |

  How bright the colour is comes from the **Brightness** slider, not the
  picker, since VIA keyboards store colour as hue and saturation only.
* Sub-sections, such as General, Layout and Advanced in VIA's standard
  lighting menu, are tabs. So are the macros, M0, M1 and so on, in **Macros**.

Each change is also saved on the keyboard, as VIA always did, so it survives
unplugging. Arrowing through a long list of effects saves after each step.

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
  descriptions with the QMK code. Keys with modifiers are named in words
  ("Ctrl + Shift + Esc", "A, or hold for Ctrl", "Next key with Shift") from
  the modifier mask, rather than read out as VIA's code, which picks the
  shortest alias and came out as "C(S(Escape))".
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
* **Lists are native `<select>` elements** (`accent-select.tsx`). VIA used
  react-select, whose list only applied a choice on Enter. Arrowing through
  the Lighting effects read each name while the keyboard stayed on the old
  one. A native select applies each arrow press, like Vial's combo box. The
  component keeps react-select's props, so no caller changed.
* **The colour picker works from the keyboard** (`color-picker.tsx`,
  `utils/color-names.ts`). The swatch is a button named after its colour, and
  the picker is a dialog with a preset list, hue and saturation sliders, the
  hex field and a Done button.
* **The two menus above the section tabs were 80 hidden tab stops**
  (`badge.tsx`, `host-keyboard-layout-badge.tsx`, `a11y/use-dropdown-menu.ts`).
  Each was a `<label>` that faded a list in and out, and the closed list was
  only transparent. All 62 host layouts ("Belgian", "Bépo"…) and the keyboard
  list stayed in the tab order and in browse mode, between the layer buttons
  and the section tabs, on every pane. They are now menu buttons, and a
  closed list is hidden.
* **Switching sections no longer drops focus.** A screen reader in browse
  mode clicks a tab without moving focus there. If focus was in the pane being
  replaced, such as a key in the keyboard grid, it fell to the top of the page,
  and the next Tab went through every link and hidden menu item first. Section,
  submenu and keycode category tabs now take focus when clicked.
* **Visible labels are tied to their controls** (`<label for>`) in custom
  menus and standard lighting. This also names standard lighting's LED
  Sleep Timeout slider, which had no name.
* **Submenu lists are tabs** (`a11y/submenu-tabs.ts`): custom menus such as
  Keychron's Backlight, standard lighting's General/Layout/Advanced, and the
  macro list. They were `<div>`s with click handlers, which Tab skipped.
* **Lighting on/off, lighting keys, and live state** (`a11y/lighting-keys.tsx`,
  `utils/lighting-keys.ts`). A lighting menu whose Effect list has a "None" or
  "All Off" entry gets a toggle button (`aria-pressed`) that sets effect 0
  and restores the last effect seen. The lighting keys are found in every
  base and Fn layer of the keymap (RGB_*, RM_*, BL_* keycodes) plus the
  encoder settings, and named by the physical key: what it types on the base
  layers, "knob press" for a knob, or its row and position. While the pane is
  open, `pollCustomMenuValues` (`menusSlice.ts`) reads the lighting values
  once a second, skipping a tick while the app is still sending, and drops an
  answer if the app changed something meanwhile, so a slider being dragged
  never jumps back. Changes are announced through the live region.
* The on/off switch takes its new state from the checkbox, rather than
  inverting the value VIA last read. That way a stored value that matches
  neither "on" nor "off" can't leave it stuck.
* The 2D keyboard drawing is hidden from screen readers, since it has no text.
  The 3D one is left alone, because it contains the Authorize device button.
  Keyboard focus is visible again; the app had turned focus outlines off.

## Not done yet

* **Per-key RGB painting** (the `color-palette` control some keyboards have)
  still means clicking keys on the drawing.
* Lists in the **Key Tester** pane can't be changed with the arrow keys there,
  because the tester captures key presses.
* **Macros**: the macro editor has not been reviewed. Its text "script mode" is
  probably the easiest way in.
* **Key Tester**: it does not announce which keys have been tested.
* **Design** and **Debug** tabs: not touched.
