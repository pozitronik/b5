# Babylon 5 simulator

Babylon 5 was our last, best hope for peace. Now it is an interactive simulation running inside your browser. 

![Babylon 5 in orbit over Epsilon III, rendered in the simulator](docs/images/station.jpg)

## Start flying

[Click to fly!](https://pozitronik.github.io/b5)

Use a desktop browser with WebGL 2 and hardware acceleration. A keyboard and mouse work best. The simulator includes its models and Three.js. It runs locally without a CDN, account or package manager.

Click the view to steer. Press **Esc** to release the mouse, **F1** for controls and **F2** to search the camera and flight menu. For a first look, select **Agamemnon arrival** under **Jumpgate & ships**. Press **V** to resume flying while the destroyer continues its approach.

| Flight controls                         | Action                                                          |
|-----------------------------------------|-----------------------------------------------------------------|
| Mouse or arrows · hold F to look around | Steer or look without turning the ship                          |
| W / S · A / D · Space / left Ctrl       | Thrust forward or back, sideways, up or down                    |
| Q / E · C                               | Roll or arrest rotation                                         |
| Left Shift · left Alt                   | Boost or apply precision thrust                                 |
| I · X                                   | Toggle inertia or brake                                         |
| N · Shift+N · G                         | Target a contact, mark the jumpgate or request docking guidance |
| V · mouse wheel                         | Cycle cameras or zoom an exterior view                          |
| L · then B                              | Open the station layout and toggle the exploded view            |
| P · H                                   | Open photo mode or hide instruments                             |
| R                                       | Reset the flight                                                |

For other controls and controls configuration press F1. F2 opens the special views and activities pane. Esc releases the mouse, allowing you to open the main configuration.

![Cockpit instruments, radar and the view from orbit](docs/images/flight.jpg)

## Explore the station

Press **L**, then **B** to separate the sections. Look through the open end of Green Sector to see the Garden along the inner wall. Press **L** again to return to your previous view.

![Exploded layout from the fusion reactor to the docking sphere](docs/images/exploded.jpg)


## Build locally

Run these commands at the repository root. On systems that call Python 3 `python3`, use that name in place of `python`.

```sh
python -m tools.build all
python -m http.server 8000 --bind 127.0.0.1 --directory dist/site
```

Open [the local preview](http://127.0.0.1:8000/). The build creates `dist/Babylon5-2262.html` and copies the same bytes to `dist/site/index.html`. Either file works offline. Python’s standard library is sufficient to build it.

| Command                       | Assets and output                                                                        |
|-------------------------------|------------------------------------------------------------------------------------------|
| `python start.py --public`    | Preview the repository assets from source                                                |
| `python -m tools.build all`   | Build the standalone and Pages site using `web/assets/`                                  |
| `python -m tools.build local` | Also use optional files from `private/assets/` and write `dist/local/Babylon5-2262.html` |
| `python -m tools.build stubs` | Exercise every fallback in `dist/stubs/Babylon5-2262.html`                               |

The launcher uses loopback port 8226 and chooses a free port if necessary. It saves preferences in `Babylon5-2262/settings.json` under the user configuration directory. Static and single-file builds use browser storage where available. To choose a free port and print the URL without opening a browser, run `python start.py --port 0 --no-browser`.

If the frame rate drops, lower the resolution to 900p or 720p, reduce exterior detail and turn off HDR glow. Jumpgate flashes can be reduced in Settings.

## Contribute

See [Contributing](CONTRIBUTING.md) for the source layout, browser tests, asset policy and Pages workflow. For a flight or rendering issue, include the version, browser, GPU, starting view and the shortest sequence of inputs that reproduces it.

## AI usage

This project is 99% vibecoded. Sorry, not sorry. 

## Credits and licenses

This unofficial fan project is unaffiliated with the producers of *Babylon 5*. J. Michael Straczynski created the series. Babylon 5 and associated designs and marks belong to Warner Bros. Entertainment Inc. and their respective rights holders.

The project's original code is offered under [the Unlicense](LICENSE). Models, artwork and other third-party material have separate terms. See [asset credits and modifications](web/ATTRIBUTION.txt) and the [Three.js license](web/vendor/three/LICENSE.txt), also available under **F1 → Credits and licenses**. Check individual asset permissions before redistribution.
