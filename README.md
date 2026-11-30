# Radio Romania — Volumio plugin

Search and play **Romanian radio stations only** on Volumio.

Volumio's built-in Web Radio has no Romania in its "By country" list, and the global search returns stations from all over the world. This plugin adds a **Radio Romania** source to the menu, and its own **Radio Romania** section in Volumio's search results. Both show Romanian stations only.

It uses the public [Radio Browser](https://www.radio-browser.info/) directory (`countrycode=RO`, broken streams hidden, sorted by votes).

## Features

- **Radio Romania** entry in the main menu with *Top Voted* and *Top Clicked* Romanian stations.
- Search results from Romania only, in their own section.
- Tries several Radio Browser servers (de1, de2, at1, nl1, fi1) if one is down.
- No settings, no account, no API key.

## Tested on

- Raspberry Pi 3 Model B, Volumio 4.258 (Bookworm), armhf.
- Not tested on other hardware or Volumio versions.

## Warning

This is **not an official Volumio plugin** and is not in the Volumio plugin store. Volumio warns that plugins installed manually are unverified and may make the system unstable. Install it only if you understand that. It does not change any Volumio system file, and you can remove it from **Plugins → Installed Plugins → Uninstall**.

## Install (manual)

You need SSH access to your Volumio device.

1. Copy this folder to the device, for example to `/tmp/radio_romania`.
2. The plugin needs three Node libraries (`axios`, `kew`, `v-conf`). If you don't already have an installed plugin that carries them, run `npm install --production` inside the folder.
3. In the folder, run:

   ```
   volumio plugin install
   ```

   and answer `y` to the warning.
4. Open **Plugins → Installed Plugins** in the Volumio web page and switch **Radio Romania** on.

## Uninstall

**Plugins → Installed Plugins → Radio Romania → Uninstall.**

## Disclaimer

Playing music in a business or shop in Romania may need licences (for example from UCMR-ADA, CREDIDAM and UPFR). This plugin only lists stations from a public directory. The station owners and the directory are not affiliated with this project.

## License

ISC. See `LICENSE`.
