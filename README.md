# GrazeGuard -- Smart Cattle Surveillance, Tracking and Detection System

GrazeGuard is a full-stack cattle tracking system built for small-to-medium scale farmers in East Africa. It combines GPS tracker hardware (ESP32-based collars), a PHP backend API, and a React Native mobile app into one system that lets farmers know exactly where their animals are, and alerts them the moment something goes wrong.

The whole thing was born out of a real need -- cattle theft and straying are constant problems in rural Uganda and across the region. Existing solutions are either too expensive, too complex, or designed for large-scale operations in the West. GrazeGuard is meant to be simple, affordable (about $10-20 per device using off-the-shelf parts), and practical for someone running a small farm with a handful of cows and a smartphone.

---

## How it works

1. A GPS collar (ESP32 + NEO-6M GPS + SIM800C GSM module) is attached to each animal.
2. The device wakes up on a configurable interval (default 10 seconds), gets a GPS fix, and POSTs its coordinates to the backend server over Wi-Fi or GPRS.
3. The backend stores the location, checks it against the farm's geofence boundary, and if the animal is outside the zone, creates an alert and pushes a notification to the farmer's phone.
4. If the device cannot reach the internet, it can fall back to sending an SMS directly to the farmer and herdsman with the alert and GPS coordinates.
5. The farmer uses the mobile app to view a live map, manage cattle, draw geofence boundaries, and receive push notifications.

---

## What is in this repository

This is a monorepo with three components:

```
GrazeGuard/
  Cattletracker App/       React Native (Expo) mobile application
  Database and functions/  PHP backend API and database schema
  Esp32 hardware code/     Arduino firmware for the ESP32 GPS tracker
```

---

## 1. Mobile App (Cattletracker App)

A React Native application built with Expo SDK 54. Runs on Android and iOS.

### Farmer features

- Live map showing cattle positions with real-time updates
- Register and manage individual cattle (breed, weight, gender, date of birth, notes)
- Draw geofence boundaries on the map (circle, polygon, or rectangle)
- View stray alerts, device offline alerts, and low battery warnings
- Push notifications for critical events
- Profile management with avatar upload
- Offline support with queued requests that sync when connectivity returns

### Admin features

- Dashboard with total cattle, total users, total alerts, and recent activity
- Manage all farms and all users across the system
- Full map view showing every tracked animal across every farm
- Device management -- register devices, view connection status, battery levels
- Alert case management -- assign cases, add updates, resolve incidents
- System settings -- tracking mode, update interval, warning buffer distance
- Analytics and farm overview
- Send notifications to individual users

### Tech stack

| Technology              | Purpose                            |
|-------------------------|------------------------------------|
| React Native 0.81       | Cross-platform mobile UI           |
| Expo SDK 54             | Build tooling, notifications, etc. |
| React Navigation 7      | Stack, tab, and drawer navigation  |
| React Native Maps       | Google Maps integration            |
| TanStack React Query    | Server state and caching           |
| AsyncStorage            | Local persistence and offline data |
| Lottie                  | Animations                         |
| Expo Notifications      | Push notification handling          |
| Manrope (Google Fonts)  | Typography                         |

### Project structure

