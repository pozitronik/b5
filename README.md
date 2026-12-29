# Babylon 5 · Epsilon III

Fly a Starfury around the five-mile station in 2262, match the spin of its docking port and step out into the bay. Follow a patrol from the Cobra bays, watch a destroyer arrive through the jumpgate, or take the station apart in the interactive layout.

![Babylon 5 in orbit over Epsilon III, rendered in the simulator](docs/images/station.jpg)

## Start flying

Use a desktop browser with WebGL 2 and hardware acceleration. A keyboard and mouse work best. The simulator includes its models and Three.js. It runs locally without a CDN, account or package manager.

- **From source** — Extract the entire project. With Python 3.10 or newer installed, double-click **Launch.cmd** on Windows or run `python3 start.py` from the project directory. Leave the terminal open while flying. Stop the server with Ctrl+C.
- **Single file** — If you have a built `Babylon5-2262.html`, open it directly in your browser. You can build this file yourself using the commands below.
- **Static site** — Serve the contents of `dist/site/` over HTTP. Opening the source `web/index.html` via a file URL can block browser module imports.

Click the view to steer. Press **Esc** to release the mouse, **F1** for controls and **F2** to search the camera and flight menu. For a first look, select **Agamemnon arrival** under **Jumpgate & ships**. Press **V** to resume flying while the destroyer continues its approach.

| Flight controls | Action |
| --- | --- |
| Mouse or arrows · hold F to look around | Steer or look without turning the ship |
| W / S · A / D · Space / left Ctrl | Thrust forward or back, sideways, up or down |
| Q / E · C | Roll or arrest rotation |
| Left Shift · left Alt | Boost or apply precision thrust |
| I · X | Toggle inertia or brake |
| N · Shift+N · G | Target a contact, mark the jumpgate or request docking guidance |
| V · mouse wheel | Cycle cameras or zoom an exterior view |
| L · then B | Open the station layout and toggle the exploded view |
| P · H | Open photo mode or hide instruments |
| R | Reset the flight |

![Cockpit instruments, radar and the view from orbit](docs/images/flight.jpg)

## Your first landing

1. Press **F1** and select **Start on final approach**. The ship starts aligned, 225 m from capture.
2. Use **I** to select **DIRECT** if necessary. Hold **left Alt + W** for about 25 seconds. This gives you a steady 9 m/s approach. Let the guide match the port's rotation.
3. Once inside, use **WASD** to walk, **Shift** to run and **M** to pick a destination. Return to your fighter and press **F** to launch. You can also use **F1 → Start in docking bay** to explore on foot.

With inertia on, release thrust early and use **X** to brake. The port accepts up to 12 m/s closing speed and less than 2 m/s lateral drift. The capture plane is about 95 m inside the tunnel.

## Explore the station

Press **L**, then **B** to separate the sections. Look through the open end of Green Sector to see the Garden along the inner wall. Press **L** again to return to your previous view.

![Exploded layout from the fusion reactor to the docking sphere](docs/images/exploded.jpg)

From **F2**, choose **Jumpgate** for a freighter arrival (**B**) or departure (**Shift+B**). Choose **Watch battle** for the convoy exercise and **J** to join the escort. To watch **The Fall of Night**, open **F2** and search for `S02E22`. You can also join the Starfuries with **J**. The scene contains flashing lights.

The simulator substitutes simpler geometry if a ship model is missing, supplies neutral maps for absent textures and keeps the battle running silently without the episode mix. The radio screens appear only when their images and timing data are available.

## Build locally

Run these commands at the repository root. On systems that call Python 3 `python3`, use that name in place of `python`.

```sh
python -m tools.build all
python -m http.server 8000 --bind 127.0.0.1 --directory dist/site
```

Open [the local preview](http://127.0.0.1:8000/). The build creates `dist/Babylon5-2262.html` and copies the same bytes to `dist/site/index.html`. Either file works offline. Python’s standard library is sufficient to build it.

| Command | Assets and output |
| --- | --- |
| `python start.py --public` | Preview the repository assets from source |
| `python -m tools.build all` | Build the standalone and Pages site using `web/assets/` |
| `python -m tools.build local` | Also use optional files from `private/assets/` and write `dist/local/Babylon5-2262.html` |
| `python -m tools.build stubs` | Exercise every fallback in `dist/stubs/Babylon5-2262.html` |

[Pull request tests](.github/workflows/tests.yml) run on every PR. On updates to `master`, [the release workflow](.github/workflows/release.yml) tests the standalone and deploys only `dist/site/index.html` to GitHub Pages. [Maintainer setup](CONTRIBUTING.md#github-pages-and-merge-checks) covers the repository settings.

The launcher uses loopback port 8226 and chooses a free port if necessary. It saves preferences in `Babylon5-2262/settings.json` under the user configuration directory. Static and single-file builds use browser storage where available. To choose a free port and print the URL without opening a browser, run `python start.py --port 0 --no-browser`.

If the frame rate drops, lower the resolution to 900p or 720p, reduce exterior detail and turn off HDR glow. Jumpgate flashes can be reduced in Settings.

## Contribute

See [Contributing](CONTRIBUTING.md) for the source layout, browser tests, asset policy and Pages workflow. For a flight or rendering issue, include the version, browser, GPU, starting view and the shortest sequence of inputs that reproduces it.

## Credits and licenses

This unofficial fan project is unaffiliated with the producers of *Babylon 5*. J. Michael Straczynski created the series. Babylon 5 and associated designs and marks belong to Warner Bros. Entertainment Inc. and their respective rights holders.

The project's original code is offered under [the Unlicense](LICENSE). Models, artwork and other third-party material have separate terms. See [asset credits and modifications](web/ATTRIBUTION.txt) and the [Three.js license](web/vendor/three/LICENSE.txt), also available under **F1 → Credits and licenses**. Check individual asset permissions before redistribution.
