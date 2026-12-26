# Bus Game

A browser game for phones. Tilt to drive a bus around town, pick people up and
drop them where they want to go before they lose patience.

Plain JavaScript modules and Canvas 2D: no dependencies and no build step.

## Running it

    npm start      # then open http://localhost:8000 (needs Python 3)
    npm test       # needs Node 22+

**Tilt only works on a page served over HTTPS** (or from `localhost`). Opening
your computer's `http://192.168...` address on a phone gives you the joypad. To
play with tilt, put the folder on any static HTTPS host, such as GitHub Pages
(Settings > Pages > Deploy from a branch, root folder).

## Where things are

| File | What it does |
| --- | --- |
| `js/config.js` | Points, timings, speed and tilt sensitivity |
| `js/maps.js` | Location types and maps; how to add more is explained there |
| `js/game.js` | The rules, with no drawing or input |
| `js/input.js`, `js/tilt.js` | Tilt, joypad and keyboard |
| `js/render.js`, `js/scenery.js`, `js/icons.js` | Drawing |
| `js/main.js` | Screens and the main loop |

A new kind of location needs an entry in `LOCATION_TYPES`, an icon in
`js/icons.js` and a building in `js/scenery.js`.
