# Adding Unity WebGL Games to ContraGames

## 1. Export from Unity
1. Open **File -> Build Settings -> WebGL** (click **Switch Platform** if needed).
2. Under **Player Settings -> Publishing Settings**:
   - Set **Compression Format** to **Gzip** (recommended for Vercel) or **Disabled**.
   - Enable **Decompression Fallback** for broad browser compatibility.
3. Build directly into a subfolder here, for example:
   `games/my-unity-game/`
   (Containing Unity's generated `index.html`, `Build/`, and `TemplateData/`.)

## 2. Automatic Web vs Mobile Detection
ContraGames detects whether the player is on desktop web (`desktop`) or a phone/tablet (`mobile`) and forwards it to your game iframe via:
- Query param: `?device=desktop` or `?device=mobile`
- `postMessage`: `{ type: "cg-device", device: "desktop" | "mobile" }`

Your Unity WebGL page can read `new URLSearchParams(location.search).get('device')` to show or hide on-screen touch controls automatically.

## 3. Register in `games.json`
Add an entry to [`games.json`](../games.json) at the project root:

```json
{
  "id": "my-unity-game",
  "title": "My Unity Game",
  "engine": "unity-webgl",
  "status": "live",
  "cats": ["Action", "Arcade"],
  "tags": ["unity", "webgl", "3d"],
  "devices": ["desktop", "mobile"],
  "orientation": "landscape",
  "input": "touch",
  "src": "games/my-unity-game/index.html",
  "thumb": "games/my-unity-game/thumb.jpg",
  "desc": "Play straight in your browser with zero downloads.",
  "controlsDesktop": "WASD to move, mouse to aim.",
  "controlsMobile": "Touch stick to move, tap to fire.",
  "added": "2026-12-07",
  "hue": [220, 280]
}
```

> `vercel.json` is already configured with `Content-Type` and `Content-Encoding` headers for `.wasm`, `.gz`, and `.br` Unity WebGL files.
