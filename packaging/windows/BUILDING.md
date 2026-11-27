# Building the tester package

The zip testers download is this folder plus the built app. It runs on Windows
without installing anything: `serve.ps1` is a small web server written in
PowerShell, which Windows already has. VIA needs a local server rather than
opening `index.html` directly, because browsers only allow WebHID on
`https://` pages or on `localhost`.

1. Build the app (Node.js 18 or later), from the repository root:

   ```
   npm ci
   npx via-keyboards public/definitions
   npx vite build
   ```

2. Make a folder named `Accessible-VIA` containing:
   * `Start VIA (Windows).cmd`, `serve.ps1` and `README.txt` from this folder
   * `app`: a copy of the `dist` folder from step 1
   * `LICENSE.txt`: a copy of the repository's `LICENSE`
   * `source`: the source of this build, as the GPL requires, for example a
     zip of the repository and a `BASE.txt` naming the VIA commit it is based
     on

3. Zip the `Accessible-VIA` folder.
