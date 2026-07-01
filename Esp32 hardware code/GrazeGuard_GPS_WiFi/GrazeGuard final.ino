/*
 * GrazeGuard GPS Tracker — Production Firmware (Wi-Fi + SIM800 SMS)
 * Hardware: ESP32 Mini + NEO-6M GPS + SIM800C (for SMS) + Li-ion Battery
 * 
 * Workflow (Deep Sleep Architecture):
 *   Wake Up -> Init GPS -> Get Fix -> Read Battery -> Connect Wi-Fi 
 *   -> POST Location -> Init GSM (if SMS needed) -> Sleep -> Repeat
 */

#define TINY_GSM_MODEM_SIM800
#include <TinyGsmClient.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <TinyGPSPlus.h>
#include <HardwareSerial.h>

// =====================================================
// DEVICE CONFIGURATION
// =====================================================
#define DEVICE_ID       "GG007"           // Unique Device ID
#define API_KEY         "CATTLE"          // Device API Key
const char* SERVER_URL = "https://grazeguard.xyz/api/device/update-location.php";

// =====================================================
// WIFI CONFIGURATION (If applicable)
// =====================================================
const char* WIFI_SSID     = "Infinix Note 30"; 
const char* WIFI_PASSWORD = "elvis2026";       

// =====================================================
// GSM/GPRS CONFIGURATION (If applicable)
// =====================================================
const char* GPRS_APN      = "internet";
const char* GPRS_USER     = "";
const char* GPRS_PASS     = "";

// =====================================================
// SYSTEM CONFIGURATION
// =====================================================
#define DEFAULT_INTERVAL_SEC  10       // Default deep sleep interval in seconds
#define DEBUG_MODE            1        // Set to 0 to disable Serial logging in production

// =====================================================
// PIN ASSIGNMENTS
// =====================================================
#define GSM_RX_PIN      27
#define GSM_TX_PIN      26
#define GPS_RX_PIN      16
#define GPS_TX_PIN      17
#define BATTERY_PIN     33
#define LED_PIN         2

// =====================================================
// BATTERY CALIBRATION
// =====================================================
#define BATTERY_V_MAX   4.2
#define BATTERY_V_MIN   3.0
#define VDIVIDER_FACTOR 2.0

// =====================================================
// LIMITS
// =====================================================
#define GPS_FIX_TIMEOUT_MS    60000   // 1 minute
#define QUEUE_SIZE            6

// =====================================================
// HARDWARE SERIAL
// =====================================================
HardwareSerial SerialGSM(1);
HardwareSerial SerialGPS(2);

TinyGPSPlus gps;
TinyGsm modem(SerialGSM);

// =====================================================
// RTC MEMORY (Survives Deep Sleep)
// =====================================================
RTC_DATA_ATTR unsigned long updateIntervalSec = DEFAULT_INTERVAL_SEC;

// Last known coordinates
RTC_DATA_ATTR double lastLat = 0.0;
RTC_DATA_ATTR double lastLng = 0.0;
RTC_DATA_ATTR bool hasEverHadFix = false;

// SMS Phone Numbers (Fetched from server and saved to RTC Memory)
RTC_DATA_ATTR char currentFarmerPhone[20] = "";
RTC_DATA_ATTR char currentHerdsmanPhone[20] = "";
RTC_DATA_ATTR bool lowBatterySmsSent = false;
struct QueueEntry {
  double latitude;
  double longitude;
  int battery;
  unsigned long timestamp;
  bool valid;
};

RTC_DATA_ATTR QueueEntry uploadQueue[QUEUE_SIZE];
RTC_DATA_ATTR int queueHead = 0;
RTC_DATA_ATTR int queueCount = 0;

// =====================================================
// LED PATTERNS
// =====================================================
void ledOn()  { digitalWrite(LED_PIN, HIGH); }
void ledOff() { digitalWrite(LED_PIN, LOW); }

void ledBlink(int count, int onMs, int offMs) {
  for (int i = 0; i < count; i++) {
    ledOn(); delay(onMs);
    ledOff(); delay(offMs);
  }
}

