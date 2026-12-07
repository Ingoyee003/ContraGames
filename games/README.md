# Adding Unity WebGL Games to ContraGames

## 1. Export from Unity
1. Open **File -> Build Settings -> WebGL** (click **Switch Platform** if needed).
2. Under **Player Settings -> Publishing Settings**:
   - Set **Compression Format** to **Gzip** (recommended for Vercel) or **Disabled**.
   - Enable **Decompression Fallback** for maximum browser compatibility on mobile.
3. Build directly into a subfolder here, for example:
   `games/my-unity-game/`
   (Containing Unity's generated `index.html`, `Build/`, and `TemplateData/`.)

## 2. Register in `games.json`
Add an entry to [`games.json`](../games.json) at the project root:

```json
{
  "id": "my-unity-game",
  "title": "My Unity Game",
  "engine": "unity-webgl",
  "status": "live",
  "cats": ["Action", "Arcade"],
  "tags": ["unity", "webgl", "3d"],
  "orientation": "portrait",
  "input": "touch",
  "src": "games/my-unity-game/index.html",
  "thumb": "games/my-unity-game/thumb.jpg",
  "desc": "Play straight in your mobile or desktop browser with zero downloads.",
  "controls": "Touch drag to move, tap to trigger action.",
  "added": "2026-12-07",
  "hue": [220, 280]
}
```

> `vercel.json` is already configured with `Content-Type` and `Content-Encoding` headers for `.wasm`, `.gz`, and `.br` Unity WebGL files.