```
Cattletracker App/
  App.js                      App entry point
  app.json                    Expo configuration
  index.js                    Root registration
  src/
    bootstrap/                App initialisation logic
    components/               Reusable UI components
      AlertCard.js            Alert list item
      Card.js                 Generic card wrapper
      CattleCard.js           Cattle list item with status
      Chip.js                 Tag/label chip
      CustomButton.js         Themed button
      EmptyState.js           Empty list placeholder
      Header.js               Screen header bar
      InputField.js           Form input with validation
      OfflineStatusBar.js     Connectivity indicator
      ScreenHeader.js         Page title header
      SkeletonList.js         Loading skeleton list
      SkeletonLoader.js       Loading skeleton placeholder
      StatusPill.js           Coloured status badge
      Toast.js                Toast notification overlay
    config/                   App configuration
    data/                     Static data and constants
    lib/                      Utility functions
    navigation/
      RootNavigator.js        Auth flow and role routing
      TabNavigator.js         Farmer bottom tabs
      AdminTabNavigator.js    Admin bottom tabs
      AdminDrawerNavigator.js Admin side drawer
      navigationRef.js        Navigation reference
    screens/
      LoginScreen.js
      RegisterScreen.js
      ForgotPasswordScreen.js
      OnboardingScreen.js
      HomeScreen.js
      MapScreen.js
      AlertsScreen.js
      RegisterCattleScreen.js
      CattleAnalyticsScreen.js
      ProfileScreen.js
      EditProfileScreen.js
      NotificationSettingsScreen.js
      HelpScreen.js
      admin/
        AdminDashboardScreen.js
        AdminMapScreen.js
        AdminCattleScreen.js
        AdminAddCattleScreen.js
        AdminUsersScreen.js
        AdminAddUserScreen.js
        AdminEditUserScreen.js
        AdminAlertsScreen.js
        AdminDevicesScreen.js
        AdminAnalyticsScreen.js
        AdminSettingsScreen.js
        AdminFarmBoundaryScreen.js
    services/
      api.js                  All API call functions
      apiCore.js              Base HTTP client and auth headers
      session.js              Auth token management
      pushRegistration.js     Expo push token registration
      alertsEvents.js         Alert event emitter
      dataCache.js            Local data caching
      networkState.js         Connectivity monitoring
      offlineQueue.js         Queued requests for offline mode
      offlineSync.js          Background sync when reconnected
    theme/
      colors.js               Colour palette
      typography.js           Font styles
      spacing.js              Layout spacing scale
      index.js                Theme exports
```

---

## 2. Backend API (Database and functions)

A PHP backend that serves as the single API for both the mobile app and the IoT devices. No frameworks, no Composer dependencies -- just PHP hitting MySQL through `mysqli` with prepared statements. This keeps deployment simple; it runs fine on shared hosting or a basic VPS.

### API endpoint

Everything goes through `api.php` as a single entry point. The mobile app sends HTTP POST requests with a JSON body containing an `action` field. Most actions require a Bearer token in the `Authorization` header.

**Example:**

```json
POST /api/api.php
Content-Type: application/json
Authorization: Bearer <auth_token>

{
  "action": "getCattle"
}
```

**Response format:**

```json
{
  "status": "success",
  "message": "Cattle fetched.",
  "data": [ ... ]
}
```

Public actions (no token needed): `login`, `createUser`, `forgotPassword`

### Available actions

**Users:** createUser, getUser, getProfile, viewUsers, updateUser, changePassword, uploadAvatar, setUserStatus, deleteUser, deleteOwnAccount, login, logout, forgotPassword

**Cattle:** addCattle, createCattle, viewCattle, getCattle, updateCattle, deleteCattle

**Farms:** getFarms

**Locations:** saveLocation, getLocations

**Geofencing:** getGeofence, getFarmGeofence, setGeofence, setGeofencePolygon, setFarmGeofencePolygon

**Alerts and cases:** viewAlerts, getAlerts, getAlertsUnreadCount, assignCase, addCaseUpdate, resolveCase, deleteAlert, clearAlerts

**Notifications:** registerPushToken, sendNotification, createNotification, viewNotifications

**Dashboard:** getRecentActivity, getAnalytics, totalCattle, totalUsers, totalAlerts

**Devices and GPS:** addDevice, viewDevices, getTrackingMode, setTrackingMode, getUpdateInterval, setUpdateInterval, getWarningBuffer, setWarningBuffer, registerDeviceKey, getDeviceKeys, deleteDeviceKey, getDeviceHealth, getDeviceStatus, checkDeviceHealth, simulateTick

### IoT device endpoint

The ESP32 trackers do not use the main `api.php`. They have their own lightweight endpoint:

```
POST /api/device/update-location.php
```