// =====================================================
// SETUP (Main Workflow)
// =====================================================
void setup() {
  if (DEBUG_MODE) {
    Serial.begin(115200);
    delay(500);
  }
  
  pinMode(LED_PIN, OUTPUT);
  ledOff();
  
  if (DEBUG_MODE) {
    Serial.println("\n========================================");
    Serial.println("  GrazeGuard GPS Tracker v2.0 (Wi-Fi + SMS)");
    Serial.print("  Device: "); Serial.println(DEVICE_ID);
    Serial.println("========================================\n");
  }

  // Init GPS
  if (DEBUG_MODE) Serial.println("[GPS] Initializing NEO-6M...");
  SerialGPS.begin(9600, SERIAL_8N1, GPS_RX_PIN, GPS_TX_PIN);
  delay(500);

  // Step 1: Get GPS fix
  double lat = 0.0, lng = 0.0;
  bool gotFix = waitForGpsFix(lat, lng);

  if (!gotFix && hasEverHadFix) {
    if (DEBUG_MODE) Serial.println("[GPS] Using last known coordinates.");
    lat = lastLat;
    lng = lastLng;
  } else if (!gotFix) {
    if (DEBUG_MODE) Serial.println("[GPS] No fix and no history. Going to sleep.");
    goToSleep();
  }

  if (gotFix) {
    lastLat = lat;
    lastLng = lng;
    hasEverHadFix = true;
  }

  // Step 2: Read battery
  int batteryPct = readBatteryPercent();

  // Step 3: Ensure Wi-Fi connection
  if (!ensureWiFiConnection()) {
    if (DEBUG_MODE) Serial.println("[WIFI] Cannot connect. Queueing data.");
    enqueueLocation(lat, lng, batteryPct);
    
    // Check if we need to send offline queue full SMS via GSM
    if (queueCount >= QUEUE_SIZE - 2) {
       String smsText = "GrazeGuard Alert (" + String(DEVICE_ID) + "): Offline (Wi-Fi drop). Last Location: https://maps.google.com/?q=" + String(lat, 6) + "," + String(lng, 6);
       if (strlen(currentFarmerPhone) > 5)   sendSmsAlert(String(currentFarmerPhone), smsText);
       if (strlen(currentHerdsmanPhone) > 5)  sendSmsAlert(String(currentHerdsmanPhone), smsText);
    }
    
    goToSleep();
  }

  // Send Battery Alert SMS via GSM if needed
  if (batteryPct < 15 && !lowBatterySmsSent) {
    String smsText = "GrazeGuard Alert: Device " + String(DEVICE_ID) + " battery is critically low (" + String(batteryPct) + "%).";
    if (strlen(currentFarmerPhone) > 5)   sendSmsAlert(String(currentFarmerPhone), smsText);
    if (strlen(currentHerdsmanPhone) > 5)  sendSmsAlert(String(currentHerdsmanPhone), smsText);
    lowBatterySmsSent = true; 
  } else if (batteryPct > 20) {
    lowBatterySmsSent = false;
  }

  // Step 4: Send any queued data first
  flushQueue();

  // Step 5: Send current data
  bool ok = postLocation(lat, lng, batteryPct);
  if (!ok) {
    if (DEBUG_MODE) Serial.println("[HTTP] Upload failed. Queueing.");
    enqueueLocation(lat, lng, batteryPct);
    ledBlink(3, 50, 50); // Error
  } else {
    if (DEBUG_MODE) Serial.println("[HTTP] Upload successful.");
    ledOn(); delay(500); ledOff(); // Success
  }

  goToSleep();
}

void loop() {
  // Unused in Deep Sleep architecture
}

// =====================================================
// SLEEP FUNCTION
// =====================================================
void goToSleep() {
  if (DEBUG_MODE) {
    Serial.print("[SLEEP] Entering deep sleep for ");
    Serial.print(updateIntervalSec);
    Serial.println(" seconds...\n");
    Serial.flush();
  }
  
  // Power down modem and wifi to save battery
  modem.poweroff();
  WiFi.disconnect(true);
  WiFi.mode(WIFI_OFF);
  
  esp_sleep_enable_timer_wakeup(updateIntervalSec * 1000000ULL);
  esp_deep_sleep_start();
}

// =====================================================
// GPS FUNCTIONS
// =====================================================
void feedGps() {
  while (SerialGPS.available() > 0) {
    gps.encode(SerialGPS.read());
  }
}

bool waitForGpsFix(double &lat, double &lng) {
  if (DEBUG_MODE) Serial.println("[GPS] Waiting for satellite fix...");
  unsigned long start = millis();

  while (millis() - start < GPS_FIX_TIMEOUT_MS) {
    feedGps();

    if (gps.location.isValid() && gps.location.isUpdated()) {
      lat = gps.location.lat();
      lng = gps.location.lng();

      if (DEBUG_MODE) {
        Serial.print("[GPS] Fix acquired: ");
        Serial.print(lat, 6); Serial.print(", "); Serial.println(lng, 6);
      }
      return true;
    }

    ledBlink(1, 100, 100); // Searching
    delay(500);
  }

  if (DEBUG_MODE) Serial.println("[GPS] Timeout - no fix.");
  return false;
}

