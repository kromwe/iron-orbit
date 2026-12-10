# Iron Orbit — Steam Deck Edition v2.13

1. In SteamOS Desktop Mode, extract Iron-Orbit-v2.13-SteamDeck-x64.zip under Home, for example into ~/Games. Keep the entire extracted folder together.
2. In a terminal, launch it once directly.

   ```sh
   cd ~/Games/Iron-Orbit-v2.13-SteamDeck-x64
   chmod +x ./iron-orbit
   ./iron-orbit
   ```

3. In Steam, add a non-Steam game. For the example above, set Target to `/home/deck/Games/Iron-Orbit-v2.13-SteamDeck-x64/iron-orbit` and Start In to `/home/deck/Games/Iron-Orbit-v2.13-SteamDeck-x64`. Adjust both if you extracted elsewhere. Leave forced compatibility tools disabled.
4. Return to Gaming Mode, select a standard **Gamepad** Steam Input template and launch. The right trackpad can optionally use **As Mouse**. The touchscreen continues to work.
5. Pause and choose **Save Game** between shots. Return to Mission Control and select **Exit Game**, or use Steam's exit action. F10 also quits and F11 toggles fullscreen.

For SteamOS Devkit Client, upload the **extracted folder** containing the executable and resources. Enter **`./iron-orbit`** in the Start Command field before transferring. The command runs from the uploaded folder.

The app opens fullscreen and runs offline. For a window, launch with `./iron-orbit --windowed`. Manual checkpoints, settings and records are stored in `${XDG_CONFIG_HOME:-~/.config}/Iron Orbit Steam Deck`. Keep that directory when moving or updating the game. Extract updates alongside the current version, then point Steam at the new executable. Browser saves are separate.


The desktop runtime starts the title theme automatically. Press A to open Mission Control, then navigate with the D-pad or left stick. Menu settings and checkpoints continue to use the existing application data directory.
