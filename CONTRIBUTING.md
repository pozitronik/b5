# Contributing to Babylon 5

## Reproduce the change

Run `python start.py --public` from the repository root with Python 3.10 or newer. This uses the standard simulator even when optional local files are present. The launcher prints the current version and an address that changes with the build. Relaunch after changing imports or adding assets. No JavaScript compilation is needed.

For a bug report include the build number, browser, operating system, GPU, resolution and steps from **R** or a named **F2** view. For geometry or camera changes, capture the same view before and after and describe the expected motion. Use screenshots you have permission to share.

## Where to work

| Path | Responsibility |
| --- | --- |
| `web/index.html`, `web/style.css` | Shell, settings, menus and build number |
| `web/src/main.js`, `web/src/resources.js` | Simulation entry point and runtime asset loading |
| `web/src/station/` | Station geometry, rotation, port, defence grid and interiors |
| `web/src/flight/`, `web/src/world/` | Starfury systems, traffic, orbit and jumpgate encounters |
| `web/src/render/`, `web/src/ui/` | Rendering, detail levels, cameras, HUD, layout and preferences |
| `web/src/battle/` | Historical sequence, ship materials and timeline |
| `web/assets/`, `web/vendor/three/` | Models, textures, sounds, music and vendored Three.js |
| `tools/site.py`, `tools/build.py`, `tools/embedded.js` | File selection, static export and standalone loader |
| `tools/assets/` | Optional asset preparation scripts and their separate requirements |
| `tests/` | Packaging, browser, flight and settings tests |

Keep station measurements in the established coordinate system. Check both the rotating and fixed structures when changing geometry. For flight changes test inertial and direct steering. Keep episode-specific effects separate from ordinary traffic.

### Rebuild the ship models

The standard build uses the prepared meshes in `web/assets/models/`. To regenerate them, install the optional tools with `python -m pip install -r tools/assets/requirements.txt`. Place each BadHaircut ZIP or the named STL in the corresponding private folder. [The importer](tools/assets/hulls.py) checks the STL digest so another variant cannot silently move the engines or alter the ship’s orientation.

| Ship | Input folder | Selected STL | Length |
| --- | --- | --- | --- |
| Minbari Sharlin | `private/refs/sharlin/` | `Sharlin_Warcruiser_1.stl` | 1,600 m |
| White Star | `private/refs/whitestar/` | `ISA_Whitestar.stl` (whole ship) | 258 m |
| G’Tok, G’Quan class | `private/refs/gquan/` | `Gquan_update_v2_X3.stl` | 1,400 m |
| Primus | `private/refs/primus/` | `Primus_standard.stl` | 735 m |

Run `python -m tools.assets.prints --visitors-only` for the Sharlin and White Star. Run `python -m tools.assets.battle --geometry-only` for both historical cruisers. Each command replaces just that pair of runtime files with detailed and distant meshes, baked lighting and collision grids. Neither command needs episode footage. Check the results with `python -m tests.check --public` and rebuild the standalone with `python -m tools.build all`.

### Inspect the Primus

Run `python -m tools.primus_view` to generate `dist/local/Primus.html` and `dist/local/Primus.glb`. The viewer works offline and uses the simulator’s hull, paint, and engine effects. The GLB uses basic materials for editing. Both can be built without the episode footage.

Both detail levels derive from the same 735 m print. The lower-resolution OBJ has different proportions. `tools/assets/primus.py` assigns finishes to the individual shells. Measurements are in metres with +Z forward and +Y up. Keep the nozzle and gun locations in `nightPaint.js` and `nightFire.js` aligned with the print. Run `python -m tests.primus` to check both levels.

Run `python -m tools.compare_primus` to build `dist/local/Compare-Primus.html`. This reads the current local battle pack when present and otherwise uses the STL. Optional archived standalones in `private/releases/` supply the v5.31 procedural and v5.30 Tyrel Lohr models with their original materials. With an archive present, the comparison opens with the previous painted hull on the left and the current one on the right. The ZIP variants remain in the model menus. To compare the current hull to another model, pass a local STL, OBJ, GLB or ZIP file as the last argument. You can also drop files onto either view at runtime. Keep the resulting HTML private because it embeds the selected assets.

Use **Clay** for matched lighting on untextured meshes, **Wipe** to inspect a detail and **Difference** to compare projected silhouettes. Select **Top** and use orthographic projection to judge plan dimensions. Imports are scaled uniformly to 735 m long. Use the rotation button to correct an imported model's length axis, bow or roll. The comparison tool leaves the simulation unchanged. Run `python -m tests.compare_primus` with Playwright and Edge to test the offline viewer.

Use relative ES module imports with explicit `.js` extensions. The builder follows literal imports from `web/src/main.js`. Register extra data files in `web/assets/catalog.json` and check both the URL loader and the embedded loader. Use paths relative to the page or module so the site also works below `/b5/`.

