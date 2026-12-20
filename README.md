# Weather Clock Card

A Home Assistant Lovelace card with a wall-tablet / mobile weather clock UI, based on the Stitch design project [Home Assistant Weather Clock](https://stitch.google.com/projects/6827087008748898547).

![Weather Clock Card](preview.png)

## Features

- Large display clock with seconds and date, toggleable **12H / 24H**
- Live weather hero: condition icon, temperature, feels-like, high/low, humidity, rain chance, wind
- Daylight progress bar driven by `sun.sun` (sunrise → sunset)
- Hourly forecast strip (6 hours on wide, 5 on mobile) — tap an hour to preview it in the hero
- 5-day outlook with temperature range bars
- Configurable indoor sensor tiles (temperature, humidity, AQI, thermostat, etc.)
- Automatic responsive layout: wide layout at ≥ 640px, compact tabbed layout below
- **°C / °F** toggle with automatic conversion of weather and sensor temperatures
- Weather icons are inline SVG (no icon font needed); fonts load from Google Fonts with graceful fallbacks
- Tapping the weather panel or a sensor tile opens Home Assistant's more-info dialog
- Visual editor for the core settings (sensors are configured in YAML)

## Installation

### HACS (custom repository)

1. In HACS, open **⋮ → Custom repositories**.
2. Add this repository URL with category **Lovelace**.
3. Install **Weather Clock Card**, then add the resource if HACS does not do it automatically:
   - URL: `/hacsfiles/ha-clock/weather-clock-card.js`
   - Type: **JavaScript module**

### Manual

1. Copy `weather-clock-card.js` to `/config/www/weather-clock-card.js`.
2. Go to **Settings → Dashboards → ⋮ → Resources → Add resource**:
   - URL: `/local/weather-clock-card.js`
   - Type: **JavaScript module**
3. Hard-refresh the browser.

> Requires Home Assistant 2024.4+ for the `weather.subscribe_forecast` websocket subscription. On older versions the card falls back to `weather.get_forecasts` and the legacy `forecast` attribute.

## Configuration

Add the card with the UI card picker or in YAML:

```yaml
type: custom:weather-clock-card
entity: weather.forecast_home
name: Home · San Francisco
sun_entity: sun.sun
time_format: auto
units: auto
show_seconds: true
sensors:
  - entity: sensor.living_room_temperature
    name: Living Room
    secondary_entity: sensor.living_room_humidity
    icon: weekend
    color: sun
  - entity: sensor.primary_bedroom_temperature
    name: Primary Bedroom
    secondary_entity: sensor.primary_bedroom_humidity
    icon: bed
    color: sky
  - entity: sensor.indoor_aqi
    name: Indoor AQI
    secondary: Good
    icon: eco
    color: emerald
  - entity: climate.thermostat
    name: Thermostat
    icon: mode_heat
    color: sky
```

### Card options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `entity` | string | **required** | Weather entity (e.g. `weather.forecast_home`). |
| `name` | string | friendly name | Label shown in the top bar. |
| `sun_entity` | string | `sun.sun` | Sun entity used for sunrise/sunset and the daylight bar. |
| `time_format` | `auto` \| `12` \| `24` | `auto` | Initial clock format (`auto` follows Home Assistant). Users can still toggle in the UI. |
| `units` | `auto` \| `C` \| `F` | `auto` | Initial temperature unit (`auto` follows Home Assistant). Degrees are converted automatically. |
| `show_seconds` | boolean | `true` | Show the seconds readout in the wide layout. |
| `sensors` | list | `[]` | Indoor sensor tiles. Hide the row by leaving empty. |

### Sensor tile options

Each entry in `sensors` can be a plain entity id (`sensor.living_room_temperature`) or an object:

| Option | Type | Description |
| --- | --- | --- |
| `entity` | string | **required** Sensor or climate entity. |
| `name` | string | Tile label (defaults to the entity's friendly name). |
| `icon` | string | Icon key (see below). Default `sensors`. |
| `color` | `sky` \| `sun` \| `emerald` | Icon accent color. Default `sky`. |
| `secondary` | string | Static text shown after `·`, e.g. `Good`. |
| `secondary_entity` | string | Entity whose state is shown after `·` (e.g. a humidity sensor). |
| `secondary_attribute` | string | Attribute of `entity` shown after `·`. |
| `unit` | string | Override the displayed unit. Use `""` to hide it. |
| `decimals` | number | Decimal places for numeric values. Defaults: `1` for temperatures, otherwise `0` for integers and `1` for decimals. |

Behavior notes:

- Temperature sensors (unit `°C`/`°F`) are converted when the card's °C/°F toggle changes.
- `climate` entities show `current_temperature` (or `temperature`) as the main value and `preset_mode` / shortened `hvac_action` (`Heat`, `Cool`, `Dry`, `Fan`, `Idle`, `Off`) as the secondary value, unless `secondary` is set.

### Supported icon keys

`weekend` (sofa), `bed`, `eco` (leaf), `mode_heat` (flame), `thermostat`, `water_drop`, `air`, `sensors`, `home`, `lightbulb`, `door`, `window`, `power`, `bolt`, `gauge`, `twilight`, `night`.

Aliases: `thermometer`/`temperature`, `humidity`/`water`, `wind`, `light`, `fire`/`climate`, `sofa`. Unknown keys fall back to the `sensors` icon.

### Weather conditions

Condition icons and labels are mapped for all standard Home Assistant weather conditions: `sunny`, `clear-night`, `partlycloudy`, `cloudy`, `rainy`, `pouring`, `snowy`, `snowy-rainy`, `hail`, `fog`, `windy`, `windy-variant`, `lightning`, `lightning-rainy`, `exceptional`.

## Interactions

- **12H / 24H** and **°C / °F** pills toggle formatting on the fly.
- **Hourly items** preview that hour's temperature/condition in the hero; tap **Now** to return to live conditions.
- On narrow cards, use the **Hourly / 5-Day** segmented control inside the Forecast panel.
- Tapping the hero or a sensor tile fires `hass-more-info` for that entity.

## License

MIT
