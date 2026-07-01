<?php
header("Content-Type: application/json; charset=utf-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: Content-Type");
header("Access-Control-Allow-Methods: POST, OPTIONS");

require __DIR__ . "/functions.php";
require_once __DIR__ . "/function.php";

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(200);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] === "GET") {
    header("Content-Type: application/json; charset=utf-8");
    http_response_code(200);
    $dbState = "unknown";
    $dbErr = null;
    try {
        db();
        $dbState = "connected";
    } catch (Throwable $e) {
        $dbState = "error";
        $dbErr = $e->getMessage();
    }
    echo json_encode([
        "status" => "success",
        "message" => "CSTS / scstds API is up. All actions require HTTP POST (JSON or form) with an \"action\" field.",
        "data" => [
            "database" => $dbState,
            "database_error" => $dbErr,
            "example_post_json" => [
                "action" => "login",
                "email" => "user@example.com",
                "password" => "…",
            ],
        ],
    ]);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    respondError("Invalid request method", 405);
}

$input = $_POST;
if (empty($input)) {
    $raw = file_get_contents("php://input");
    if (!empty($raw)) {
        $decoded = json_decode($raw, true);
        if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
            $input = $decoded;
        }
    }
}

$action = $input["action"] ?? "";
if ($action === "") {
    respondError("Action is required.");
}

$publicActions = ["login", "createUser", "forgotPassword"];
$actor = 0;
if (in_array($action, $publicActions, true)) {
    try {
        $actor = authenticateRequest();
    } catch (Throwable $e) {
        $actor = 0;
    }
} else {
    $actor = authenticateRequest();
}

