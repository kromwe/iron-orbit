# Iron Orbit v2.11 — Steam Deck Preview

## Install and launch

1. In SteamOS Desktop Mode, download the ZIP and extract the entire **Iron-Orbit-v2.11-SteamDeck** folder to a writable Linux location such as `~/Games`.
2. Open **iron-orbit** in the extracted folder. If your extractor removed the executable bit, enable **Is executable** in Properties or run `chmod +x /path/to/iron-orbit`.
3. In desktop Steam, use **Games → Add a Non-Steam Game to My Library → Browse** and select **iron-orbit**. Set **Start In** to the extracted folder and leave **Force the use of a specific Steam Play compatibility tool** unchecked. Launch it from the Steam library in Desktop or Gaming Mode.

The game includes its Linux x86-64 Electron runtime and local game files. The Steam Deck’s 1280 × 800 screen is used fullscreen by default. Other displays scale to fit. `--windowed` opens a 1280 × 800 window.

## Input and exit

Touchscreen, trackpad and mouse use the existing game controls. In Steam Input, start from **Keyboard (WASD) and Mouse** or a mouse-and-keyboard layout. Map the right trackpad to **As Mouse**, R2 or trackpad click to left mouse, the D-pad to arrow keys, A to Space, and Menu to Escape. Arrow keys adjust aim/power and Space fires when focus is outside a control. Escape opens or closes the existing pause menu. Leave a touch or mouse mapping available for menus, sliders and orbital targeting. Steam Input mappings are optional and have no effect on touch controls.

Save from the pause menu between shots. Return to Mission Control and select **EXIT GAME**. F10, Alt+F4, and Steam’s **Exit game** also close the app. F11 toggles fullscreen.

## Saves and offline play

Manual checkpoints and preferences are in `${XDG_CONFIG_HOME:-~/.config}/Iron Orbit Steam Deck`. Keep that directory when replacing the extracted preview. Browser saves use a separate origin and profile. The desktop wrapper serves local files directly and does not install the website’s service worker.

SteamOS supplies normal Linux graphics and audio system libraries. No Node.js, npm, separate Electron installation, or Internet connection is required to play. This is a preview build. Physical Steam Deck compatibility has not been verified.