// =====================================================
// BATTERY FUNCTIONS
// =====================================================
int readBatteryPercent() {
  int raw = analogRead(BATTERY_PIN);
  float voltage = (raw / 4095.0) * 3.3 * VDIVIDER_FACTOR;

  if (voltage > BATTERY_V_MAX) voltage = BATTERY_V_MAX;
  if (voltage < BATTERY_V_MIN) voltage = BATTERY_V_MIN;

  int pct = (int)(((voltage - BATTERY_V_MIN) / (BATTERY_V_MAX - BATTERY_V_MIN)) * 100.0);
  pct = constrain(pct, 0, 100);

  if (DEBUG_MODE) {
    Serial.print("[BAT] Voltage: "); Serial.print(voltage, 2);
    Serial.print("V -> "); Serial.print(pct); Serial.println("%");
  }
  return pct;
}

// =====================================================
// WIFI FUNCTIONS
// =====================================================
bool ensureWiFiConnection() {
  WiFi.mode(WIFI_STA);
  if (DEBUG_MODE) { Serial.print("[WIFI] Connecting to "); Serial.println(WIFI_SSID); }
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  
  int attempts = 0;
  while (WiFi.status() != WL_CONNECTED && attempts < 20) {
    delay(500);
    if (DEBUG_MODE) Serial.print(".");
    attempts++;
  }
  if (DEBUG_MODE) Serial.println();
  
  if (WiFi.status() == WL_CONNECTED) {
    if (DEBUG_MODE) { Serial.print("[WIFI] Connected! IP: "); Serial.println(WiFi.localIP()); }
    return true;
  }
  
  if (DEBUG_MODE) Serial.println("[WIFI] Connection failed.");
  return false;
}

// =====================================================
// SMS FUNCTIONS (GSM Module just for SMS)
// =====================================================
bool sendSmsAlert(String phone, String message) {
  if (DEBUG_MODE) Serial.println("[GSM] Powering up SIM800C for SMS...");
  SerialGSM.begin(115200, SERIAL_8N1, GSM_RX_PIN, GSM_TX_PIN);
  delay(3000);
  
  if (!modem.testAT()) {
    if (DEBUG_MODE) Serial.println("[GSM] SIM800C not responding! Cannot send SMS.");
    return false;
  }

  // Wait briefly for network registration
  modem.waitForNetwork(15000);

  if (!modem.isNetworkConnected()) {
    if (DEBUG_MODE) Serial.println("[SMS] Cannot send SMS: Not registered to network.");
    return false;
  }
  
  if (DEBUG_MODE) {
    Serial.print("[SMS] Sending SMS to "); Serial.println(phone);
    Serial.print("[SMS] Message: "); Serial.println(message);
  }

  bool res = modem.sendSMS(phone, message);
  
  if (res) {
    if (DEBUG_MODE) Serial.println("[SMS] SMS sent successfully!");
    return true;
  } else {
    if (DEBUG_MODE) Serial.println("[SMS] Failed to send SMS.");
    return false;
  }
}

