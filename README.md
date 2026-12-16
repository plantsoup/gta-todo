# HOME VI · Todoist Mission Map

A **Grand Theft Auto VI / Send Him GTA Missions**-style interactive home mission map powered by your custom floorplan and live **Todoist API v1** sync.

## Features

- **Custom Updated Home Floorplan**:
  - **Ground Floor**: Hall, Stairs, Under-Stairs Store, Lounge (`14'8 × 10'11`), Kitchen/Diner (`18' × 12'1`), plus the updated **Reception** wing partitioned with a **Small Bathroom (WC & Shower)** and **Utility Room (Washer/Dryer/Sink)**.
  - **Detached Garage Office HQ**: Positioned across the back garden patio & stepping-stone path with its own paved driveway, L-shaped workstation desk, dual monitors, and storage shelving.
  - **1st Floor**: Main Bathroom, Landing, Store, Wardrobe, Bedroom 1 (`11'4 × 10'11`), Bedroom 2 (`11'4 × 10'2`), and Bedroom 3 (`8'1 × 6'11`).
- **Live Todoist Sync (`api.todoist.com/api/v1`)**:
  - Pulls projects, sections, and active tasks directly from Todoist.
  - Auto-pins tasks to rooms via Todoist labels (`@kitchen`, `@garage-office`, `@utility-room`, `@small-bathroom`, etc.), section names, or smart keyword matching.
  - Unmatched Todoist tasks appear in the **Unpinned Tasks** tray for one-click pinning onto any room.
  - Creating, editing, completing, reopening, and deleting missions syncs directly with Todoist.
- **GTA VI Mission Experience**:
  - Pan & zoom Vice-styled floorplan map with quick camera focus (`ALL`, `GROUND`, `1ST FLOOR`, `OFFICE HQ`).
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

