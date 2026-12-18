# Agricultural Valley 01

Agricultural Valley 01 is a Campaign battlefield on Veridian IV. Campaign routes and manual checkpoints retain the battlefield selection, which resolves to the environment ID `highlands-agricultural-valley-01`. The selection uses the visual-family tag when choosing an unvisited battlefield. Normal Arcade retains its existing seven environments.

The approved panorama, surface tile, geology strip, briefing thumbnail and transparent grass strip are stored byte for byte alongside the supplied manifest. The environment reuses Highlands gravity, wind, mist, scorch artwork and music. The existing Highlands map and artwork remain available.

The five-pixel grass strip follows the terrain pixels and skips cliff faces. It is composited below units with the cached terrain materials. Excavation and persistent weapon hazards clear vegetation, and cleared ranges are saved separately from the bounded scorch history. Grass has no collision or ballistic behaviour. If the optional image is unavailable, the terrain renders without it.

## Battlefield fixes

- Standing hulls use support under their remaining soles. The movement planner checks the full footprint along a stride, including near upcoming ledges. Articulated legs follow the local surface. Muzzle and collision origins use the same support height as the hull. Airborne jump height remains separate.
- Ground and fortress windows stay near their owning unit or structure. The renderer tries small offsets around the owner and eases between nearby positions. An aircraft temporarily fades obstructing windows. Window geometry never participates in aircraft route or collision calculations.