## Assets and credits

Each asset has a path relative to `web/assets/` and an entry in [catalog.json](web/assets/catalog.json).

| Directory | Contents | Behavior when absent |
| --- | --- | --- |
| `models/` | GLB geometry, compressed hulls and collision data | Procedural meshes and simplified collision shapes |
| `textures/` | Starfury and Agamemnon maps, title artwork, speaker portraits and ready-room images | Neutral maps, vector title and hidden radio panels |
| `sounds/` | English scene mix and radio timing data | The simulation clock drives silent playback |
| `music/` | Reserved for independent tracks | The current scene uses only the score in the mixed track |

1. For third-party work add the creator, original URL, license or permission, and your modifications to [the credits](web/ATTRIBUTION.txt). Use the exact heading as the catalog key. Use `Original` only for work created by this project. The packager rejects uncatalogued files, duplicate paths and missing credit headings.
2. Keep references, raw meshes, scans, source footage and unpublished material in `private/`. To test an optional resource, put it under `private/assets/` at its catalog path. `python start.py` and `python -m tools.build local` consult this folder when a repository asset is absent. The release builder reads only `web/assets/`.
3. Once distribution terms are settled, copy approved resources to the same relative paths under `web/assets/`. Confirm the credits and review the staged files. Keep `dist/`, `tmp/` and local settings out of commits.
4. Preserve the relative texture URIs in each GLB. The launcher and packager reconstruct self-contained GLBs from those maps in memory. For missing maps they generate one neutral pixel of the appropriate type. Model and collision files are independent, so one missing ship leaves the others intact.

The optional exporters in `tools/assets/` need their original inputs. `python -m tools.assets.prints --station-only` prepares the station bow. Running `python -m tools.assets.battle` without `--geometry-only` also converts the English mix from `private/refs/S02E22.mp4` into `web/assets/sounds/night.mp3` with FFmpeg. `python -m tools.assets.comms` reads the same excerpt and writes the two WebP sheets to `web/assets/textures/` and `night-signals.json` to `web/assets/sounds/`. These commands overwrite prepared files. Normal builds use the existing assets.

## Run checks

Use Python 3.10 or later and installed Chrome. Run the same commands as [the shared test workflow](.github/workflows/tests.yml) from the root. Set `B5_BROWSER=chrome` for the last two commands if Edge is unavailable.

```sh
python -m pip install -r requirements-dev.txt
python -m unittest discover -s tests -v
python -m tools.build all
python -m tools.build stubs
python -m tests.pages
python -m tests.offline chrome
python -m tests.preferences
python -m tests.check --public
```

The Pages test serves `/b5/`, checks that only the standalone document is requested, then opens an asset-free build offline. The other checks cover settings, cameras, launch, docking, encounters and interiors. Detailed geometry checks require the two GLBs, `station.bin` and `omega.bin`. Run `python -m tests.check --exterior` for a shorter exterior pass. Local screenshots go in `tmp/`.

Set `B5_CI_WEBGL=1` to reproduce the GitHub Actions settings for the offline, preferences and flight tests. These use a smaller rendering buffer and fewer graphics effects on software WebGL. The viewport, simulation clock and control inputs stay the same. The Pages smoke test runs separately at 720p.

After building, run `python -m tests.opening` on a GPU to measure the four opening shots. Use `--height 2160` for 4K or `--file path/to/build.html` to compare builds on the same machine. The probe reports frame intervals and new WebGL resources, and flags shader creation during the Starfury flyby. Frame times depend on the hardware and display refresh rate.

Run `python -m tests.battle --frames` for the timeline checks with the repository assets. After `python -m tools.build all` run `python -m tests.battle --offline` to test sound, portrait timing and playback in the standard standalone using Edge.

## GitHub Pages and merge checks

[PR tests](.github/workflows/tests.yml) run on pull requests and merge queues with read-only repository access. The Pages, offline, preferences and flight jobs run in parallel. **Simulator tests** succeeds only when all four pass. [Release](.github/workflows/release.yml) runs the same checks on each push to `master` and uploads only the tested `dist/site/` directory. Its deployment job alone receives Pages and identity-token permissions.

At first publication, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**. Publish the workflows on `master`. Then install [the required check](.github/master-ruleset.json) once, using a repository administrator account.

```sh
gh api --method POST repos/pozitronik/b5/rulesets --input .github/master-ruleset.json
gh api repos/pozitronik/b5/rules/branches/master
```

The ruleset requires **Simulator tests** on an up-to-date branch before merging into `master`. The JSON file takes effect only after an administrator applies it. If the PR job name changes, update that rule too. See [GitHub Pages deployments](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) and [required status checks](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets#require-status-checks-to-pass-before-merging).

Submit focused changes on a topic branch. Include the reason, checks run and steps to verify the result.
