# Accessible VIA

**This is an unofficial fork of [VIA](https://github.com/the-via/app) that works
with screen readers** such as NVDA and JAWS. It is not made or endorsed by the
VIA team.

What it adds:

- The keyboard is a grid you can arrow through, one row per row of keys, each
  key named after what it does. Moving to a key selects it.
- Choosing a keycode, typing any QMK keycode, and every change you make is
  announced ("Row 4 key 12 on the Windows layout set to Caps Lock").
- Layers are named after what they do ("Windows layout", "Mac Fn layer"), and
  layer keys say in plain words what holding or tapping them does. Keychron
  keyboards also say which Mac/Windows mode they are in.
- The Lighting tab works like Vial: every control is on Tab and every change
  goes to the keyboard at once. Lighting on or off is a toggle button,
  effects change as you arrow through them, and colours are picked by name or
  with hue and saturation sliders.
- Each lighting control names the keys on the keyboard that change it
  ("Brightness up: Fn + W"), and a "Lighting keys" list has all of them, found
  in the keymap. While the tab is open it follows the keyboard: press a
  lighting key and you hear "Lighting off" or "Brightness 104".
- What the Lighting tab offers depends on the keyboard: underglow, single-colour
  backlight, both, or the maker's own lighting menu each get the controls and
  names that fit, and a keyboard without lighting has no Lighting tab.
- A "Connecting a keyboard" section says what happened after Authorize device,
  and loads a keyboard's VIA definition file when VIA doesn't know the keyboard.
- Fixes for VIA bugs that left keyboards unconnected: a device that never
  answers (such as a wireless receiver) no longer stalls the device scan.

Details and keyboard commands: [ACCESSIBILITY.md](ACCESSIBILITY.md). To try it
without building anything, see [packaging/windows](packaging/windows).

The rest of this README is VIA's own.

---

# [VIA Web Application](https://usevia.app) - Your keyboards best friend

![android-chrome-192x192](https://user-images.githubusercontent.com/1714072/222621960-ddfb8ee6-a486-4c66-8852-b204ba7c807b.png)

[![Azure Static Web Apps CI/CD](https://github.com/the-via/app/actions/workflows/azure.yml/badge.svg)](https://github.com/the-via/app/actions/workflows/azure.yml)

VIA is a powerful, open-source web-based interface for configuring your [QMK](https://qmk.fm)-powered mechanical keyboard. It allows you to customize your keymaps, create macros, and adjust RGB settings (if it has RGB) on the fly, without needing to recompile your keyboard's firmware. This makes keyboard customization easier and more accessible for everyone.

## Getting VIA to support your keyboard

Are you a keyboard maker or a developer interested in adding support for your keyboard? We welcome contributions to the VIA project!

1. The source code of the keyboard **has to be merged** in [QMK Firmware Repositories](https://github.com/qmk/qmk_firmware) Master branch.
2. Your `keymaps/via` keymap **has to be merged** in [VIA's QMK Userspace Repository](https://github.com/the-via/qmk_userspace_via) Main branch.
3. Create a definition in JSON format for your keyboard and submit it as a pull request to [VIA's Keyboards Repository](https://github.com/the-via/keyboards) Master branch.

Please follow our [Specification documentation](https://www.caniusevia.com/docs/specification) carefully to ensure your pull request is smoothly reviewed and merged.

## Local development setup

Start by cloning [`the-via/keyboards`](github.com/the-via/keyboards) then install dependencies with `npm install` and finally `npm run build`. You should see
the output folder `dist`. This should be copied or symlinked to our repo's `public/definitions` folder.

```bash
# Inside the-via/app
public/definitions -> ../../keyboards/dist
```

### Useful commands

#### `npm run dev`

Runs the app in the development mode.
Open [http://localhost:5173](http://localhost:5173) to view it in the browser.

The page will reload if you make edits.
You will also see any lint errors in the console.

#### `npm run build`

Builds a static copy of your site to the `build/` folder.
Your app is ready to be deployed!

#### `npm run test`

Launches the application test runner.
Run with the `--watch` flag (`npm test -- --watch`) to run in interactive watch mode.

---

This project is tested with [BrowserStack](https://www.browserstack.com/).

## Looking for an offline app?

@cebby2420 has kindly made a desktop app that does so.

You can find it at [https://github.com/cebby2420/via-desktop](https://github.com/cebby2420/via-desktop).

**NOTE: This project has no official affiliation with VIA, and we cannot provide support for it.**

## Facing Issues?

If you encounter any issues or bugs while using the [VIA web application](https://usevia.app), please report them by opening an issue in the [Issues section](https://github.com/the-via/app/issues). This will help us to track down and resolve problems, and improve the VIA experience for everyone.

Before reporting, please make sure to check if an issue has already been reported. Thank you!
