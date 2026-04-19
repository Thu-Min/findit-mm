# Maestro E2E Tests

End-to-end UI tests for the FindIt MM mobile app. These tests drive a real simulator/device, simulating actual user interactions.

## What tests live here

Per our testing strategy (ARCHITECTURE.md §10), Maestro covers **3 critical user journeys**:

1. `01-search-and-review.yaml` — User searches → finds business → writes review
2. `02-claim-business.yaml` — Business owner submits claim → admin approves
3. `03-moderate-review.yaml` — Admin hides review → review disappears from app

## Running tests

### Prerequisites

- Maestro CLI installed (`brew install mobile-dev-inc/tap/maestro`)
- iOS Simulator or Android Emulator running
- Mobile app running on the simulator (via `pnpm dev:mobile`)

### Run a single test

```bash
maestro test .maestro/01-search-and-review.yaml
```

### Run all tests

```bash
maestro test .maestro/
```

### Interactive mode (record and debug)

```bash
maestro studio
```

## Writing tests

Tests are YAML files. Common commands:

```yaml
appId: com.finditm.app
---
- launchApp
- tapOn: "Search"
- inputText: "Thai massage"
- assertVisible: "Serenity Spa"
- swipe:
    direction: UP
- takeScreenshot: screenshot-name
```

### Expo Go vs EAS build

If testing with Expo Go (development):

```yaml
# Open app via dev URL instead of appId
- openLink: exp://127.0.0.1:8081
```

If testing a production EAS build:

```yaml
appId: com.finditm.app
---
- launchApp
```

See [Maestro docs](https://docs.maestro.dev/) for the full command reference.