// =====================================================
// HTTP POST
// =====================================================
bool postLocation(double lat, double lng, int battery) {
  ledBlink(2, 100, 100); // Uploading

  String payload = "{";
  payload += "\"device_id\":\"" + String(DEVICE_ID) + "\",";
  payload += "\"api_key\":\"" + String(API_KEY) + "\",";
  payload += "\"latitude\":" + String(lat, 7) + ",";
  payload += "\"longitude\":" + String(lng, 7) + ",";
  payload += "\"battery\":" + String(battery) + ",";
  payload += "\"timestamp\":" + String((unsigned long)(millis() / 1000));
  payload += "}";

  if (DEBUG_MODE) {
    Serial.print("[HTTP] POST "); Serial.println(SERVER_URL);
    Serial.print("[HTTP] Payload: "); Serial.println(payload);
  }

  HTTPClient http;
  http.begin(SERVER_URL);
  http.addHeader("Content-Type", "application/json");

  int httpResponseCode = http.POST(payload);

  if (httpResponseCode > 0) {
    if (DEBUG_MODE) { Serial.print("[HTTP] Status: "); Serial.println(httpResponseCode); }
    String response = http.getString();
    if (DEBUG_MODE) { Serial.print("[HTTP] Response: "); Serial.println(response); }

    if (httpResponseCode >= 200 && httpResponseCode < 300) {
      int idx = response.indexOf("\"interval\":");
      if (idx >= 0) {
        String numStr = "";
        for (int i = idx + 11; i < (int)response.length(); i++) {
          char c = response.charAt(i);
          if (c >= '0' && c <= '9') {
            numStr += c;
          } else if (numStr.length() > 0) {
            break;
          }
        }
        if (numStr.length() > 0) {
          unsigned long newInterval = numStr.toInt();
          if (newInterval >= 10 && newInterval <= 3600) {
            updateIntervalSec = newInterval;
            if (DEBUG_MODE) { Serial.print("[CFG] Server interval: "); Serial.print(newInterval); Serial.println("s"); }
          }
        }
      }
      
      // Fetch dynamic phone numbers
      int farmerIdx = response.indexOf("\"farmer_phone\":\"");
      if (farmerIdx >= 0) {
        String numStr = "";
        for (int i = farmerIdx + 16; i < (int)response.length(); i++) {
          char c = response.charAt(i);
          if (c == '"') break;
          numStr += c;
        }
        if (numStr.length() > 5 && numStr.length() < 20) {
          numStr.toCharArray(currentFarmerPhone, 20);
        }
      }

      int herdsIdx = response.indexOf("\"herdsman_phone\":\"");
      if (herdsIdx >= 0) {
        String numStr = "";
        for (int i = herdsIdx + 18; i < (int)response.length(); i++) {
          char c = response.charAt(i);
          if (c == '"') break;
          numStr += c;
        }
        if (numStr.length() > 5 && numStr.length() < 20) {
          numStr.toCharArray(currentHerdsmanPhone, 20);
        }
      }
      
      int alertIdx = response.indexOf("\"alert\":\"");
      if (alertIdx >= 0) {
        String alertStr = "";
        for (int i = alertIdx + 9; i < (int)response.length(); i++) {
          char c = response.charAt(i);
          if (c == '"') break;
          alertStr += c;
        }
        if (alertStr == "outside_geofence" || alertStr == "approaching_boundary") {
          String smsText;
          if (alertStr == "outside_geofence") {
            smsText = "GrazeGuard Alert (" + String(DEVICE_ID) + "): Cow has left the geofence! Location: https://maps.google.com/?q=" + String(lat, 6) + "," + String(lng, 6);
          } else {
            smsText = "GrazeGuard Warning (" + String(DEVICE_ID) + "): Cow is approaching the boundary! Location: https://maps.google.com/?q=" + String(lat, 6) + "," + String(lng, 6);
          }
          if (strlen(currentFarmerPhone) > 5)   sendSmsAlert(String(currentFarmerPhone), smsText);
          if (strlen(currentHerdsmanPhone) > 5)  sendSmsAlert(String(currentHerdsmanPhone), smsText);
        }
      }
      http.end();
      return true;
    }
  } else {
    if (DEBUG_MODE) { Serial.print("[HTTP] Connection error: "); Serial.println(httpResponseCode); }
  }
  
  http.end();
  return false;
}

// =====================================================
// UPLOAD QUEUE
// =====================================================
void enqueueLocation(double lat, double lng, int battery) {
  int idx = (queueHead + queueCount) % QUEUE_SIZE;
  if (queueCount >= QUEUE_SIZE) {
    queueHead = (queueHead + 1) % QUEUE_SIZE;
  } else {
    queueCount++;
  }

  uploadQueue[idx].latitude = lat;
  uploadQueue[idx].longitude = lng;
  uploadQueue[idx].battery = battery;
  uploadQueue[idx].timestamp = millis() / 1000;
  uploadQueue[idx].valid = true;

  if (DEBUG_MODE) { Serial.print("[QUEUE] Enqueued. Queue size: "); Serial.println(queueCount); }
}

void flushQueue() {
  if (queueCount == 0) return;

  if (DEBUG_MODE) { Serial.print("[QUEUE] Flushing "); Serial.print(queueCount); Serial.println(" queued entries..."); }

  int processed = 0;
  while (queueCount > 0) {
    QueueEntry &entry = uploadQueue[queueHead];
    if (entry.valid) {
      bool ok = postLocation(entry.latitude, entry.longitude, entry.battery);
      if (!ok) {
        if (DEBUG_MODE) Serial.println("[QUEUE] Flush failed. Will retry next cycle.");
        break;
      }
      entry.valid = false;
      processed++;
    }
    queueHead = (queueHead + 1) % QUEUE_SIZE;
    queueCount--;
  }

  if (DEBUG_MODE) { Serial.print("[QUEUE] Flushed "); Serial.print(processed); Serial.println(" entries."); }
}
