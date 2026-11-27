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

TIP: navigate with a second keyboard. Changes are written to the keyboard
immediately, so remapping a key you navigate with can stop that keyboard
from working for navigation partway through.

LICENCE AND SOURCE

VIA is free software under the GNU GPL version 3 (LICENSE.txt). The full
source of this build is in the "source" folder: source.zip is the complete
changed source, and accessible-via.patch holds just the changes against the
official VIA app (https://github.com/the-via/app) at the commit named in
source/BASE.txt.
