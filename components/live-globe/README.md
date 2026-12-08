# Live globe

The Atlas Training Hub "Achievements" visual (WiseTech Global → Dynamics 365 → Live / Wave 2) as an interactive globe. It merges the two globes it was built from: Magic UI's `cobe` globe and the Uiverse CSS earth with its "Design with a Global Perspective" hero.

- A dotted, glowing globe drawn on a 2D canvas, with a twinkling horizon below it.
- **Rollout:** Australia lights first, then a beam of light leaves WiseTech Global in Sydney for each live country (New Zealand, United Kingdom, Finland, South Africa). The camera follows each beam, and the country lights green with a ripple when its beam lands. The matching panel chip ticks in at the same moment.
- When the rollout is done, light pulses keep running along every route, and the globe spins slowly.
- **Wave 2** countries (Austria, Denmark, Germany, Ireland, Israel, Netherlands, Poland, Portugal, UAE) show as dashed outlines. *Preview beams* draws dashed routes to them.
- **Interaction:** drag or swipe to spin, with flick inertia. Auto-spin comes back after 2.5 s of no input. Hover a country for its status, and tap it, or its chip, to rotate it to the front. Chip hover glows the country, arrow keys turn the globe when it has focus, and *Replay rollout* runs the sequence again.
- **Responsive:** the canvas follows its box through a ResizeObserver, and dot size, beam width and labels scale with the globe. The panel moves under the globe below 900 px.
- **Reduced motion:** everything is live at once, with no travel, no auto-spin and no twinkle.

## Files

| File | |
| --- | --- |
| `index.html` | Page, panel and the two logo symbols from the training hub |
| `globe.js` | `LiveGlobe` class: rendering, beams, input |
| `script.js` | Country data, panel chips, sparkles |
| `style.css` | Dark theme in the hub's DM Sans / DM Mono type |
| `vendor/` | d3-array, d3-geo, topojson-client and world-atlas 110m, bundled so the page works offline and from `file://` |

## Changing the countries

Edit `LIVE` and `WAVE2` in `script.js`. Each entry is the ISO 3166 numeric `id` (as world-atlas uses it), a `name`, the alpha-2 `code` its chip shows, and the `lon`/`lat` where its beam lands. Moving a country from Wave 2 to Live is a cut and paste.

```js
const globe = new LiveGlobe(canvas, { hub, live, wave2, onLit, onHover, onFocus });
globe.focus("826");      // rotate to the UK
globe.highlight("276");  // glow Germany (null clears)
globe.setPreview(true);  // Wave 2 beams
globe.replay();
```
