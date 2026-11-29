ACCESSIBLE VIA - screen reader friendly keyboard configurator
==============================================================

This is VIA (https://usevia.app), the configurator for QMK keyboards, changed
so it can be used with a screen reader such as NVDA or JAWS. It is an
unofficial test build.

STARTING IT

Windows: double-click "Start VIA (Windows).cmd". A window opens and VIA opens
in your default browser at http://localhost:4173. Close the window to stop it.
Nothing is installed.

Mac or Linux: open a terminal in this folder and run
    python3 -m http.server 4173 --directory app
then open http://localhost:4173.

Use Chrome or Edge. VIA talks to the keyboard through WebHID, which Firefox
and Safari do not have.

CONNECTING A KEYBOARD

Press "Authorize device" and choose your keyboard in the browser's list. A
"Connecting a keyboard" section under the button says what happened. If VIA
does not know your keyboard, use "Load definition file..." to load its VIA
JSON file from the keyboard maker. The keyboard then connects, and VIA
remembers the file.

If the list also has a wireless receiver (for example Keychron Link), choose
the keyboard itself, connected by USB cable.

USING THE KEYMAP

Press H to find the "Keyboard" heading. The keys are a grid, one row per row
of keys, each named after what it does now.

  Arrow keys        move between keys (up and down follow the physical layout)
  Page Up / Down    previous / next layer, staying on the same key
  Home / End        start or end of the row (with Ctrl: whole keyboard)
  Enter             go to the keycode list for the selected key

In the keycode list: arrows move, type letters to jump by name, Enter assigns
the keycode, Escape goes back to the keyboard. You hear what changed, for
example "Row 4 key 12 on the Windows layout set to Caps Lock."

Layers are named after what they do, for example "Windows layout" or "Mac Fn
layer". Keychron keyboards also say which Mac/Windows mode they are set to.

LIGHTING

If the keyboard has lighting, Configure has a Lighting tab. Every control is
reached with Tab, and every change goes to the keyboard at once, as in Vial.
On a Keychron V6 Max the controls are:

  Lighting          toggle button, "pressed" while the lights are on.
                    Space turns them off, or back on with the same effect.
  Brightness        slider
  Effect            combo box. Up and Down switch the effect straight away,
                    with no Enter to confirm.
  Effect Speed      slider, only for effects that move
  Color             button that says the colour. Enter opens a picker:
                    QMK's named colours, hue and saturation sliders, and a
                    hex code. Escape closes it.

Each control's description names the keys on the keyboard that change it,
for example "Brightness up: Fn + W". After the controls, a "Lighting keys"
list (press H to reach its heading) has all of them, for every layout, found
in the keymap: "Lighting on or off: Fn + knob press; Fn + Tab".

While the Lighting tab is open, the app reads the lighting settings from the
keyboard every second. Press a lighting key on the keyboard and you hear
"Lighting off" or "Brightness 104", and the controls show the new values.

Other keyboards get what fits them: on an underglow keyboard the toggle is
called Underglow, a single-colour backlight has no on/off toggle, and a
keyboard without lighting has no Lighting tab.

TIP: navigate with a second keyboard. Changes are written to the keyboard
immediately, so remapping a key you navigate with can stop that keyboard
from working for navigation partway through.

LICENCE AND SOURCE

VIA is free software under the GNU GPL version 3 (LICENSE.txt). The full
source of this build is in the "source" folder: source.zip is the complete
changed source, and accessible-via.patch holds just the changes against the
official VIA app (https://github.com/the-via/app) at the commit named in
source/BASE.txt.