```json
{
  "device_id": "GG001",
  "api_key": "DEVICE_SECRET",
  "latitude": 2.7747,
  "longitude": 32.2990,
  "battery": 82
}
```

The device authenticates with a pre-registered API key. On success, the backend responds with the configured polling interval and, if the animal is outside its geofence, the farmer's and herdsman's phone numbers so the device can trigger an SMS.

### Database

MySQL / MariaDB with 12 tables:

| Table              | Purpose                                          |
|--------------------|--------------------------------------------------|
| `users`            | Farmer and admin accounts                        |
| `cattle`           | Individual animals, linked to owners and devices  |
| `devices`          | Registered GPS tracker hardware                  |
| `device_keys`      | API keys for authenticating IoT device calls      |
| `locations`        | GPS coordinate history for each animal           |
| `geofences`        | Per-cattle boundaries                            |
| `farm_geofences`   | Per-farm boundaries (one polygon per farmer)     |
| `alerts`           | Stray, offline, and low battery alerts           |
| `notifications`    | In-app messages from admins to users             |
| `push_tokens`      | Expo push notification tokens per user           |
| `audit_logs`       | Action history for accountability                |
| `system_settings`  | Runtime config (tracking mode, interval, buffer) |

### Project structure

```
Database and functions/
  api.php                  Main API endpoint
  function.php             All business logic, DB helpers, geofence math
  functions.php            Wrapper that loads function.php
  api/
    device/
      update-location.php  IoT endpoint for ESP32 trackers
  scstdsfromxammp.sql      Full database dump (schema + sample data)
```

---

## 3. ESP32 Firmware (Esp32 hardware code)

Arduino firmware for the GPS tracker collar. Designed around a deep-sleep architecture to maximise battery life.

### Hardware

- ESP32 Mini (main controller)
- NEO-6M GPS module (location)
- SIM800C GSM module (SMS fallback and GPRS data)
- Li-ion battery with voltage divider for battery monitoring
- LED indicator

### How the firmware works

1. The ESP32 wakes from deep sleep.
2. Initialises the GPS module and waits for a satellite fix (up to 60 seconds timeout).
3. Reads the battery voltage from the ADC.
4. Connects to Wi-Fi (or GPRS if Wi-Fi is unavailable).
5. POSTs the GPS coordinates, battery level, and device ID to the server.
6. The server responds with the next sleep interval (so the tracking frequency can be changed remotely without reflashing).
7. If the server response includes an alert (animal outside geofence), the firmware initialises the GSM modem and sends an SMS to the farmer and herdsman phone numbers.
8. If the POST fails (no connectivity), the reading is stored in an RTC memory queue (up to 6 entries) and uploaded on the next successful connection.
9. If battery drops below 15%, a low-battery SMS is sent.
10. The ESP32 goes back to deep sleep.

### Pin assignments

| Pin | Function        |
|-----|-----------------|
| 27  | GSM RX          |
| 26  | GSM TX          |
| 16  | GPS RX          |
| 17  | GPS TX          |
| 33  | Battery ADC     |
| 2   | LED indicator   |

### Project structure

```
Esp32 hardware code/
  GrazeGuard_GPS_WiFi/
    GrazeGuard final.ino          Production firmware (Wi-Fi + SIM800 SMS)
    GrazeGuard_GPS_WiFi1.ino      Earlier version (reference)
  other systems.md                Comparison with existing cattle tracking systems
```

---

## Getting started

### Backend setup

1. Install PHP 8.0+ and MySQL/MariaDB 10.4+. XAMPP works fine for local development.

2. Clone this repo:
   ```
   git clone https://github.com/your-username/GrazeGuard.git
   ```

3. Copy the contents of `Database and functions/` into your web server's document root (e.g., `htdocs/`).

4. Create a MySQL database and import the schema:
   ```sql
   CREATE DATABASE scstds CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
   ```
   ```
   mysql -u root -p scstds < scstdsfromxammp.sql
   ```

5. Open `function.php` and update the database credentials in the `db()` function:
   ```php
   $conn = new mysqli("localhost", "your_user", "your_password", "scstds");
   ```

