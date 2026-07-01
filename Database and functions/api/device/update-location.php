<?php
/**
 * IoT Endpoint: /scstds/api/device/update-location.php
 *
 * Accepts POST from ESP32 trackers with GPS coordinates.
 * Validates device identity via device_keys table.
 * Saves location, updates device health, triggers geofence checks.
 *
 * Request:
 * {
 *   "device_id": "GG001",
 *   "api_key": "DEVICE_SECRET",
 *   "latitude": 2.7747,
 *   "longitude": 32.2990,
 *   "battery": 82,
 *   "timestamp": 1712345678
 * }
 *
 * Response:
 * { "status": "success", "interval": 60 }
 * { "status": "error", "message": "..." }
 */

header("Content-Type: application/json; charset=utf-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type");
header("Access-Control-Allow-Methods: POST, OPTIONS");

// Resolve path to shared functions (two directories up from api/device/)
require_once __DIR__ . "/../../function.php";

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(200);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] === "GET") {
    echo json_encode([
        "status" => "success",
        "message" => "GrazeGuard IoT endpoint. POST GPS data here.",
    ]);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode(["status" => "error", "message" => "Method not allowed."]);
    exit;
}

// Parse input
$input = [];
$raw = file_get_contents("php://input");
if (!empty($raw)) {
    $decoded = json_decode($raw, true);
    if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
        $input = $decoded;
    }
}
if (empty($input)) {
    $input = $_POST;
}

$deviceId  = trim((string) ($input["device_id"] ?? ""));
$apiKey    = trim((string) ($input["api_key"] ?? ""));
$latitude  = isset($input["latitude"]) ? (float) $input["latitude"] : null;
$longitude = isset($input["longitude"]) ? (float) $input["longitude"] : null;
$battery   = isset($input["battery"]) ? (int) $input["battery"] : null;
$timestamp = isset($input["timestamp"]) ? (int) $input["timestamp"] : null;

// Validate required fields
if ($deviceId === "" || $apiKey === "") {
    http_response_code(401);
    echo json_encode(["status" => "error", "message" => "device_id and api_key are required."]);
    exit;
}

if ($latitude === null || $longitude === null) {
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "latitude and longitude are required."]);
    exit;
}

// Validate coordinate range
if (abs($latitude) > 90 || abs($longitude) > 180) {
    http_response_code(400);
    echo json_encode(["status" => "error", "message" => "Invalid coordinate range."]);
    exit;
}

// Clamp battery 0–100
if ($battery !== null) {
    $battery = max(0, min(100, $battery));
}

try {


    // Process the location through the full pipeline
    $result = processIoTLocation($deviceId, $apiKey, $latitude, $longitude, $battery, $timestamp);

    // Get server-configured update interval
    $interval = 10;
    try {
        ensureSystemSettingsTable();
        $rows = runSelect(
            "SELECT setting_value FROM system_settings WHERE setting_key = 'update_interval_sec' LIMIT 1"
        );
        if (!empty($rows)) {
            $interval = max(10, (int) $rows[0]["setting_value"]);
        }
    } catch (Throwable $e) {
        // use default
    }

    echo json_encode([
        "status" => "success",
        "interval" => $interval,
        "farmer_phone" => $result['farmer_phone'] ?? null,
        "herdsman_phone" => $result['herdsman_phone'] ?? null,
        "alert" => $result['alert'] ?? null,
        "received" => [
            "lat" => $latitude,
            "lng" => $longitude
        ]
    ]);
} catch (Throwable $e) {
    $code = 500;
    $msg = $e->getMessage();

    // Use 401 for auth failures
    if (
        stripos($msg, "not registered") !== false ||
        stripos($msg, "invalid api") !== false ||
        stripos($msg, "deactivated") !== false
    ) {
        $code = 401;
    }

    http_response_code($code);
    echo json_encode([
        "status" => "error",
        "message" => $msg,
    ]);
}
