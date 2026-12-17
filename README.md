# HOME VI · Todoist Mission Map

A **Grand Theft Auto VI / Send Him GTA Missions**-style interactive home mission map powered by your custom floorplan and live **Todoist API v1** sync.

## Features

- **Custom Updated Home Floorplan**:
  - **Ground Floor**: Hall, Stairs, Under-Stairs Store, Lounge, Kitchen/Diner, plus the updated **Reception** wing partitioned with a **Small Bathroom (WC & Shower)** and **Utility Room (Washer/Dryer/Sink)**.
  - **Detached Garage Office HQ**: Positioned across the back garden patio & stepping-stone path with its own paved driveway, L-shaped workstation desk, dual monitors, and storage shelving.
  - **1st Floor**: Main Bathroom, Landing, Store, Wardrobe, Bedroom 1, Bedroom 2, and Bedroom 3.
- **Outside Missions on OpenStreetMap (`OUTSIDE (OSM)`)**:
  - Powered by real [OpenStreetMap](https://www.openstreetmap.org/) tiles (with toggleable **Vice Theme** / **Classic OSM**) and Nominatim place search.
  - Drop errand pins anywhere in the world, move your **Home HQ** marker (tap it to jump straight back inside the house), locate via GPS, and open locations directly in OpenStreetMap.
- **Unpinned Missions**:
  - Create tasks without a map pin (`UNPINNED`), or unpin any house/outside mission with one click while keeping it active in Todoist, `BRIEF`, and the **Unpinned** tray.
  - Complete unpinned missions directly or pin them later to either the **House** or **Outside (OSM)** map.
- **Sub-Missions (Required to Close Main Mission)**:
  - Attach multi-step sub-missions to any House, Outside (OSM), or Unpinned mission via the Mission Modal or quick inline `+ ADD SUB-MISSION` controls.
  - All sub-missions must be checked off before the main **MISSION COMPLETE** button unlocks — enforced across the map cards, Brief view, Unpinned tray, and Player Mode share links.
  - Syncs natively with Todoist subtasks (`parent_id`) when connected.
- **Live Todoist Sync (`api.todoist.com/api/v1`)**:
  - Pulls projects, sections, and active tasks directly from Todoist.
  - Auto-pins tasks to rooms via Todoist labels (`@kitchen`, `@garage-office`, `@utility-room`, `@small-bathroom`, `@outside`, etc.), section names, or smart keyword matching.
  - Respects manually unpinned or world-pinned Todoist tasks across syncs.
  - Creating, editing, completing, reopening, and deleting missions syncs directly with Todoist.
- **GTA VI Mission Experience (Desktop & Mobile)**:
  - Mobile-first floor framing (`GROUND`, `OFFICE`, `1ST`, `ALL`), 1-finger touch pan & 2-finger pinch-to-zoom, and docked bottom mission cards.
  - Animated segmented targeting reticles, pink heart rewards (`+♥♥♥`), custom appreciation line (`[Name] will appreciate this`), and full-screen **`MISSION PASSED!`** celebration with synthesized audio.
  - **MAP**, **BRIEF**, and **PROGRESS** tabs plus shareable **Player Mode** mission pack links.

## Running Locally

```bash
npm install
npm run dev
```

Then open [http://localhost:5173](http://localhost:5173).

To connect your Todoist account, click **CONNECT TODOIST** in the top-right header and paste your personal API token from **Todoist Settings → Integrations → Developer** (or set `VITE_TODOIST_API_TOKEN` in a local `.env` file).

## Running with Docker

```bash
docker run -d --name gta-todo -p 8080:8080 --restart unless-stopped spearg/gta:latest
```

Or with Docker Compose:

```bash
docker compose up -d --build
```