6. Make sure the `uploads/` directory exists and is writable.

7. Verify the API is running:
   ```
   http://localhost/scstds/api.php
   ```

### Mobile app setup

1. Make sure you have Node.js and the Expo CLI installed.

2. Navigate to the app directory:
   ```
   cd "Cattletracker App"
   npm install
   ```

3. Update the API base URL in `app.json` under `expo.extra.apiBaseUrl` to point to your backend.

4. Start the development server:
   ```
   npx expo start
   ```

5. Scan the QR code with Expo Go on your phone, or press `a` to open in an Android emulator.

### ESP32 firmware setup

1. Install the Arduino IDE and add ESP32 board support.

2. Install the required libraries:
   - TinyGSM
   - TinyGPSPlus
   - WiFi (built-in with ESP32 board package)
   - HTTPClient (built-in with ESP32 board package)

3. Open `GrazeGuard final.ino` in the Arduino IDE.

4. Update the configuration at the top of the file:
   - `DEVICE_ID` -- a unique identifier for this tracker (e.g., "GG007")
   - `API_KEY` -- the API key registered on the backend for this device
   - `SERVER_URL` -- your backend's IoT endpoint URL
   - `WIFI_SSID` and `WIFI_PASSWORD` -- if using Wi-Fi
   - `GPRS_APN` -- your SIM card's data APN

5. Select your ESP32 board and upload.

6. On the backend, register the device using the `registerDeviceKey` action with the matching device ID and API key.

---

## Geofence logic

Geofences can be circles, polygons, or rectangles. The system supports both per-cattle and per-farm boundaries. When a GPS coordinate comes in, the backend checks it against the relevant geofence using point-in-polygon math (ray casting) for polygons or simple distance calculation for circles.

If the animal is outside the boundary, the system creates an alert, pushes a notification to the farmer's phone, and (via the ESP32 firmware) can send an SMS directly. There is also a configurable warning buffer -- a number of meters inside the boundary that triggers a warning before the animal fully leaves.

---

## Things to know

- Authentication is token-based. On login, the server generates a token, stores it in the database, and returns it to the client. The client sends it as a Bearer token on all subsequent requests.

- Passwords are hashed with bcrypt.

- All timestamps use the Africa/Kampala timezone (UTC+3).

- Cascade deletes are set up on foreign keys. Deleting a user will cascade to their cattle, locations, alerts, and geofences.

- The system can run in simulation mode for development and demos. Instead of waiting for real GPS data, it generates fake cattle movement. Toggle between `real` and `simulation` via the `setTrackingMode` action.

- There is no rate limiting at the application level. For production deployment, put the API behind a reverse proxy with rate limits.

- The firmware stores up to 6 GPS readings in RTC memory when offline and uploads them all on the next successful connection.

- The server can remotely change the tracking interval without reflashing the device firmware.

---

## Comparison with existing systems

The `Esp32 hardware code/other systems.md` file contains a detailed comparison table between GrazeGuard and existing cattle tracking solutions (Cattlewatch, Smart Paddock, Nofence, etc.). The key differentiators are:

- Very low hardware cost ($10-20 per device)
- No subscription fees (self-hosted, only SIM data costs)
- SMS fallback when GPRS is unavailable
- Remote interval configuration without reflashing
- Full open-source stack with no vendor lock-in
- Purpose-built for GSM-covered rural areas in East Africa

---

## Current status

The system is functionally complete across all three components (firmware, backend, mobile app). The hardware-to-API integration pipeline works end-to-end. Key areas for future work:

- Physical field testing with cattle
- JWT-based authentication to replace simple token auth
- OTP-based password reset
- LoRaWAN support for areas with no GSM coverage
- Animal health and behaviour sensors beyond GPS and battery

---

## Contributing

Fork the repo, make your changes on a branch, and open a pull request. Keep things consistent with the existing code style in each component.

---

## License

This project does not currently have a formal license. If you want to use it, get in touch.