try {
    switch ($action) {
        // ================= USERS =================
        case "createUser":
            $role = $input["role"] ?? "farmer";
            if ($role === "admin" && ($actor <= 0 || !isAdminUser($actor))) {
                $role = "farmer";
            }
            $user = createUser(
                $input["name"] ?? "",
                $input["phone"] ?? "",
                $input["email"] ?? "",
                $input["password"] ?? "",
                $role,
                $input["farm_name"] ?? null,
                $input["herdsman_phone"] ?? null
            );
            $newUserId = (int) ($user["user_id"] ?? 0);
           
            $auditActor = $actor > 0 ? $actor : $newUserId;
            logAudit($auditActor, "createUser", "user", (string) $newUserId, ["role" => $role]);
            respondSuccess("User created successfully.", $user);
            break;

        case "getUser":
        case "getProfile":
            $u = getUserProfile((int) ($input["user_id"] ?? 0), $actor);
            respondSuccess("User fetched.", $u);
            break;

        case "viewUsers":
        case "getUsers":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            respondSuccess("Users fetched.", viewUsers());
            break;

        case "updateUser":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            $target = (int) ($input["user_id"] ?? 0);
            if ((int) $actor !== (int) $target && !isAdminUser($actor)) {
                throw new Exception("Access denied.");
            }
            $user = updateUser(
                $input["user_id"] ?? 0,
                $input["name"] ?? "",
                $input["phone"] ?? "",
                $input["farm_name"] ?? null,
                $input["herdsman_phone"] ?? null
            );
            if (!isAdminUser($actor) || (int) $actor === (int) $target) {
                logAudit($actor, "updateUser", "user", (string) $target, null);
            } else {
                logAudit($actor, "updateUser", "user", (string) $target, ["target" => $target]);
            }
            respondSuccess("User updated.", $user);
            break;

        case "changePassword":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            $r = changePassword($actor, $input["current_password"] ?? "", $input["new_password"] ?? "");
            logAudit($actor, "changePassword", "user", (string) $actor, null);
            respondSuccess("Password updated.", $r);
            break;

        case "uploadAvatar":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            if (($input["action"] ?? "") === "remove") {
                runExec("UPDATE users SET avatar_uri = NULL WHERE user_id = ?", "i", [$actor]);
                $r = ["avatar_uri" => null];
            } else {
                $r = updateAvatarFromBase64($actor, $input["image_base64"] ?? "", $input["mime"] ?? "image/jpeg");
            }
            logAudit($actor, "uploadAvatar", "user", (string) $actor, null);
            respondSuccess("Avatar updated.", $r);
            break;

        case "setUserStatus":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            $target = (int) ($input["user_id"] ?? 0);
            if ($target <= 0) {
                throw new Exception("user_id is required.");
            }
            if ($target === (int) $actor) {
                throw new Exception("You cannot change your own status.");
            }
            $user = setUserStatus($target, $input["status"] ?? "active");
            logAudit($actor, "setUserStatus", "user", (string) $target, ["status" => $input["status"] ?? "active"]);
            respondSuccess("User status updated.", $user);
            break;

        case "deleteUser":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            $target = (int) ($input["user_id"] ?? 0);
            if ($target <= 0) {
                throw new Exception("user_id is required.");
            }
            if ($target === (int) $actor) {
                throw new Exception("Use deleteOwnAccount to delete your own account.");
            }
            $result = deleteUser($target);
            logAudit($actor, "deleteUser", "user", (string) $target, null);
            respondSuccess("User deleted.", $result);
            break;

        case "deleteOwnAccount":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            // Audit FIRST so the row survives the cascade delete of the user.
            logAudit($actor, "deleteOwnAccount", "user", (string) $actor, null);
            $result = deleteOwnAccount($actor, $input["password"] ?? "");
            respondSuccess("Account deleted.", $result);
            break;

        case "login":
            $user = loginUser($input["email"] ?? "", $input["password"] ?? "");
            respondSuccess("Login successful.", $user);
            break;

        case "logout":
            $result = logoutUser($actor);
            respondSuccess("Logout successful.", $result);
            break;

        case "forgotPassword":
            $result = forgotPassword(
                $input["email"] ?? "",
                $input["new_password"] ?? ""
            );
            respondSuccess("Password updated successfully.", $result);
            break;

        case "registerPushToken":
            $uid = (int) ($input["user_id"] ?? 0);
            if ($uid <= 0 || $uid !== (int) $actor) {
                throw new Exception("user_id must match the authenticated user.");
            }
            $r = registerPushToken(
                $uid,
                $input["token"] ?? "",
                $input["platform"] ?? "unknown"
            );
            respondSuccess("Push token registered.", $r);
            break;

        case "sendNotification":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            $r = sendNotificationForAdminToUser(
                $actor,
                (int) ($input["target_user_id"] ?? 0),
                $input["title"] ?? "",
                $input["message"] ?? "",
                $input["data"] ?? null
            );
            respondSuccess("Notification sent.", $r);
            break;

        // ================= CATTLE =================
        case "addCattle":
        case "createCattle":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            assertAddCattleOwner($actor, (int) ($input["owner_id"] ?? 0));
            $cattle = addCattle(
                $input["name"] ?? "",
                $input["device_id"] ?? "",
                $input["owner_id"] ?? "",
                $input["breed"] ?? null,
                $input["date_of_birth"] ?? null,
                $input["weight_kg"] ?? null,
                $input["gender"] ?? "unknown",
                $input["notes"] ?? null
            );
            logAudit($actor, "createCattle", "cattle", (string) ($cattle["cattle_id"] ?? ""), null);
            respondSuccess("Cattle created successfully.", $cattle);
            break;

        case "getFarms":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            respondSuccess("Farms fetched.", getFarmsOverview($actor));
            break;

        case "viewCattle":
        case "getCattle":
            if ((int) $actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            simulateCattleMovement();
            respondSuccess("Cattle fetched.", viewCattle($actor));
            break;

        case "simulateTick":
        case "simulateGenerateAlerts":
            simulateCattleMovement();
            respondSuccess("Simulation tick executed.", null);
            break;

        case "updateCattle":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            assertCattleOwnerOrAdmin($actor, (int) ($input["cattle_id"] ?? 0));
            $cattle = updateCattle(
                $input["cattle_id"] ?? 0,
                $input["name"] ?? "",
                $input["device_id"] ?? null,
                $input["breed"] ?? null,
                $input["date_of_birth"] ?? null,
                $input["weight_kg"] ?? null,
                $input["gender"] ?? "unknown",
                $input["notes"] ?? null
            );
            logAudit($actor, "updateCattle", "cattle", (string) ($input["cattle_id"] ?? ""), null);
            respondSuccess("Cattle updated.", $cattle);
            break;

        case "deleteCattle":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            assertCattleOwnerOrAdmin($actor, (int) ($input["cattle_id"] ?? 0));
            $result = deleteCattle($input["cattle_id"] ?? 0);
            logAudit($actor, "deleteCattle", "cattle", (string) ($input["cattle_id"] ?? ""), null);
            respondSuccess("Cattle deleted.", $result);
            break;

        // ================= DEVICES =================
        case "addDevice":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            $device = addDevice($input["device_unique_id"] ?? "");
            logAudit($actor, "addDevice", "device", (string) ($device["device_id"] ?? ""), null);
            respondSuccess("Device added successfully.", $device);
            break;

        case "viewDevices":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            respondSuccess("Devices fetched.", viewDevices());
            break;

        // ================= LOCATIONS (GPS) =================
        case "saveLocation":
            if ((int) $actor <= 0) {
                throw new Exception("actor_user_id is required for saveLocation.");
            }
            
            $dev_id    = $input["device_id"] ?? "";
            $cattle_id = (int) ($input["cattle_id"] ?? 0);
            $latitude  = floatval($input["latitude"] ?? 0.0);
            $longitude = floatval($input["longitude"] ?? 0.0);
            $battery   = isset($input["battery"]) ? (int) $input["battery"] : null;

            // Resolve string tracker ID (e.g. "GG007") to integer device_id
            $resolvedDevId = 0;
            $devIdTrim = trim((string) $dev_id);
            if ($devIdTrim !== "") {
                if (ctype_digit($devIdTrim)) {
                    $resolvedDevId = (int) $devIdTrim;
                } else {
                    $devRows = runSelect(
                        "SELECT device_id FROM devices WHERE device_unique_id = ? LIMIT 1",
                        "s",
                        [$devIdTrim]
                    );
                    if (!empty($devRows)) {
                        $resolvedDevId = (int) $devRows[0]["device_id"];
                    }
                }
            }

            if ($cattle_id > 0) {
                assertCattleOwnerOrAdmin($actor, $cattle_id);
            }

            if ($cattle_id <= 0 || $latitude == 0.0 || $longitude == 0.0) {
                throw new Exception("Invalid coordinates or missing cattle context.");
            }

            saveLocation($resolvedDevId, $cattle_id, $latitude, $longitude);
            
            if ($resolvedDevId > 0 && $battery !== null) {
                updateDeviceHealth($resolvedDevId, $battery);
            }

            respondSuccess("Location saved and geofence evaluated.", null);
            break;

        case "getLocations":
            if ((int) $actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            assertCattleOwnerOrAdmin($actor, (int) ($input["cattle_id"] ?? 0));
            respondSuccess("Locations fetched.", getLocations($input["cattle_id"] ?? 0));
            break;

        // ================= GEOFENCE =================
        case "getGeofence":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            $cidg = (int) ($input["cattle_id"] ?? 0);
            assertCattleOwnerOrAdmin($actor, $cidg);
            respondSuccess("Geofence fetched.", getGeofenceForCattle($cidg));
            break;

        case "getFarmGeofence":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            $ownerId = (int) ($input["owner_id"] ?? 0);
            if ($ownerId <= 0) {
                $ownerId = $actor;
            } else {
                if (!isAdminUser($actor) && (int) $ownerId !== (int) $actor) {
                    throw new Exception("Access denied.");
                }
            }
            respondSuccess("Farm geofence fetched.", getFarmGeofenceForOwner($ownerId));
            break;

        case "setGeofence":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            assertCattleOwnerOrAdmin($actor, (int) ($input["cattle_id"] ?? 0));
            setGeofence(
                $input["cattle_id"] ?? "",
                $input["center_lat"] ?? "",
                $input["center_lng"] ?? "",
                $input["radius"] ?? ""
            );
            logAudit($actor, "setGeofence", "cattle", (string) ($input["cattle_id"] ?? ""), null);
            respondSuccess("Geofence set successfully.", getGeofenceForCattle((int) ($input["cattle_id"] ?? 0)));
            break;

        case "setGeofencePolygon":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            $cidP = (int) ($input["cattle_id"] ?? 0);
            assertCattleOwnerOrAdmin($actor, $cidP);
            $g = setGeofencePolygon(
                $cidP,
                $input["coordinates"] ?? "[]",
                $input["shape_type"] ?? "polygon",
                $input["shape_meta"] ?? null
            );
            logAudit($actor, "setGeofencePolygon", "cattle", (string) $cidP, ["shape_type" => $input["shape_type"] ?? "polygon"]);
            respondSuccess("Polygon geofence saved.", $g);
            break;

        case "setFarmGeofencePolygon":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            $ownerId = (int) ($input["owner_id"] ?? 0);
            if ($ownerId <= 0) {
                $ownerId = $actor;
            } else {
                if (!isAdminUser($actor) && (int) $ownerId !== (int) $actor) {
                    throw new Exception("Access denied.");
                }
            }
            $g = setFarmGeofencePolygon(
                $ownerId,
                $input["coordinates"] ?? "[]",
                $input["shape_type"] ?? "polygon",
                $input["shape_meta"] ?? null
            );
            logAudit($actor, "setFarmGeofencePolygon", "farm_geofence", (string) $ownerId, ["shape_type" => $input["shape_type"] ?? "polygon"]);
            respondSuccess("Farm polygon geofence saved.", $g);
            break;

        // ================= ALERTS =================
        case "viewAlerts":
        case "getAlerts":
            if ((int) $actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            respondSuccess("Alerts fetched.", viewAlerts($actor));
            break;

        case "getAlertsUnreadCount":
            if ((int) $actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            respondSuccess("Unread alerts count fetched.", ["unread" => getUnreadAlertsCount($actor)]);
            break;

        case "assignCase":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            $assigned = assignCase(
                $input["alert_id"] ?? 0,
                $input["assigned_user_id"] ?? 0,
                $input["assigned_by"] ?? null
            );
            logAudit($actor, "assignCase", "alert", (string) ($input["alert_id"] ?? ""), null);
            respondSuccess("Case assigned.", $assigned);
            break;

        case "addCaseUpdate":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            $updated = addCaseUpdate(
                $input["alert_id"] ?? 0,
                $input["user_id"] ?? $actor,
                $input["message"] ?? ""
            );
            respondSuccess("Case update added.", $updated);
            break;

        case "resolveCase":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            assertAlertOwnerOrAdmin($actor, (int) ($input["alert_id"] ?? 0));
            $resolved = resolveCase($input["alert_id"] ?? 0);
            respondSuccess("Case resolved.", $resolved);
            break;

        case "deleteAlert":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            $aid = (int) ($input["alert_id"] ?? 0);
            assertAlertOwnerOrAdmin($actor, $aid);
            $result = deleteAlertById($aid);
            logAudit($actor, "deleteAlert", "alert", (string) $aid, null);
            respondSuccess("Alert deleted.", $result);
            break;

        case "clearAlerts":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            $result = clearAlertsForActor($actor);
            logAudit($actor, "clearAlerts", "alert", null, $result);
            respondSuccess("Alerts cleared.", $result);
            break;

        // ================= NOTIFICATIONS =================
        case "createNotification":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            createNotification(
                $input["user_id"] ?? 0,
                $input["title"] ?? "",
                $input["message"] ?? ""
            );
            respondSuccess("Notification created.", null);
            break;

        case "viewNotifications":
            if ($actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            if (isAdminUser($actor)) {
                respondSuccess("Notifications fetched.", viewNotifications());
            }
            $mine = runSelect(
                "SELECT * FROM notifications WHERE user_id = ? ORDER BY notification_id DESC",
                "i",
                [$actor]
            );
            respondSuccess("Notifications fetched.", $mine);
            break;

        // ================= DASHBOARD / ANALYTICS =================
        case "getRecentActivity":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            $limit = (int) ($input["limit"] ?? 15);
            respondSuccess("Recent activity fetched.", getRecentActivity($actor, $limit));
            break;

        case "getAnalytics":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            respondSuccess("Analytics computed.", getAnalytics());
            break;

        case "totalCattle":
            if ((int) $actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            $list = viewCattle($actor);
            respondSuccess("Total cattle fetched.", ["total" => count($list)]);
            break;

        case "totalUsers":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            respondSuccess("Total users fetched.", ["total" => count(viewUsers())]);
            break;

        case "totalAlerts":
            if ((int) $actor <= 0) {
                throw new Exception("actor_user_id is required.");
            }
            $a = viewAlerts($actor);
            respondSuccess("Total alerts fetched.", ["total" => count($a)]);
            break;

        // ================= GPS TRACKING / DEVICE MANAGEMENT =================
        case "getTrackingMode":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            respondSuccess("Tracking mode fetched.", ["tracking_mode" => getTrackingMode()]);
            break;

        case "setTrackingMode":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            $result = setTrackingMode($input["mode"] ?? "");
            logAudit($actor, "setTrackingMode", "system", null, $result);
            respondSuccess("Tracking mode updated.", $result);
            break;

        case "getUpdateInterval":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            respondSuccess("Update interval fetched.", ["update_interval_sec" => getUpdateInterval()]);
            break;

        case "setUpdateInterval":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            $result = setUpdateInterval($input["seconds"] ?? 60);
            logAudit($actor, "setUpdateInterval", "system", null, $result);
            respondSuccess("Update interval updated.", $result);
            break;

        case "getWarningBuffer":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            respondSuccess("Warning buffer fetched.", ["warning_buffer_m" => getWarningBufferMeters()]);
            break;

        case "setWarningBuffer":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            $result = setWarningBuffer($input["meters"] ?? 25);
            logAudit($actor, "setWarningBuffer", "system", null, $result);
            respondSuccess("Warning buffer updated.", $result);
            break;

        case "registerDeviceKey":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            $result = registerDeviceKey($input["device_id"] ?? "", $input["api_key"] ?? "");
            logAudit($actor, "registerDeviceKey", "device_key", (string) ($result["id"] ?? ""), null);
            respondSuccess("Device key registered.", $result);
            break;

        case "getDeviceKeys":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            respondSuccess("Device keys fetched.", getDeviceKeysList());
            break;

        case "deleteDeviceKey":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            $dkId = (int) ($input["id"] ?? 0);
            $result = deleteDeviceKey($dkId);
            logAudit($actor, "deleteDeviceKey", "device_key", (string) $dkId, null);
            respondSuccess("Device key deleted.", $result);
            break;

        case "getDeviceHealth":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            respondSuccess("Device health fetched.", getDeviceHealth());
            break;

        case "getDeviceStatus":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            $devId = (int) ($input["device_id"] ?? 0);
            if ($devId <= 0) {
                throw new Exception("device_id is required.");
            }
            $status = getDeviceStatusInfo($devId);
            if (!$status) {
                throw new Exception("Device not found.");
            }
            respondSuccess("Device status fetched.", $status);
            break;

        case "checkDeviceHealth":
            if ($actor <= 0 || !isAdminUser($actor)) {
                throw new Exception("Access denied. Admin only.");
            }
            $offlineResult = runDeviceOfflineCheck();
            respondSuccess("Device health check complete.", $offlineResult);
            break;

        default:
            respondError("Action not found.");
    }
} catch (Throwable $e) {
    respondError($e->getMessage(), 500);
}

function respondSuccess($message, $data)
{
    echo json_encode([
        "status" => "success",
        "message" => $message,
        "data" => $data,
    ]);
    exit;
}

function respondError($message, $code = 400)
{
    http_response_code($code);
    echo json_encode([
        "status" => "error",
        "message" => $message,
        "data" => null,
    ]);
    exit;
}