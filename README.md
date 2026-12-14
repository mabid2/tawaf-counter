# Tawaf & Sa'i counter (prototype)

A phone web app that counts Tawaf rounds and Sa'i legs from the phone's motion sensors and shows the right dua at each point. It also has a guided Umrah checklist, Manual and Demo modes, Pocket mode and history. It works offline once it has loaded.

## How it counts

- **Tawaf:** walking round the Kaaba, you turn left continuously; one round is one full 360° turn, on any floor. The gyroscope's rotation is measured about the vertical axis, so it works in your hand or your pocket. Each time you stop and face the Black Stone, the count re-aligns itself. A round only counts after enough steps at walking pace, so turning on the spot or touching the Yemeni corner never adds one.
- **Sa'i:** a leg counts when you've walked most of the Safa–Marwah distance and then turned round about 180°. Your stride is learned from the first leg. Stopping for dua or turning round briefly to find someone doesn't add a leg.
- The counting logic is in `js/engine.js` and has no browser code, so a native app can reuse it unchanged.

## Files

| Path | What it is |
|---|---|
| `index.html`, `css/app.css` | The page and its styles |
| `js/engine.js` | Counting logic (Tawaf and Sa'i) |
| `js/sensors.js` | Motion sensors, compass, vibration, voice, keeping the screen awake |
| `js/duas.js` | Duas and guidance, with sources |
| `js/sim.js` | Simulated pilgrims for Demo mode and tests |
| `js/app.js` | Screens and flow |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline use and the home-screen icon |
| `tests/run.js` | Engine tests against simulated walks; latest results in `tests/last-run.txt` |

## Run the tests

```sh
cd ~/tawaf-counter && osascript -l JavaScript tests/run.js
```

## Try it on your phone

Motion sensors only work on an **https** page, so the folder has to be hosted. Any static host works, for example Netlify Drop, GitHub Pages or Cloudflare Pages. Open the link in Safari (iPhone) or Chrome (Android), then:

- iPhone: tap Share → **Add to Home Screen**. The first time you start Auto, tap **Allow** for Motion & Orientation.
- Android: tap the menu → **Install app** or **Add to Home screen**.

Then go to Practice: run the sensor check, walk 7 circles round a table, and walk back and forth along a hallway.

## Known limits

- In the browser the screen must stay on. The app keeps it awake, and Pocket mode blacks it out and blocks taps.
- iPhone Safari has no vibration API; iOS 18+ gives a light tap instead. Spoken updates work everywhere.
- If you never pause to face the Black Stone, the gyroscope can drift on very long rounds (such as on the roof). The last round may then need the **Complete** tap, or you can tap **At Black Stone now** to re-align.
- Not yet tested in the Haram. Treat it as an aid: your own count governs.
