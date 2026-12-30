# Iron Orbit — Steam Deck Edition v2.23.1.3

1. In SteamOS Desktop Mode, extract Iron-Orbit-v2.23.1.3-SteamDeck-x64.zip under Home, for example into ~/Games. Keep the entire extracted folder together.
2. In a terminal, launch it once directly.

   ```sh
   cd ~/Games/Iron-Orbit-v2.23.1.3-SteamDeck-x64
   chmod +x ./iron-orbit
   ./iron-orbit
   ```

3. In Steam, add a non-Steam game. For the example above, set Target to `/home/deck/Games/Iron-Orbit-v2.23.1.3-SteamDeck-x64/iron-orbit` and Start In to `/home/deck/Games/Iron-Orbit-v2.23.1.3-SteamDeck-x64`. Adjust both if you extracted elsewhere. Leave forced compatibility tools disabled.
4. Return to Gaming Mode, select a standard **Gamepad** Steam Input template and launch. The right trackpad can optionally use **As Mouse**. The touchscreen continues to work.
5. Campaign autosaves after creation, resolved battles and confirmed exits. **Resume Campaign** restores the latest valid save. Pause and choose **Save Game** between resolved actions for a mid-battle checkpoint. On Galactic Operations, B opens **Save and Exit**. Return to Mission Control and select **Exit Game**, or use Steam's exit action. F10 also quits and F11 toggles fullscreen.

For SteamOS Devkit Client, upload the **extracted folder** containing the executable and resources. Enter **`./iron-orbit`** in the Start Command field before transferring. The command runs from the uploaded folder.

The app opens fullscreen and runs offline. For a window, launch with `./iron-orbit --windowed`. Manual checkpoints, settings and records are stored in `${XDG_CONFIG_HOME:-~/.config}/Iron Orbit Steam Deck`. Keep that directory when moving or updating the game. Extract updates alongside the current version, then point Steam at the new executable. Browser saves are separate.


The desktop runtime starts the title theme automatically. Press A to open Mission Control, then navigate with the D-pad or left stick. Menu settings and checkpoints continue to use the existing application data directory.

## Gamepad controls

- Press A at the title. On maps, use the D-pad or left stick to move spatially. A enters a destination, selects a menu action or deploys from the briefing. B goes back one level. On Galactic Operations, B opens the exit confirmation and Cancel returns to the same selection.
- In combat the D-pad and left stick adjust elevation. The right stick adjusts weapon power. Hold LT for precision. LB/RB cycles usable weapons, Equipment and JUMP on Vanguard, Shiverveil and Ridgehammer. When selecting a jump, use the D-pad or left stick to move among landing markers. Hover starts selected. Press A again to execute or B to cancel. A fires or interacts with the selected combat action outside jump targeting. X authorizes eligible resupply. Y opens a charged Orbital Strike. Menu pauses.
- On the Equipment panel, use Up/Down to choose, A to use and B to close. During reserve selection, choose a surviving chassis with the D-pad or left stick and press A to deploy. In Orbital Strike targeting, move the reticle with the left stick or D-pad, use A to authorize and B to cancel.

Browser checkpoints are separate from the packaged app. Packaging is manual. BUILD 0186 physical Steam Deck acceptance is pending.

## Build validation

In GitHub Actions, open **Steam Deck Edition**, select **Run workflow**, and choose the branch to validate. The workflow builds the Linux x86-64 ZIP, checks its SHA-256 and launches the unpacked Electron app in an isolated 1280 × 800 Xvfb session. The ZIP and its checksum are uploaded after the smoke test passes. The workflow also uploads screenshots of the strategic screens it reaches.

The smoke test checks the locally rendered sky for Galactic Operations, Sector Map and Star System Map, the orbital surface on Planetary Operations, and the battlefield panorama and chassis selection in the mission briefing. It exercises controller navigation, direct deployment, Campaign autosave, Resume Campaign, manual checkpoints, Arcade and actual music and Kristin audio samples. Artwork failures report the screen, expected packaged URL, actual source, decode dimensions, visibility and renderer errors. Physical Steam Input, audio output and display acceptance still require a Steam Deck.

## Custom library artwork

The ZIP includes `library-artwork/`. Add the existing game shortcut first. In Desktop Steam, open the shortcut's Properties to select `icon.png`. In the library grid, right-click the shortcut and use **Manage > Set Custom Artwork**. Use `library-cover.png` for the portrait tile and `library-capsule.png` for the horizontal tile when it appears. On the game's library details page, right-click the header to set `library-hero.png` as the custom background and `library-logo.png` as the custom logo. The artwork is selected manually in Steam. The shortcut deployment procedure is unchanged.
