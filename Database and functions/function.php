<?php



/**
 * Shared DB + domain functions for the CSTS backend.
 * Every function returns arrays/scalars so api.php can respond with a
 * consistent JSON envelope (`status`, `message`, `data`).
 *  $conn = new mysqli("localhost", "grazjmnd_elvis", "0781551Elvi$", "grazjmnd_scstds");
   
 */

function db()
{
    static $conn = null;
    if ($conn instanceof mysqli) {
        return $conn;
    }

    $conn = new mysqli("localhost", "root", "", "scstds");
    $conn->set_charset("utf8mb4");
    date_default_timezone_set('Africa/Kampala');
    $conn->query("SET time_zone = '+03:00'");
    if ($conn->connect_error) {
        throw new Exception("Database connection failed: " . $conn->connect_error);
    }
    return $conn;
}

function runSelect($sql, $types = "", $params = [])
{
    $stmt = db()->prepare($sql);
    if (!$stmt) {
        throw new Exception("Prepare failed: " . db()->error);
    }
    if ($types !== "" && !empty($params)) {
        $stmt->bind_param($types, ...$params);
    }
    $stmt->execute();
    $result = $stmt->get_result();
    $rows = [];
    while ($row = $result->fetch_assoc()) {
        $rows[] = $row;
    }
    $stmt->close();
    return $rows;
}

// ================= SCHEMA HELPERS =================

function ensureFarmGeofenceTable()
{
    static $done = false;
    if ($done) {
        return;
    }
    $done = true;
    // Farm-level (owner-level) geofence so a farmer draws ONE polygon for all cows.
    // Kept separate from per-cattle geofences for backwards compatibility.
    runExec(
        "CREATE TABLE IF NOT EXISTS farm_geofences (
            farm_geofence_id INT AUTO_INCREMENT PRIMARY KEY,
            owner_id INT NOT NULL,
            center_lat DECIMAL(10,7) NOT NULL,
            center_lng DECIMAL(10,7) NOT NULL,
            radius DOUBLE NOT NULL,
            polygon_json TEXT DEFAULT NULL,
            shape_type ENUM('polygon','circle','rectangle') NOT NULL DEFAULT 'polygon',
            shape_meta TEXT DEFAULT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            KEY owner_id (owner_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
        "",
        []
    );
    // Best-effort migration of pre-existing tables to new columns.
    foreach (
        [
            "ALTER TABLE farm_geofences ADD COLUMN shape_type ENUM('polygon','circle','rectangle') NOT NULL DEFAULT 'polygon' AFTER polygon_json",
            "ALTER TABLE farm_geofences ADD COLUMN shape_meta TEXT DEFAULT NULL AFTER shape_type",
            "ALTER TABLE alerts ADD COLUMN alert_type VARCHAR(30) DEFAULT 'info' AFTER message",
        ] as $sql
    ) {
        try {
            runExec($sql, "", []);
        } catch (Throwable $e) {
            // Column already exists or other benign error; ignore.
        }
    }
}

function runExec($sql, $types = "", $params = [])
{
    $stmt = db()->prepare($sql);
    if (!$stmt) {
        throw new Exception("Prepare failed: " . db()->error);
    }
    if ($types !== "" && !empty($params)) {
        $stmt->bind_param($types, ...$params);
    }
    $ok = $stmt->execute();
    $insertId = db()->insert_id;
    $affected = $stmt->affected_rows;
    $error = $stmt->error;
    $stmt->close();

    if (!$ok) {
        throw new Exception("Execution failed: " . $error);
    }
    return ["insert_id" => $insertId, "affected_rows" => $affected];
}

// ================= RBAC & AUDIT =================

/**
 * Whether $userId may perform a named abstract action (coarse; resource checks are separate).
 * Roles: admin, farmer.
 */
function hasPermission($userId, $action)
{
    $userId = (int) $userId;
    if ($userId <= 0) {
        return false;
    }
    if (isAdminUser($userId)) {
        return true;
    }
    $farmerAllowed = [
        "create_cattle" => true,
        "read_own" => true,
        "get_profile" => true,
        "register_push" => true,
        "set_geofence" => true,
        "update_own" => true,
    ];
    if (isset($farmerAllowed[$action])) {
        return (bool) $farmerAllowed[$action];
    }
    return false;
}

function logAudit($userId, $action, $entityType = null, $entityId = null, $metadata = null)
{
    $uid = $userId === null ? null : (int) $userId;
    $meta = null;
    if ($metadata !== null) {
        $meta = is_string($metadata) ? $metadata : json_encode($metadata, JSON_UNESCAPED_UNICODE);
    }
    try {
        $uidv = $uid === null ? 0 : (int) $uid;
        runExec(
            "INSERT INTO audit_logs (user_id, action, entity_type, entity_id, metadata, created_at) VALUES (NULLIF(?,0), ?, ?, ?, ?, NOW())",
            "issss",
            [
                $uidv,
                (string) $action,
                $entityType ? (string) $entityType : null,
                $entityId ? (string) $entityId : null,
                $meta,
            ]
        );
    } catch (Throwable $e) {
        // If audit table missing, don't break primary flow
        if (function_exists("error_log")) {
            error_log("audit log failed: " . $e->getMessage());
        }
    }
}

function assertCattleOwnerOrAdmin($actorId, $cattleId)
{
    if ((int) $actorId <= 0) {
        throw new Exception("actor_user_id is required.");
    }
    if (isAdminUser($actorId)) {
        return;
    }
    $rows = runSelect("SELECT owner_id FROM cattle WHERE cattle_id = ? LIMIT 1", "i", [(int) $cattleId]);
    if (empty($rows) || (int) $rows[0]["owner_id"] !== (int) $actorId) {
        throw new Exception("You do not have access to this cattle.");
    }
}

function assertAddCattleOwner($actorId, $ownerId)
{
    if ((int) $actorId <= 0) {
        throw new Exception("actor_user_id is required.");
    }
    if (isAdminUser($actorId)) {
        return;
    }
    if ((int) $ownerId !== (int) $actorId) {
        throw new Exception("You cannot assign cattle to another user.");
    }
}

function assertAlertOwnerOrAdmin($actorId, $alertId)
{
    $actorId = (int) $actorId;
    $alertId = (int) $alertId;
    if ($actorId <= 0) {
        throw new Exception("actor_user_id is required.");
    }
    if ($alertId <= 0) {
        throw new Exception("alert_id is required.");
    }
    if (isAdminUser($actorId)) {
        return;
    }
    $rows = runSelect(
        "SELECT c.owner_id
         FROM alerts a
         INNER JOIN cattle c ON c.cattle_id = a.cattle_id
         WHERE a.alert_id = ?
         LIMIT 1",
        "i",
        [$alertId]
    );
    if (empty($rows) || (int) $rows[0]["owner_id"] !== $actorId) {
        throw new Exception("You do not have access to this alert.");
    }
}

function getUserById($userId)
{
    $rows = runSelect(
        "SELECT user_id, name, phone_number, herdsman_phone_number, email, role, farm_name, avatar_uri, account_status, last_active_at, created_at
         FROM users WHERE user_id = ? LIMIT 1",
        "i",
        [(int) $userId]
    );
    return $rows[0] ?? null;
}

// ================= EXPO PUSH =================

function registerPushToken($userId, $token, $platform = "unknown")
{
    $userId = (int) $userId;
    $token = trim($token);
    if ($userId <= 0 || $token === "") {
        throw new Exception("user_id and token are required.");
    }
    $platform = substr((string) $platform, 0, 32);
    $rows = runSelect("SELECT id FROM push_tokens WHERE user_id = ? AND token = ? LIMIT 1", "is", [$userId, $token]);
    if (!empty($rows)) {
        runExec("UPDATE push_tokens SET platform = ?, updated_at = NOW() WHERE id = ?", "si", [$platform, (int) $rows[0]["id"]]);
    } else {
        runExec("INSERT INTO push_tokens (user_id, token, platform) VALUES (?, ?, ?)", "iss", [$userId, $token, $platform]);
    }
    return ["user_id" => $userId, "registered" => true];
}

function sendNotificationToUser($targetUserId, $title, $message, $data = null)
{
    $title = trim((string) $title);
    $message = trim((string) $message);
    if ($title === "" || $message === "") {
        throw new Exception("title and message are required.");
    }
    return sendExpoPushToUserId((int) $targetUserId, $title, $message, is_array($data) ? $data : []);
}

function sendExpoPushToUserId($userId, $title, $body, array $data = [])
{
    $rows = runSelect("SELECT token FROM push_tokens WHERE user_id = ?", "i", [(int) $userId]);
    if (empty($rows)) {
        return ["sent" => 0, "note" => "no_push_tokens"];
    }
    $messages = [];
    foreach ($rows as $r) {
        $messages[] = [
            "to" => $r["token"],
            "title" => $title,
            "body" => $body,
            "data" => $data,
            "sound" => "default",
        ];
    }
    return expoHttpPushSend($messages);
}

function sendNotificationForAdminToUser($adminActorId, $targetUserId, $title, $message, $data = null)
{
    if (!isAdminUser((int) $adminActorId)) {
        throw new Exception("Only admin can send push notifications to users.");
    }
    $title = trim((string) $title);
    $message = trim((string) $message);
    if ($title === "" || $message === "") {
        throw new Exception("title and message are required.");
    }
    return sendExpoPushToUserId((int) $targetUserId, $title, $message, is_array($data) ? $data : []);
}

function expoHttpPushSend(array $messages)
{
    if (empty($messages)) {
        return ["sent" => 0];
    }
    if (!function_exists("curl_init")) {
        return ["sent" => 0, "error" => "curl not available on server for Expo push."];
    }
    $ch = curl_init("https://exp.host/--/api/v2/push/send");
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER => ["Content-Type: application/json", "Accept: application/json"],
        CURLOPT_POSTFIELDS => json_encode($messages),
    ]);
    $raw = curl_exec($ch);
    curl_close($ch);
    $decoded = is_string($raw) ? @json_decode($raw, true) : null;
    return ["sent" => count($messages), "expo" => $decoded];
}

function pushNotifyCattleAlert($cattleId, $alertId, $message)
{
    $cattleId = (int) $cattleId;
    $alerts = runSelect("SELECT owner_id FROM cattle WHERE cattle_id = ? LIMIT 1", "i", [$cattleId]);
    if (empty($alerts)) {
        return;
    }
    $owner = (int) $alerts[0]["owner_id"];
    $data = [
        "cattleId" => $cattleId,
        "alertId" => (int) $alertId,
        "screen" => "Alerts",
    ];
    sendExpoPushToUserId($owner, "Cattle alert", (string) $message, $data);
    $admins = runSelect("SELECT user_id FROM users WHERE role = 'admin' AND user_id != ?", "i", [$owner]);
    foreach ($admins as $a) {
        sendExpoPushToUserId((int) $a["user_id"], "Admin: Cattle alert", (string) $message, $data);
    }
}

// ================= WELLNESS PUSH (throttled) =================

function wellnessThrottlePath()
{
    return __DIR__ . DIRECTORY_SEPARATOR . "wellness_push_state.json";
}

function shouldFireWellness($cattleId, $type, $minSeconds = 600)
{
    $path = wellnessThrottlePath();
    $cattleId = (int) $cattleId;
    $key = $cattleId . ":" . $type;
    $state = [];
    if (is_readable($path)) {
        $raw = @file_get_contents($path);
        $state = is_string($raw) ? (json_decode($raw, true) ?: []) : [];
    }
    $now = time();
    $last = (int) ($state[$key] ?? 0);
    if ($now - $last < $minSeconds) {
        return false;
    }
    $state[$key] = $now;
    @file_put_contents($path, json_encode($state, JSON_UNESCAPED_SLASHES));
    return true;
}

function runDeviceWellnessPushes()
{
    // Production rule: do not send simulated telemetry alerts (e.g. "low battery (sim.)").
    $out = ["offline" => 0];
    $rows = runSelect(
        "SELECT c.cattle_id, c.owner_id, c.device_id, d.last_seen
         FROM cattle c
         LEFT JOIN devices d ON d.device_id = c.device_id
         WHERE c.device_id IS NOT NULL"
    );
    foreach ($rows as $r) {
        $owner = (int) $r["owner_id"];
        $cid = (int) $r["cattle_id"];
        $ls = $r["last_seen"] ?? null;
        if (!empty($ls) && (time() - strtotime($ls)) > 900 && shouldFireWellness($cid, "offline", 1200)) {
            sendExpoPushToUserId(
                $owner,
                "Device may be offline",
                "We have not heard from a collar recently.",
                ["cattleId" => $cid, "type" => "device_offline", "screen" => "Map"]
            );
            $out["offline"]++;
        }
    }
    return $out;
}

// ================= GEOFENCE GEOMETRY (polygon or circle) =================

function geofencePolygonToPoints($json)
{
    if ($json === null || $json === "") {
        return [];
    }
    if (is_string($json)) {
        $arr = @json_decode($json, true);
    } else {
        $arr = $json;
    }
    if (!is_array($arr) || !isset($arr[0])) {
        return [];
    }
    $points = [];
    foreach ($arr as $p) {
        if (!is_array($p)) {
            continue;
        }
        if (array_key_exists(0, $p) && array_key_exists(1, $p) && !isset($p["lat"])) {
            $lat = (float) $p[0];
            $lng = (float) $p[1];
        } else {
            $lat = (float) ($p["latitude"] ?? $p["lat"] ?? 0);
            $lng = (float) ($p["longitude"] ?? $p["lng"] ?? 0);
        }
        if (abs($lat) > 0.0001 || abs($lng) > 0.0001) {
            $points[] = ["lat" => $lat, "lng" => $lng];
        }
    }
    return $points;
}

function pointInPolygon($lat, $lng, array $polygonPoints)
{
    $n = count($polygonPoints);
    if ($n < 3) {
        return false;
    }
    // Ray casting in projected 2D (lng, lat) order — sufficient for local pasture size.
    $x = (float) $lng;
    $y = (float) $lat;
    $inside = false;
    for ($i = 0, $j = $n - 1; $i < $n; $j = $i++) {
        $xi = (float) $polygonPoints[$i]["lng"];
        $yi = (float) $polygonPoints[$i]["lat"];
        $xj = (float) $polygonPoints[$j]["lng"];
        $yj = (float) $polygonPoints[$j]["lat"];
        $intersect = (($yi > $y) !== ($yj > $y)) &&
            ($x < ($xj - $xi) * ($y - $yi) / ($yj - $yi + 1e-12) + $xi);
        if ($intersect) {
            $inside = !$inside;
        }
    }
    return $inside;
}

function isOutsideGeofenceRow($lat, $lng, array $geo)
{
    $lat = (float) $lat;
    $lng = (float) $lng;
    $pts = geofencePolygonToPoints($geo["polygon_json"] ?? null);
    if (count($pts) >= 3) {
        return !pointInPolygon($lat, $lng, $pts);
    }
    $cLat = (float) ($geo["center_lat"] ?? 0);
    $cLng = (float) ($geo["center_lng"] ?? 0);
    $rad = (float) ($geo["radius"] ?? 0);
    if (abs($cLat) < 1e-6 && abs($cLng) < 1e-6) {
        return true;
    }
    $d = calculateDistance($lat, $lng, $cLat, $cLng);
    return $d > $rad;
}

function getDistanceFromGeofence($lat, $lng, array $geo)
{
    $lat = (float) $lat;
    $lng = (float) $lng;
    $pts = geofencePolygonToPoints($geo["polygon_json"] ?? null);
    if (count($pts) >= 3) {
        $sumLat = 0; $sumLng = 0;
        foreach ($pts as $p) {
            $sumLat += $p["lat"];
            $sumLng += $p["lng"];
        }
        $cLat = $sumLat / count($pts);
        $cLng = $sumLng / count($pts);
        
        $sumD = 0;
        foreach ($pts as $p) {
            $sumD += calculateDistance($cLat, $cLng, $p["lat"], $p["lng"]);
        }
        $rad = $sumD / count($pts);
    } else {
        $cLat = (float) ($geo["center_lat"] ?? 0);
        $cLng = (float) ($geo["center_lng"] ?? 0);
        $rad = (float) ($geo["radius"] ?? 0);
    }
    
    if (abs($cLat) < 1e-6 && abs($cLng) < 1e-6) {
        return 0;
    }
    
    $d = calculateDistance($lat, $lng, $cLat, $cLng);
    $dist = $d - $rad;
    return $dist > 0 ? $dist : 0;
}

function isAdminUser($userId)
{
    $rows = runSelect("SELECT role FROM users WHERE user_id = ? LIMIT 1", "i", [(int)$userId]);
    if (empty($rows)) {
        return false;
    }
    return ($rows[0]["role"] ?? "") === "admin";
}

// ================= USERS =================

function createUser($name, $phone, $email, $password, $role = "farmer", $farmName = null, $herdsmanPhone = null)
{
    $name = trim($name);
    $phone = trim($phone);
    $email = trim($email);
    $role = $role === "admin" ? "admin" : "farmer";

    if ($name === "" || $email === "" || $password === "") {
        throw new Exception("Name, email and password are required.");
    }

    $hashed = password_hash($password, PASSWORD_BCRYPT);
    $farmName = $farmName === null ? null : trim((string) $farmName);
    $herdsmanPhone = $herdsmanPhone === null || trim((string)$herdsmanPhone) === '' ? null : trim((string) $herdsmanPhone);
    
    // Ensure herdsman_phone_number column exists (best-effort migration)
    try {
        runExec("ALTER TABLE users ADD COLUMN herdsman_phone_number VARCHAR(20) DEFAULT NULL", "", []);
    } catch (Throwable $e) { /* Column already exists */ }
    
    $res = runExec(
        "INSERT INTO users(name, phone_number, herdsman_phone_number, email, password, role, farm_name, avatar_uri, account_status, last_active_at, created_at)
         VALUES(?,?,?,?,?,?,?, NULL, 'active', NOW(), NOW())",
        "sssssss",
        [$name, $phone, $herdsmanPhone, $email, $hashed, $role, $farmName]
    );

    $rows = runSelect(
        "SELECT user_id, name, phone_number, herdsman_phone_number, email, role, farm_name, account_status, last_active_at, created_at
         FROM users WHERE user_id = ? LIMIT 1",
        "i",
        [$res["insert_id"]]
    );
    return $rows[0] ?? null;
}

function viewUsers()
{
    // Ensure herdsman_phone_number column exists (best-effort migration)
    try {
        runExec("ALTER TABLE users ADD COLUMN herdsman_phone_number VARCHAR(20) DEFAULT NULL", "", []);
    } catch (Throwable $e) { /* Column already exists */ }

    return runSelect(
        "SELECT user_id, name, phone_number, herdsman_phone_number, email, role, farm_name, avatar_uri, account_status, last_active_at, created_at
         FROM users
         ORDER BY user_id DESC"
    );
}

function updateUser($userId, $name, $phone, $farmName = null, $herdsmanPhone = null)
{
    $userId = (int)$userId;
    if ($userId <= 0) {
        throw new Exception("Invalid user_id.");
    }
    $name = trim((string)$name);
    $phone = trim((string)$phone);
    if ($name === "") {
        throw new Exception("Name is required.");
    }

    $farmName = $farmName === null ? null : trim((string) $farmName);
    $herdsmanPhone = $herdsmanPhone === null || trim((string)$herdsmanPhone) === '' ? null : trim((string)$herdsmanPhone);
    runExec(
        "UPDATE users SET name = ?, phone_number = ?, farm_name = ?, herdsman_phone_number = ? WHERE user_id = ?",
        "ssssi",
        [$name, $phone, $farmName, $herdsmanPhone, $userId]
    );
    $rows = runSelect(
        "SELECT user_id, name, phone_number, herdsman_phone_number, email, role, farm_name, avatar_uri, account_status, last_active_at, created_at
         FROM users WHERE user_id = ? LIMIT 1",
        "i",
        [$userId]
    );
    return $rows[0] ?? null;
}

function changePassword($actorId, $currentPassword, $newPassword)
{
    $actorId = (int) $actorId;
    if ($actorId <= 0) {
        throw new Exception("actor_user_id is required.");
    }
    $currentPassword = (string) ($currentPassword ?? "");
    $newPassword = trim((string) ($newPassword ?? ""));
    if (strlen($newPassword) < 6) {
        throw new Exception("New password must be at least 6 characters.");
    }

    $rows = runSelect("SELECT password FROM users WHERE user_id = ? LIMIT 1", "i", [$actorId]);
    if (empty($rows)) {
        throw new Exception("User not found.");
    }
    $hash = (string) ($rows[0]["password"] ?? "");
    $ok = password_verify($currentPassword, $hash) || $hash === $currentPassword;
    if (!$ok) {
        throw new Exception("Current password is incorrect.");
    }
    $newHash = password_hash($newPassword, PASSWORD_BCRYPT);
    runExec("UPDATE users SET password = ? WHERE user_id = ?", "si", [$newHash, $actorId]);
    return ["changed" => true];
}

function updateAvatarFromBase64($actorId, $base64, $mime = "image/jpeg")
{
    $actorId = (int) $actorId;
    if ($actorId <= 0) {
        throw new Exception("actor_user_id is required.");
    }
    $base64 = (string) ($base64 ?? "");
    if ($base64 === "") {
        throw new Exception("image_base64 is required.");
    }

    // Strip data URL prefix if present.
    if (preg_match('/^data:(.*?);base64,/', $base64, $m)) {
        $mime = $m[1] ?: $mime;
        $base64 = preg_replace('/^data:.*?;base64,/', '', $base64);
    }
    $bin = base64_decode($base64, true);
    if ($bin === false) {
        throw new Exception("Invalid base64 image data.");
    }

    $ext = "jpg";
    $mime = strtolower(trim((string) $mime));
    if (strpos($mime, "png") !== false) $ext = "png";
    if (strpos($mime, "webp") !== false) $ext = "webp";

    $uploadsDir = __DIR__ . DIRECTORY_SEPARATOR . "uploads" . DIRECTORY_SEPARATOR . "avatars";
    if (!is_dir($uploadsDir)) {
        @mkdir($uploadsDir, 0777, true);
    }
    $filename = "user_" . $actorId . "_" . time() . "." . $ext;
    $abs = $uploadsDir . DIRECTORY_SEPARATOR . $filename;
    $ok = @file_put_contents($abs, $bin);
    if ($ok === false) {
        throw new Exception("Failed to write avatar file.");
    }

    // Public path under XAMPP docroot: /scstds/uploads/avatars/<file>
    $path = "/scstds/uploads/avatars/" . $filename;
    runExec("UPDATE users SET avatar_uri = ? WHERE user_id = ?", "si", [$path, $actorId]);
    return ["avatar_uri" => $path];
}

function setUserStatus($userId, $status)
{
    $userId = (int) $userId;
    if ($userId <= 0) {
        throw new Exception("Invalid user_id.");
    }
    $statusRaw = strtolower(trim((string) $status));
    $next = $statusRaw === "blocking" ? "blocking" : "active";
    runExec("UPDATE users SET account_status = ? WHERE user_id = ?", "si", [$next, $userId]);
    return getUserById($userId);
}

function deleteUser($userId)
{
    $userId = (int)$userId;
    if ($userId <= 0) {
        throw new Exception("Invalid user_id.");
    }

    // Clean up dependent records first (best-effort) to avoid FK issues.
    // If your schema uses ON DELETE CASCADE, these will just no-op.
    try {
        runExec("DELETE FROM notifications WHERE user_id = ?", "i", [$userId]);
    } catch (Throwable $e) {
    }
    try {
        runExec("DELETE FROM push_tokens WHERE user_id = ?", "i", [$userId]);
    } catch (Throwable $e) {
    }

    // Cattle and related telemetry
    $cattle = [];
    try {
        $cattle = runSelect("SELECT cattle_id FROM cattle WHERE owner_id = ?", "i", [$userId]);
    } catch (Throwable $e) {
        $cattle = [];
    }
    foreach ($cattle as $c) {
        $cid = (int)($c["cattle_id"] ?? 0);
        if ($cid <= 0) continue;
        try {
            runExec("DELETE FROM locations WHERE cattle_id = ?", "i", [$cid]);
        } catch (Throwable $e) {
        }
        try {
            runExec("DELETE FROM geofences WHERE cattle_id = ?", "i", [$cid]);
        } catch (Throwable $e) {
        }
        try {
            runExec("DELETE FROM alerts WHERE cattle_id = ?", "i", [$cid]);
        } catch (Throwable $e) {
        }
    }
    try {
        runExec("DELETE FROM cattle WHERE owner_id = ?", "i", [$userId]);
    } catch (Throwable $e) {
    }

    runExec("DELETE FROM users WHERE user_id = ?", "i", [$userId]);
    return ["user_id" => $userId, "deleted" => true];
}

function deleteOwnAccount($actorId, $password)
{
    $actorId = (int) $actorId;
    if ($actorId <= 0) {
        throw new Exception("actor_user_id is required.");
    }
    $password = (string) ($password ?? "");
    if ($password === "") {
        throw new Exception("Password confirmation is required.");
    }

    $rows = runSelect("SELECT password FROM users WHERE user_id = ? LIMIT 1", "i", [$actorId]);
    if (empty($rows)) {
        throw new Exception("User not found.");
    }
    $hash = (string) ($rows[0]["password"] ?? "");
    $ok = password_verify($password, $hash) || $hash === $password;
    if (!$ok) {
        throw new Exception("Password is incorrect.");
    }

    // Reuse the same cascading cleanup as deleteUser, but on the actor themselves.
    return deleteUser($actorId);
}

function loginUser($email, $password)
{
    $rows = runSelect("SELECT * FROM users WHERE email = ? LIMIT 1", "s", [trim($email)]);
    if (empty($rows)) {
        throw new Exception("User not found.");
    }

    $user = $rows[0];
    if (strtolower((string)($user["account_status"] ?? "active")) === "blocking") {
        throw new Exception("This account is blocked. Please contact support.");
    }
    $isValid = password_verify($password, $user["password"]) || $user["password"] === $password;
    if (!$isValid) {
        throw new Exception("Invalid password.");
    }

    $token = bin2hex(random_bytes(32));

    try {
        runExec("UPDATE users SET last_active_at = NOW(), auth_token = ? WHERE user_id = ?", "si", [$token, (int) $user["user_id"]]);
    } catch (Throwable $e) {
        // ignore
    }

    $user["auth_token"] = $token;
    unset($user["password"]);
    return $user;
}

function logoutUser($userId)
{
    runExec("UPDATE users SET auth_token = NULL WHERE user_id = ?", "i", [(int)$userId]);
    return true;
}

function authenticateRequest()
{
    $authHeader = '';
    if (isset($_SERVER['HTTP_AUTHORIZATION'])) {
        $authHeader = $_SERVER['HTTP_AUTHORIZATION'];
    } elseif (isset($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
        $authHeader = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    } elseif (function_exists('apache_request_headers')) {
        $requestHeaders = apache_request_headers();
        if (isset($requestHeaders['Authorization'])) {
            $authHeader = $requestHeaders['Authorization'];
        }
    }

    if (preg_match('/Bearer\s(\S+)/', $authHeader, $matches)) {
        $token = $matches[1];
        $rows = runSelect("SELECT user_id, account_status FROM users WHERE auth_token = ? LIMIT 1", "s", [$token]);
        if (!empty($rows)) {
            if (strtolower((string)($rows[0]["account_status"] ?? "active")) === "blocking") {
                throw new Exception("This account is blocked.");
            }
            return (int) $rows[0]['user_id'];
        }
    }
    throw new Exception("Unauthorized. Invalid or missing authentication token.", 401);
}

function forgotPassword($email, $newPassword)
{
    $email = trim((string)$email);
    $newPassword = trim((string)$newPassword);
    if ($email === "" || $newPassword === "") {
        throw new Exception("Email and new password are required.");
    }

    $rows = runSelect("SELECT user_id FROM users WHERE email = ? LIMIT 1", "s", [$email]);
    if (empty($rows)) {
        throw new Exception("User not found.");
    }

    $hash = password_hash($newPassword, PASSWORD_BCRYPT);
    runExec("UPDATE users SET password = ? WHERE email = ?", "ss", [$hash, $email]);
    return ["email" => $email, "updated" => true];
}

// ================= CATTLE =================

/**
 * Resolve a client-supplied device reference to cattle.device_id (FK → devices.device_id).
 * Accepts empty (no tracker), numeric device_id, or devices.device_unique_id (RFID / IMEI label).
 *
 * @param mixed $raw From JSON: number, numeric string, or hardware id string.
 * @return int|null Database devices.device_id, or null when no device is assigned.
 */
function resolveCattleDeviceIdForAssignment($raw)
{
    if ($raw === null || $raw === "") {
        return null;
    }
    $trim = trim((string) $raw);
    if ($trim === "") {
        return null;
    }

    // Prefer numeric match on primary key when the whole token is an integer.
    if (preg_match('/^\d+$/', $trim)) {
        $num = (int) $trim;
        if ($num > 0) {
            $byPk = runSelect(
                "SELECT device_id FROM devices WHERE device_id = ? LIMIT 1",
                "i",
                [$num]
            );
            if (!empty($byPk)) {
                return (int) $byPk[0]["device_id"];
            }
        }
    }

    // Match tracker label / unique id (same value farmers often type in the app).
    $byUnique = runSelect(
        "SELECT device_id FROM devices WHERE device_unique_id = ? LIMIT 1",
        "s",
        [$trim]
    );
    if (!empty($byUnique)) {
        return (int) $byUnique[0]["device_id"];
    }

    // Auto-register device since this app allows on-the-fly registration for testing
    try {
        $newDevice = addDevice($trim);
        if ($newDevice && !empty($newDevice["device_id"])) {
            return (int) $newDevice["device_id"];
        }
    } catch (Exception $e) {
        // Fall back to error if insertion fails
    }

    throw new Exception(
        "This device is not registered. Add it under Admin → Devices first (note the Device ID shown there), " .
        "or leave the tracker field empty and assign it later."
    );
}

function addCattle($name, $deviceId, $ownerId, $breed = null, $dateOfBirth = null, $weightKg = null, $gender = "unknown", $notes = null)
{
    $name = trim($name);
    if ($name === "") {
        throw new Exception("Cattle name is required.");
    }
    $resolvedDeviceId = resolveCattleDeviceIdForAssignment($deviceId);
    $ownerId = (int)$ownerId;
    if ($ownerId <= 0) {
        throw new Exception("Valid owner_id is required.");
    }
    $breed = $breed === null ? null : trim((string)$breed);
    $notes = $notes === null ? null : trim((string)$notes);
    $genderRaw = strtolower(trim((string)$gender));
    $gender = ($genderRaw === "male" || $genderRaw === "female") ? $genderRaw : "unknown";

    $dateOfBirth = $dateOfBirth === null ? null : trim((string)$dateOfBirth);
    if ($dateOfBirth === "") {
        $dateOfBirth = null;
    }
    if ($dateOfBirth !== null && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateOfBirth)) {
        throw new Exception("date_of_birth must be in YYYY-MM-DD format.");
    }

    $weightKg = $weightKg === null ? null : trim((string)$weightKg);
    if ($weightKg === "") {
        $weightKg = null;
    }
    if ($weightKg !== null && !is_numeric($weightKg)) {
        throw new Exception("weight_kg must be a number.");
    }
    if ($weightKg !== null) {
        $weightKg = (float)$weightKg;
        if ($weightKg <= 0) {
            throw new Exception("weight_kg must be greater than 0.");
        }
    }

    // IMPORTANT: mysqli bind_param with type "i" + null becomes 0.
    // We want NULL in DB when device_id is not provided.
    if ($resolvedDeviceId === null) {
        // bind_param cannot take null with "i" safely for device_id, so we use a dedicated statement.
        $stmt = db()->prepare(
            "INSERT INTO cattle(name, breed, date_of_birth, weight_kg, gender, notes, owner_id, created_at)
             VALUES(?,?,?,?,?,?,?,NOW())"
        );
        if (!$stmt) {
            throw new Exception("Prepare failed: " . db()->error);
        }
        $dob = $dateOfBirth;
        $w = $weightKg;
        $stmt->bind_param(
            "sssdssi",
            $name,
            $breed,
            $dob,
            $w,
            $gender,
            $notes,
            $ownerId
        );
        $ok = $stmt->execute();
        $insertId = db()->insert_id;
        $err = $stmt->error;
        $stmt->close();
        if (!$ok) {
            throw new Exception("Execution failed: " . $err);
        }
        $res = ["insert_id" => $insertId, "affected_rows" => 1];
    } else {
        $stmt = db()->prepare(
            "INSERT INTO cattle(name, breed, date_of_birth, weight_kg, gender, notes, device_id, owner_id, created_at)
             VALUES(?,?,?,?,?,?,?,?,NOW())"
        );
        if (!$stmt) {
            throw new Exception("Prepare failed: " . db()->error);
        }
        $dob = $dateOfBirth;
        $w = $weightKg;
        $did = (int)$resolvedDeviceId;
        $stmt->bind_param(
            "sssdssii",
            $name,
            $breed,
            $dob,
            $w,
            $gender,
            $notes,
            $did,
            $ownerId
        );
        $ok = $stmt->execute();
        $insertId = db()->insert_id;
        $err = $stmt->error;
        $stmt->close();
        if (!$ok) {
            throw new Exception("Execution failed: " . $err);
        }
        $res = ["insert_id" => $insertId, "affected_rows" => 1];
    }

    $rows = runSelect(
        "SELECT cattle_id, name, breed, date_of_birth, weight_kg, gender, notes, device_id, owner_id, created_at
         FROM cattle WHERE cattle_id = ? LIMIT 1",
        "i",
        [$res["insert_id"]]
    );
    return $rows[0] ?? null;
}

function viewCattle($actorId = 0)
{
    $baseSql = "SELECT c.cattle_id, c.name, c.breed, c.date_of_birth, c.weight_kg, c.gender, c.notes,
                c.device_id, c.owner_id, c.created_at, u.name AS owner_name, u.farm_name, u.phone_number, u.email,
                d.device_unique_id,
                l.latitude, l.longitude, l.recorded_at
         FROM cattle c
         LEFT JOIN users u ON u.user_id = c.owner_id
         LEFT JOIN devices d ON d.device_id = c.device_id
         LEFT JOIN (
            SELECT l1.*
            FROM locations l1
            INNER JOIN (
                SELECT cattle_id, MAX(recorded_at) AS max_recorded_at
                FROM locations
                GROUP BY cattle_id
            ) latest ON latest.cattle_id = l1.cattle_id AND latest.max_recorded_at = l1.recorded_at
         ) l ON l.cattle_id = c.cattle_id";

    if ((int) $actorId > 0 && !isAdminUser((int) $actorId)) {
        $rows = runSelect(
            $baseSql . " WHERE c.owner_id = ? ORDER BY c.cattle_id DESC",
            "i",
            [(int) $actorId]
        );
    } else {
        $rows = runSelect(
            $baseSql . " ORDER BY c.cattle_id DESC",
            "",
            []
        );
    }

    foreach ($rows as &$row) {
        $cattleId = (int)$row["cattle_id"];
        $movement = getMovementSnapshot($cattleId);
        $activeStray = hasActiveStrayAlert($cattleId);
        $activeWarning = hasActiveWarningAlert($cattleId);

        // Backend-derived status (UI-friendly).
        // In 'real' tracking mode, populate battery_level from the devices table.
        // In 'simulation' mode, leave as null (no fabricated telemetry).
        $batteryLevel = null;
        $trackingMode = getTrackingMode();
        if ($trackingMode === 'real' && !empty($row['device_id'])) {
            try {
                $devRows = runSelect(
                    "SELECT last_battery_level, connection_status FROM devices WHERE device_id = ? LIMIT 1",
                    "i",
                    [(int) $row['device_id']]
                );
                if (!empty($devRows)) {
                    $batteryLevel = $devRows[0]['last_battery_level'] !== null
                        ? (int) $devRows[0]['last_battery_level']
                        : null;
                }
            } catch (Throwable $e) {
                // ignore
            }
        }
        $row["battery_level"] = $batteryLevel;
        $row["speed_mps"] = $movement["speed_mps"];
        $row["is_moving"] = (bool) ($movement["is_moving"] ?? false);

        if ($activeStray) {
            $row["status"] = "stray";
            $row["computed_status"] = "stray";
        } elseif ($activeWarning) {
            $row["status"] = "warning";
            $row["computed_status"] = "warning";
        } elseif ($row["is_moving"]) {
            $row["status"] = "moving";
            $row["computed_status"] = "safe";
        } else {
            $row["status"] = "safe";
            $row["computed_status"] = "safe";
        }
    }
    unset($row);

    return $rows;
}

function getMovementSnapshot($cattleId)
{
    $points = runSelect(
        "SELECT latitude, longitude, recorded_at
         FROM locations
         WHERE cattle_id = ?
         ORDER BY recorded_at DESC
         LIMIT 2",
        "i",
        [(int)$cattleId]
    );
    if (count($points) < 2) {
        return ["is_moving" => false, "speed_mps" => 0];
    }

    $latest = $points[0];
    $previous = $points[1];
    $distance = calculateDistance(
        (float)$latest["latitude"],
        (float)$latest["longitude"],
        (float)$previous["latitude"],
        (float)$previous["longitude"]
    );
    $seconds = max(
        1,
        strtotime($latest["recorded_at"]) - strtotime($previous["recorded_at"])
    );
    $speed = $distance / $seconds;
    return [
        "is_moving" => $distance >= 10,
        "speed_mps" => round($speed, 2),
    ];
}

function hasActiveStrayAlert($cattleId)
{
    // Primary check: uses alert_type column (added by migration).
    // Falls back to legacy LIKE match if alert_type column doesn't exist yet.
    try {
        $rows = runSelect(
            "SELECT COUNT(*) AS total
             FROM alerts
             WHERE cattle_id = ?
               AND status = 'sent'
               AND alert_type = 'stray'",
            "i",
            [(int)$cattleId]
        );
        return ((int)($rows[0]["total"] ?? 0)) > 0;
    } catch (Throwable $e) {
        // Fallback: alert_type column not yet added — use legacy LIKE match.
        $rows = runSelect(
            "SELECT COUNT(*) AS total
             FROM alerts
             WHERE cattle_id = ?
               AND status = 'sent'
               AND (message LIKE '%outside the boundary%' OR message LIKE '%Breach Detected%')",
            "i",
            [(int)$cattleId]
        );
        return ((int)($rows[0]["total"] ?? 0)) > 0;
    }
}

function hasActiveWarningAlert($cattleId)
{
    try {
        $rows = runSelect(
            "SELECT COUNT(*) AS total
             FROM alerts
             WHERE cattle_id = ?
               AND status = 'sent'
               AND alert_type = 'warning'",
            "i",
            [(int)$cattleId]
        );
        return ((int)($rows[0]["total"] ?? 0)) > 0;
    } catch (Throwable $e) {
        $rows = runSelect(
            "SELECT COUNT(*) AS total
             FROM alerts
             WHERE cattle_id = ?
               AND status = 'sent'
               AND (message LIKE '%approaching boundary%' OR message LIKE '%warning%')",
            "i",
            [(int)$cattleId]
        );
        return ((int)($rows[0]["total"] ?? 0)) > 0;
    }
}

// NOTE: Battery level is not currently captured from devices in this backend.
// When hardware provides it, store it in DB (e.g. on `devices`) and expose it here.

function updateCattle($cattleId, $name, $deviceId = null, $breed = null, $dateOfBirth = null, $weightKg = null, $gender = "unknown", $notes = null)
{
    $cattleId = (int)$cattleId;
    if ($cattleId <= 0) {
        throw new Exception("Invalid cattle_id.");
    }
    $name = trim((string)$name);
    if ($name === "") {
        throw new Exception("Cattle name is required.");
    }
    $resolvedDeviceId = resolveCattleDeviceIdForAssignment($deviceId);

    $breed = $breed === null ? null : trim((string)$breed);
    $notes = $notes === null ? null : trim((string)$notes);
    $genderRaw = strtolower(trim((string)$gender));
    $gender = ($genderRaw === "male" || $genderRaw === "female") ? $genderRaw : "unknown";

    $dateOfBirth = $dateOfBirth === null ? null : trim((string)$dateOfBirth);
    if ($dateOfBirth === "") {
        $dateOfBirth = null;
    }
    if ($dateOfBirth !== null && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $dateOfBirth)) {
        throw new Exception("date_of_birth must be in YYYY-MM-DD format.");
    }

    $weightKg = $weightKg === null ? null : trim((string)$weightKg);
    if ($weightKg === "") {
        $weightKg = null;
    }
    if ($weightKg !== null && !is_numeric($weightKg)) {
        throw new Exception("weight_kg must be a number.");
    }
    if ($weightKg !== null) {
        $weightKg = (float)$weightKg;
        if ($weightKg <= 0) {
            throw new Exception("weight_kg must be greater than 0.");
        }
    }

    if ($resolvedDeviceId === null) {
        $stmt = db()->prepare(
            "UPDATE cattle
             SET name = ?, breed = ?, date_of_birth = ?, weight_kg = ?, gender = ?, notes = ?, device_id = NULL
             WHERE cattle_id = ?"
        );
        if (!$stmt) {
            throw new Exception("Prepare failed: " . db()->error);
        }
        $dob = $dateOfBirth;
        $w = $weightKg;
        $stmt->bind_param("sssdssi", $name, $breed, $dob, $w, $gender, $notes, $cattleId);
        $ok = $stmt->execute();
        $err = $stmt->error;
        $stmt->close();
        if (!$ok) {
            throw new Exception("Execution failed: " . $err);
        }
    } else {
        $stmt = db()->prepare(
            "UPDATE cattle
             SET name = ?, breed = ?, date_of_birth = ?, weight_kg = ?, gender = ?, notes = ?, device_id = ?
             WHERE cattle_id = ?"
        );
        if (!$stmt) {
            throw new Exception("Prepare failed: " . db()->error);
        }
        $dob = $dateOfBirth;
        $w = $weightKg;
        $did = (int)$resolvedDeviceId;
        $stmt->bind_param("sssdssii", $name, $breed, $dob, $w, $gender, $notes, $did, $cattleId);
        $ok = $stmt->execute();
        $err = $stmt->error;
        $stmt->close();
        if (!$ok) {
            throw new Exception("Execution failed: " . $err);
        }
    }
    $rows = runSelect(
        "SELECT cattle_id, name, breed, date_of_birth, weight_kg, gender, notes, device_id, owner_id, created_at
         FROM cattle WHERE cattle_id = ? LIMIT 1",
        "i",
        [$cattleId]
    );
    return $rows[0] ?? null;
}

function deleteCattle($cattleId)
{
    $cattleId = (int)$cattleId;
    if ($cattleId <= 0) {
        throw new Exception("Invalid cattle_id.");
    }
    runExec("DELETE FROM cattle WHERE cattle_id = ?", "i", [$cattleId]);
    return ["cattle_id" => $cattleId, "deleted" => true];
}

// ================= DEVICES =================

function addDevice($deviceUniqueId)
{
    if (trim($deviceUniqueId) === "") {
        throw new Exception("device_unique_id is required.");
    }
    $res = runExec(
        "INSERT INTO devices(device_unique_id, status, created_at) VALUES(?, 'active', NOW())",
        "s",
        [trim($deviceUniqueId)]
    );
    $rows = runSelect("SELECT * FROM devices WHERE device_id = ? LIMIT 1", "i", [$res["insert_id"]]);
    return $rows[0] ?? null;
}

function viewDevices()
{
    return runSelect("SELECT * FROM devices ORDER BY device_id DESC");
}

// ================= LOCATIONS (GPS DATA) =================

function saveLocation($deviceId, $cattleId, $lat, $lng)
{
    $res = runExec(
        "INSERT INTO locations(device_id, cattle_id, latitude, longitude, recorded_at) VALUES(?,?,?,?,NOW())",
        "iidd",
        [(int)$deviceId, (int)$cattleId, (float)$lat, (float)$lng]
    );

    if ((int) $deviceId > 0) {
        try {
            runExec("UPDATE devices SET last_seen = NOW() WHERE device_id = ?", "i", [(int) $deviceId]);
        } catch (Throwable $e) {
        }
    }

    checkGeofence((int) $cattleId, (float) $lat, (float) $lng);
    return $res;
}

function getLocations($cattleId)
{
    return runSelect(
        "SELECT * FROM locations WHERE cattle_id = ? ORDER BY recorded_at DESC",
        "i",
        [(int)$cattleId]
    );
}

// ================= GEOFENCE =================

function setGeofence($cattleId, $centerLat, $centerLng, $radius)
{
    return runExec(
        "INSERT INTO geofences(cattle_id, center_lat, center_lng, radius, created_at) VALUES(?,?,?,?,NOW())",
        "iddd",
        [(int) $cattleId, (float) $centerLat, (float) $centerLng, (float) $radius]
    );
}

/**
 * Save polygon pasture boundary (adds a new geofence row; polygon takes precedence in checks when present).
 * $coordinates: JSON string or array of { "latitude", "longitude" } vertices (closed loop implied).
 */
function setGeofencePolygon($cattleId, $coordinates, $shapeType = "polygon", $shapeMeta = null)
{
    $cattleId = (int) $cattleId;
    if ($cattleId <= 0) {
        throw new Exception("cattle_id is required.");
    }
    $raw = is_array($coordinates) ? json_encode($coordinates, JSON_UNESCAPED_UNICODE) : trim((string) $coordinates);
    $pts = geofencePolygonToPoints($raw);
    if (count($pts) < 3) {
        throw new Exception("At least three vertices are required for a polygon.");
    }
    $sumLat = 0.0;
    $sumLng = 0.0;
    foreach ($pts as $p) {
        $sumLat += (float) $p["lat"];
        $sumLng += (float) $p["lng"];
    }
    $n = count($pts);
    $cLat = $sumLat / $n;
    $cLng = $sumLng / $n;
    $radius = 200.0;
    $shapeType = normalizeShapeType($shapeType);
    $metaRaw = encodeShapeMeta($shapeMeta);
    try {
        runExec(
            "INSERT INTO geofences (cattle_id, center_lat, center_lng, radius, polygon_json, shape_type, shape_meta, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())",
            "idddsss",
            [$cattleId, $cLat, $cLng, $radius, $raw, $shapeType, $metaRaw]
        );
    } catch (Throwable $e) {
        runExec(
            "INSERT INTO geofences (cattle_id, center_lat, center_lng, radius, polygon_json, created_at) VALUES (?, ?, ?, ?, ?, NOW())",
            "iddds",
            [$cattleId, $cLat, $cLng, $radius, $raw]
        );
    }
    return getGeofenceForCattle($cattleId);
}

function normalizeShapeType($shapeType)
{
    $t = strtolower(trim((string) ($shapeType ?? "polygon")));
    if (!in_array($t, ["polygon", "circle", "rectangle"], true)) {
        return "polygon";
    }
    return $t;
}

function encodeShapeMeta($meta)
{
    if ($meta === null || $meta === "") {
        return null;
    }
    if (is_string($meta)) {
        $trim = trim($meta);
        if ($trim === "") return null;
        // assume already-JSON string; pass through
        return $trim;
    }
    return json_encode($meta, JSON_UNESCAPED_UNICODE);
}

// ================= FARM (OWNER) GEOFENCE =================

function getFarmGeofenceForOwner($ownerId)
{
    ensureFarmGeofenceTable();
    $rows = runSelect(
        "SELECT * FROM farm_geofences WHERE owner_id = ? ORDER BY farm_geofence_id DESC LIMIT 1",
        "i",
        [(int) $ownerId]
    );
    $geo = $rows[0] ?? null;
    if ($geo) {
        $buffer = getWarningBufferMeters();
        $geo = generateWarningBoundary($geo, $buffer);
    }
    return $geo;
}

function getFarmsOverview($actorId)
{
    if ((int) $actorId <= 0 || !isAdminUser((int) $actorId)) {
        throw new Exception("Access denied. Admin only.");
    }
    ensureFarmGeofenceTable();
    // Latest geofence per owner_id.
    $rows = runSelect(
        "SELECT u.user_id AS owner_id,
                u.name AS farmer_name,
                u.email,
                u.phone_number,
                u.farm_name,
                fg.farm_geofence_id,
                fg.center_lat,
                fg.center_lng,
                fg.radius,
                fg.polygon_json,
                fg.created_at AS geofence_created_at
         FROM users u
         LEFT JOIN (
            SELECT f1.*
            FROM farm_geofences f1
            INNER JOIN (
              SELECT owner_id, MAX(farm_geofence_id) AS max_id
              FROM farm_geofences
              GROUP BY owner_id
            ) latest ON latest.owner_id = f1.owner_id AND latest.max_id = f1.farm_geofence_id
         ) fg ON fg.owner_id = u.user_id
         WHERE u.role = 'farmer'
         ORDER BY u.user_id DESC"
    );
    return $rows;
}

function setFarmGeofencePolygon($ownerId, $coordinates, $shapeType = "polygon", $shapeMeta = null)
{
    ensureFarmGeofenceTable();
    $ownerId = (int) $ownerId;
    if ($ownerId <= 0) {
        throw new Exception("owner_id is required.");
    }
    $raw = is_array($coordinates) ? json_encode($coordinates, JSON_UNESCAPED_UNICODE) : trim((string) $coordinates);
    $pts = geofencePolygonToPoints($raw);
    if (count($pts) < 3) {
        throw new Exception("At least three vertices are required for a polygon.");
    }
    $sumLat = 0.0;
    $sumLng = 0.0;
    foreach ($pts as $p) {
        $sumLat += (float) $p["lat"];
        $sumLng += (float) $p["lng"];
    }
    $n = count($pts);
    $cLat = $sumLat / $n;
    $cLng = $sumLng / $n;
    $radius = 200.0;
    $shapeType = normalizeShapeType($shapeType);
    $metaRaw = encodeShapeMeta($shapeMeta);
    try {
        runExec(
            "INSERT INTO farm_geofences (owner_id, center_lat, center_lng, radius, polygon_json, shape_type, shape_meta, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW())",
            "idddsss",
            [$ownerId, $cLat, $cLng, $radius, $raw, $shapeType, $metaRaw]
        );
    } catch (Throwable $e) {
        runExec(
            "INSERT INTO farm_geofences (owner_id, center_lat, center_lng, radius, polygon_json, created_at) VALUES (?, ?, ?, ?, ?, NOW())",
            "iddds",
            [$ownerId, $cLat, $cLng, $radius, $raw]
        );
    }
    return getFarmGeofenceForOwner($ownerId);
}

function getGeofenceForCattle($cattleId)
{
    $rows = runSelect(
        "SELECT * FROM geofences WHERE cattle_id = ? ORDER BY geofence_id DESC LIMIT 1",
        "i",
        [(int) $cattleId]
    );
    $geo = $rows[0] ?? null;
    if ($geo) {
        $buffer = getWarningBufferMeters();
        $geo = generateWarningBoundary($geo, $buffer);
    }
    return $geo;
}

/**
 * Alias used by the main api.php getGeofence action.
 * Returns the latest geofence row for a cattle (same as getGeofenceForCattle).
 */
function getGeofenceForCrumbs($cattleId)
{
    return getGeofenceForCattle((int) $cattleId);
}

function generateWarningBoundary(array $geo, $bufferMeters)
{
    $bufferMeters = max(0, (float) $bufferMeters);
    if ($bufferMeters == 0) {
        $geo["warning_polygon_json"] = $geo["polygon_json"] ?? null;
        $geo["warning_buffer_m"] = 0;
        return $geo;
    }

    $pts = geofencePolygonToPoints($geo["polygon_json"] ?? null);
    if (count($pts) >= 3) {
        $n = count($pts);
        
        $sumLat = 0; $sumLng = 0;
        foreach ($pts as $p) {
            $sumLat += $p["lat"];
            $sumLng += $p["lng"];
        }
        $cLat = $sumLat / $n;
        $cLng = $sumLng / $n;
        
        $minR = INF;
        foreach ($pts as $p) {
            $d = calculateDistance($cLat, $cLng, $p["lat"], $p["lng"]);
            if ($d < $minR) $minR = $d;
        }
        
        $actualBuffer = min($bufferMeters, $minR * 0.4);
        if ($actualBuffer < 0) $actualBuffer = 0;
        
        $newPts = [];
        foreach ($pts as $p) {
            $vLat = $p["lat"];
            $vLng = $p["lng"];
            $distToCentroid = calculateDistance($cLat, $cLng, $vLat, $vLng);
            
            if ($distToCentroid > 0) {
                $scale = max(0.1, 1 - ($actualBuffer / $distToCentroid));
                $newLat = $cLat + ($vLat - $cLat) * $scale;
                $newLng = $cLng + ($vLng - $cLng) * $scale;
                $newPts[] = ["lat" => $newLat, "lng" => $newLng];
            } else {
                $newPts[] = $p;
            }
        }
        
        $geo["warning_polygon_json"] = json_encode($newPts, JSON_UNESCAPED_UNICODE);
        $geo["warning_buffer_m"] = $actualBuffer;
        
    } else {
        $rad = (float) ($geo["radius"] ?? 0);
        $actualBuffer = min($bufferMeters, max(0, $rad * 0.4));
        $geo["warning_radius"] = max(10, $rad - $actualBuffer);
        $geo["warning_buffer_m"] = $actualBuffer;
    }
    return $geo;
}

function isOutsideWarningGeofenceRow($lat, $lng, array $geo)
{
    $lat = (float) $lat;
    $lng = (float) $lng;
    
    // Check if warning_polygon_json exists
    if (!empty($geo["warning_polygon_json"])) {
        $pts = geofencePolygonToPoints($geo["warning_polygon_json"]);
        if (count($pts) >= 3) {
            return !pointInPolygon($lat, $lng, $pts);
        }
    }
    
    // Fallback to circle
    $cLat = (float) ($geo["center_lat"] ?? 0);
    $cLng = (float) ($geo["center_lng"] ?? 0);
    $rad = (float) ($geo["warning_radius"] ?? ($geo["radius"] ?? 0));
    if (abs($cLat) < 1e-6 && abs($cLng) < 1e-6) {
        return true;
    }
    $d = calculateDistance($lat, $lng, $cLat, $cLng);
    return $d > $rad;
}

function checkGeofence($cattleId, $lat, $lng)
{
    // Prefer cattle-specific geofence; fallback to farm-level geofence for the owner.
    $geoRows = runSelect(
        "SELECT * FROM geofences WHERE cattle_id = ? ORDER BY geofence_id DESC LIMIT 1",
        "i",
        [(int) $cattleId]
    );
    $geo = $geoRows[0] ?? null;
    if (empty($geo)) {
        $ownerRows = runSelect("SELECT owner_id FROM cattle WHERE cattle_id = ? LIMIT 1", "i", [(int) $cattleId]);
        $ownerId = (int) ($ownerRows[0]["owner_id"] ?? 0);
        if ($ownerId > 0) {
            $geo = getFarmGeofenceForOwner($ownerId);
        }
    }
    if (empty($geo)) {
        error_log("[GrazeGuard] checkGeofence: no geofence found for cattle_id={$cattleId}. Ask the farmer to draw and save a farm boundary in the app.");
        return false;
    }
    
    // Generate the warning boundary dynamically
    $bufferMeters = getWarningBufferMeters();
    $geo = generateWarningBoundary($geo, $bufferMeters);
    
    // 3-State Detection
    // State 1: Inside warning boundary (SAFE)
    // State 2: Outside warning boundary but inside actual boundary (WARNING)
    // State 3: Outside actual boundary (STRAY)
    
    $isOutsideActual = isOutsideGeofenceRow($lat, $lng, $geo);
    $isOutsideWarning = isOutsideWarningGeofenceRow($lat, $lng, $geo);
    
    $cRows = runSelect("SELECT c.name as cattle_name, u.name as owner_name, u.farm_name, u.phone_number FROM cattle c LEFT JOIN users u ON c.owner_id = u.user_id WHERE c.cattle_id = ?", "i", [(int) $cattleId]);
    $cattleName = $cRows[0]["cattle_name"] ?? "Unknown";
    $ownerName = $cRows[0]["owner_name"] ?? "Unknown";
    $farmName = $cRows[0]["farm_name"] ?? "Unknown Farm";
    
    $snap = getMovementSnapshotDetailed($cattleId);
    $direction = $snap["direction"] ?? "unknown direction";
    
    $dist = getDistanceFromGeofence($lat, $lng, $geo);
    $distStr = $dist > 0 ? round($dist) . "m" : "unknown distance";
    $timestamp = date("Y-m-d H:i:s");

    if ($isOutsideActual) {
        // STATE: STRAY
        // Check for recent alert
        try {
            $existing = runSelect("SELECT alert_id FROM alerts WHERE cattle_id = ? AND status = 'sent' AND alert_type = 'stray' AND created_at >= DATE_SUB(NOW(), INTERVAL 2 MINUTE) LIMIT 1", "i", [(int) $cattleId]);
        } catch (Throwable $e) {
            $existing = runSelect("SELECT alert_id FROM alerts WHERE cattle_id = ? AND status = 'sent' AND message LIKE '%outside the boundary%' AND created_at >= DATE_SUB(NOW(), INTERVAL 2 MINUTE) LIMIT 1", "i", [(int) $cattleId]);
        }
        if (empty($existing)) {
            $message = "Cattle {$cattleName} belonging to {$farmName} (Owner: {$ownerName}) has moved outside the boundary! Moving {$direction}. Distance from farm: {$distStr}. Location: {$lat}, {$lng}. Time: {$timestamp}";
            createAlert($cattleId, $message);
        }
        return true;
    } elseif ($isOutsideWarning) {
        // STATE: WARNING
        // First auto-resolve any stray alerts since they are back inside the actual boundary
        try {
            runExec("UPDATE alerts SET status = 'read' WHERE cattle_id = ? AND status = 'sent' AND alert_type = 'stray'", "i", [(int) $cattleId]);
        } catch (Throwable $e) {
            runExec("UPDATE alerts SET status = 'read' WHERE cattle_id = ? AND status = 'sent' AND (message LIKE '%outside the boundary%' OR message LIKE '%Breach Detected%')", "i", [(int) $cattleId]);
        }
        
        // Generate warning alert with 5-minute deduplication
        try {
            $existingWarning = runSelect("SELECT alert_id FROM alerts WHERE cattle_id = ? AND status = 'sent' AND alert_type = 'warning' AND created_at >= DATE_SUB(NOW(), INTERVAL 5 MINUTE) LIMIT 1", "i", [(int) $cattleId]);
        } catch (Throwable $e) {
            $existingWarning = runSelect("SELECT alert_id FROM alerts WHERE cattle_id = ? AND status = 'sent' AND (message LIKE '%approaching boundary%' OR message LIKE '%warning%') AND created_at >= DATE_SUB(NOW(), INTERVAL 5 MINUTE) LIMIT 1", "i", [(int) $cattleId]);
        }
        
        if (empty($existingWarning)) {
            $message = "⚠️ Warning: Cattle {$cattleName} belonging to {$farmName} is approaching the boundary! Moving {$direction}. Distance to boundary: {$distStr}. Location: {$lat}, {$lng}. Time: {$timestamp}";
            createAlert($cattleId, $message);
        }
        return true;
    } else {
        // STATE: SAFE
        // Auto-resolve stray AND warning alerts
        try {
            runExec("UPDATE alerts SET status = 'read' WHERE cattle_id = ? AND status = 'sent' AND alert_type IN ('stray', 'warning')", "i", [(int) $cattleId]);
        } catch (Throwable $e) {
            runExec("UPDATE alerts SET status = 'read' WHERE cattle_id = ? AND status = 'sent' AND (message LIKE '%outside the boundary%' OR message LIKE '%Breach Detected%' OR message LIKE '%approaching boundary%' OR message LIKE '%warning%')", "i", [(int) $cattleId]);
        }
        return false;
    }
}

function calculateDistance($lat1, $lon1, $lat2, $lon2)
{
    $earthRadius = 6371000;
    $dLat = deg2rad($lat2 - $lat1);
    $dLon = deg2rad($lon2 - $lon1);
    $a = sin($dLat / 2) * sin($dLat / 2) +
         cos(deg2rad($lat1)) * cos(deg2rad($lat2)) *
        sin($dLon / 2) * sin($dLon / 2);
    $c = 2 * atan2(sqrt($a), sqrt(1 - $a));
    return $earthRadius * $c;
}

// ================= ALERTS =================

function createAlert($cattleId, $message)
{
    $message = trim($message);
    $existing = runSelect(
        "SELECT alert_id
         FROM alerts
         WHERE cattle_id = ?
           AND status = 'sent'
           AND message = ?
           AND created_at >= DATE_SUB(NOW(), INTERVAL 2 MINUTE)
         ORDER BY alert_id DESC
         LIMIT 1",
        "is",
        [(int)$cattleId, $message]
    );
    if (!empty($existing)) {
        $rows = runSelect(
            "SELECT * FROM alerts WHERE alert_id = ? LIMIT 1",
            "i",
            [(int)$existing[0]["alert_id"]]
        );
        return $rows[0] ?? null;
    }

    // Determine alert type for structured querying (avoids fragile LIKE matches).
    $alertType = 'info';
    if (stripos($message, 'outside the boundary') !== false || stripos($message, 'Breach Detected') !== false) {
        $alertType = 'stray';
    } elseif (stripos($message, 'Tracker Offline') !== false) {
        $alertType = 'device_offline';
    } elseif (stripos($message, 'Low Battery') !== false) {
        $alertType = 'low_battery';
    } elseif (stripos($message, 'approaching boundary') !== false || stripos($message, 'warning') !== false) {
        $alertType = 'warning';
    }

    // Insert with alert_type; fall back gracefully if column hasn't been added yet.
    try {
        $res = runExec(
            "INSERT INTO alerts(cattle_id, alert_type, message, status, created_at) VALUES(?, ?, ?, 'sent', NOW())",
            "iss",
            [(int) $cattleId, $alertType, $message]
        );
    } catch (Throwable $e) {
        // Column doesn't exist yet — insert without it.
        $res = runExec(
            "INSERT INTO alerts(cattle_id, message, status, created_at) VALUES(?, ?, 'sent', NOW())",
            "is",
            [(int) $cattleId, $message]
        );
    }
    $newId = (int) $res["insert_id"];
    $rows = runSelect("SELECT * FROM alerts WHERE alert_id = ? LIMIT 1", "i", [$newId]);
    $row = $rows[0] ?? null;
    if ($row) {
        try {
            pushNotifyCattleAlert($cattleId, $newId, $message);
        } catch (Throwable $e) {
            if (function_exists("error_log")) {
                error_log("push notify failed: " . $e->getMessage());
            }
        }
    }
    return $row;
}

function viewAlerts($actorId = 0)
{
    $sql = "SELECT a.*, c.name AS cattle_name, c.owner_id, u.name AS farmer_name
         FROM alerts a
         LEFT JOIN cattle c ON c.cattle_id = a.cattle_id
         LEFT JOIN users u ON u.user_id = c.owner_id";

    if ((int) $actorId > 0 && !isAdminUser((int) $actorId)) {
        $rows = runSelect(
            $sql . " WHERE c.owner_id = ? ORDER BY a.created_at DESC",
            "i",
            [(int) $actorId]
        );
    } else {
        $rows = runSelect(
            $sql . " ORDER BY a.created_at DESC",
            "",
            []
        );
    }

    // Enrich alerts with computed stray context:
    // - latest coordinates
    // - distance from boundary (estimate)
    // - direction of movement (bearing → cardinal)
    foreach ($rows as &$r) {
        $cid = (int) ($r["cattle_id"] ?? 0);
        $loc = $cid > 0 ? getLatestLocationForCattle($cid) : null;
        $r["latitude"] = $loc ? (float) $loc["latitude"] : null;
        $r["longitude"] = $loc ? (float) $loc["longitude"] : null;
        $r["location_recorded_at"] = $loc ? ($loc["recorded_at"] ?? null) : null;

        $snap = $cid > 0 ? getMovementSnapshotDetailed($cid) : ["bearing_deg" => null, "direction" => null];
        $r["bearing_deg"] = $snap["bearing_deg"];
        $r["direction"] = $snap["direction"];

        $geo = $cid > 0 ? getActiveGeofenceRowForCattleOrFarm($cid) : null;
        if ($geo && $loc) {
            $dist = distanceFromGeofenceBoundaryMeters((float)$loc["latitude"], (float)$loc["longitude"], $geo);
            $r["distance_from_geofence_m"] = $dist;
        } else {
            $r["distance_from_geofence_m"] = null;
        }

        $r["stray_since"] = $r["created_at"] ?? null;
        $msg = (string)($r["message"] ?? "");
        $r["is_stray"] = (($r["alert_type"] ?? "") === 'stray') || (stripos($msg, "outside the boundary") !== false);
        $r["is_warning"] = (($r["alert_type"] ?? "") === 'warning') || (stripos($msg, "approaching boundary") !== false || stripos($msg, "warning") !== false);
    }
    unset($r);

    return $rows;
}

function getLatestLocationForCattle($cattleId)
{
    $rows = runSelect(
        "SELECT latitude, longitude, recorded_at
         FROM locations
         WHERE cattle_id = ?
         ORDER BY recorded_at DESC
         LIMIT 1",
        "i",
        [(int) $cattleId]
    );
    return $rows[0] ?? null;
}

function getActiveGeofenceRowForCattleOrFarm($cattleId)
{
    $geoRows = runSelect(
        "SELECT * FROM geofences WHERE cattle_id = ? ORDER BY geofence_id DESC LIMIT 1",
        "i",
        [(int) $cattleId]
    );
    $geo = $geoRows[0] ?? null;
    if (!empty($geo)) {
        return $geo;
    }
    $ownerRows = runSelect("SELECT owner_id FROM cattle WHERE cattle_id = ? LIMIT 1", "i", [(int) $cattleId]);
    $ownerId = (int) ($ownerRows[0]["owner_id"] ?? 0);
    if ($ownerId > 0) {
        return getFarmGeofenceForOwner($ownerId);
    }
    return null;
}

function bearingDegrees($lat1, $lng1, $lat2, $lng2)
{
    $phi1 = deg2rad((float)$lat1);
    $phi2 = deg2rad((float)$lat2);
    $dLambda = deg2rad((float)$lng2 - (float)$lng1);
    $y = sin($dLambda) * cos($phi2);
    $x = cos($phi1) * sin($phi2) - sin($phi1) * cos($phi2) * cos($dLambda);
    $brng = atan2($y, $x);
    $deg = fmod((rad2deg($brng) + 360.0), 360.0);
    return $deg;
}

function bearingToCardinal($deg)
{
    if ($deg === null) return null;
    $dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
    $idx = (int) round(((float)$deg % 360) / 45.0) % 8;
    return $dirs[$idx];
}

function getMovementSnapshotDetailed($cattleId)
{
    $points = runSelect(
        "SELECT latitude, longitude, recorded_at
         FROM locations
         WHERE cattle_id = ?
         ORDER BY recorded_at DESC
         LIMIT 2",
        "i",
        [(int)$cattleId]
    );
    if (count($points) < 2) {
        return ["bearing_deg" => null, "direction" => null];
    }
    $latest = $points[0];
    $previous = $points[1];
    $deg = bearingDegrees(
        (float)$previous["latitude"],
        (float)$previous["longitude"],
        (float)$latest["latitude"],
        (float)$latest["longitude"]
    );
    return ["bearing_deg" => round($deg, 1), "direction" => bearingToCardinal($deg)];
}

function distanceFromGeofenceBoundaryMeters($lat, $lng, array $geo)
{
    $pts = geofencePolygonToPoints($geo["polygon_json"] ?? null);
    if (count($pts) >= 3) {
        return distancePointToPolygonMeters($lat, $lng, $pts);
    }
    $cLat = (float) ($geo["center_lat"] ?? 0);
    $cLng = (float) ($geo["center_lng"] ?? 0);
    $rad = (float) ($geo["radius"] ?? 0);
    if (abs($cLat) < 1e-6 && abs($cLng) < 1e-6) {
        return null;
    }
    $d = calculateDistance($lat, $lng, $cLat, $cLng);
    return max(0.0, $d - $rad);
}

function distancePointToPolygonMeters($lat, $lng, array $polygonPoints)
{
    // Equirectangular projection around the point for small areas.
    $R = 6371000.0;
    $lat0 = deg2rad((float)$lat);
    $x0 = 0.0;
    $y0 = 0.0;

    $min = null;
    $n = count($polygonPoints);
    for ($i = 0; $i < $n; $i++) {
        $j = ($i + 1) % $n;
        $a = $polygonPoints[$i];
        $b = $polygonPoints[$j];
        $ax = deg2rad((float)$a["lng"] - (float)$lng) * cos($lat0) * $R;
        $ay = deg2rad((float)$a["lat"] - (float)$lat) * $R;
        $bx = deg2rad((float)$b["lng"] - (float)$lng) * cos($lat0) * $R;
        $by = deg2rad((float)$b["lat"] - (float)$lat) * $R;
        $d = distancePointToSegment2d($x0, $y0, $ax, $ay, $bx, $by);
        if ($min === null || $d < $min) $min = $d;
    }
    return $min === null ? null : round($min, 1);
}

function distancePointToSegment2d($px, $py, $ax, $ay, $bx, $by)
{
    $vx = $bx - $ax;
    $vy = $by - $ay;
    $wx = $px - $ax;
    $wy = $py - $ay;
    $c1 = $wx * $vx + $wy * $vy;
    if ($c1 <= 0) {
        return sqrt(($px - $ax) * ($px - $ax) + ($py - $ay) * ($py - $ay));
    }
    $c2 = $vx * $vx + $vy * $vy;
    if ($c2 <= 0) {
        return sqrt(($px - $ax) * ($px - $ax) + ($py - $ay) * ($py - $ay));
    }
    $t = $c1 / $c2;
    if ($t >= 1) {
        return sqrt(($px - $bx) * ($px - $bx) + ($py - $by) * ($py - $by));
    }
    $projx = $ax + $t * $vx;
    $projy = $ay + $t * $vy;
    return sqrt(($px - $projx) * ($px - $projx) + ($py - $projy) * ($py - $projy));
}

function getUnreadAlertsCount($actorId = 0)
{
    $actorId = (int) $actorId;
    if ($actorId <= 0) {
        throw new Exception("actor_user_id is required.");
    }
    // Farmers: count unread ("sent") alerts for their own cattle only.
    // Admins: count unread alerts across all cattle.
    if (isAdminUser($actorId)) {
        $rows = runSelect("SELECT COUNT(*) AS t FROM alerts WHERE status = 'sent'", "", []);
        return (int) ($rows[0]["t"] ?? 0);
    }
    $rows = runSelect(
        "SELECT COUNT(*) AS t
         FROM alerts a
         INNER JOIN cattle c ON c.cattle_id = a.cattle_id
         WHERE a.status = 'sent'
           AND c.owner_id = ?",
        "i",
        [$actorId]
    );
    return (int) ($rows[0]["t"] ?? 0);
}

function resolveCase($alertId)
{
    runExec("UPDATE alerts SET status = 'read' WHERE alert_id = ?", "i", [(int)$alertId]);
    $rows = runSelect("SELECT * FROM alerts WHERE alert_id = ? LIMIT 1", "i", [(int)$alertId]);
    return $rows[0] ?? null;
}

function deleteAlertById($alertId)
{
    $alertId = (int) $alertId;
    if ($alertId <= 0) {
        throw new Exception("alert_id is required.");
    }
    runExec("DELETE FROM alerts WHERE alert_id = ?", "i", [$alertId]);
    return ["alert_id" => $alertId, "deleted" => true];
}

function clearAlertsForActor($actorId)
{
    $actorId = (int) $actorId;
    if ($actorId <= 0) {
        throw new Exception("actor_user_id is required.");
    }
    if (isAdminUser($actorId)) {
        $res = runExec("DELETE FROM alerts", "", []);
        return ["cleared" => true, "deleted" => (int) ($res["affected_rows"] ?? 0)];
    }
    $res = runExec(
        "DELETE a FROM alerts a
         INNER JOIN cattle c ON c.cattle_id = a.cattle_id
         WHERE c.owner_id = ?",
        "i",
        [$actorId]
    );
    return ["cleared" => true, "deleted" => (int) ($res["affected_rows"] ?? 0)];
}

function assignCase($alertId, $userId, $assignedBy = null)
{
    $alertRows = runSelect("SELECT * FROM alerts WHERE alert_id = ? LIMIT 1", "i", [(int)$alertId]);
    if (empty($alertRows)) {
        throw new Exception("Alert not found.");
    }

    $title = "Case Assignment";
    $message = "Alert #{$alertId} was assigned to user #{$userId}";
    if (!empty($assignedBy)) {
        $message .= " by {$assignedBy}";
    }
    createNotification((int)$userId, $title, $message);
    return ["alert_id" => (int)$alertId, "assigned_to" => (int)$userId];
}

function addCaseUpdate($alertId, $userId, $updateText)
{
    if (trim($updateText) === "") {
        throw new Exception("Update message is required.");
    }

    $title = "Case Update";
    $message = "Alert #{$alertId}: {$updateText}";
    createNotification((int)$userId, $title, $message);
    return ["alert_id" => (int)$alertId, "updated_by" => (int)$userId, "message" => $updateText];
}

// ================= NOTIFICATIONS =================

function createNotification($userId, $title, $message)
{
    return runExec(
        "INSERT INTO notifications(user_id, title, message, is_read, created_at) VALUES(?, ?, ?, 0, NOW())",
        "iss",
        [(int)$userId, trim((string)$title), trim((string)$message)]
    );
}

function viewNotifications()
{
    return runSelect("SELECT * FROM notifications ORDER BY notification_id DESC");
}

// ================= ACTIVITY (admin dashboard) =================

function getRecentActivity($actorId, $limit = 15)
{
    if ((int) $actorId <= 0 || !isAdminUser((int) $actorId)) {
        throw new Exception("Access denied. Admin only.");
    }
    $limit = (int) $limit;
    if ($limit <= 0) $limit = 15;
    if ($limit > 50) $limit = 50;

    $auditRows = runSelect(
        "SELECT a.id AS audit_id, a.user_id, u.name AS user_name, a.action, a.entity_type, a.entity_id, a.metadata, a.created_at
         FROM audit_logs a
         LEFT JOIN users u ON u.user_id = a.user_id
         ORDER BY a.id DESC
         LIMIT " . $limit
    );

    $out = [];
    foreach ($auditRows as $r) {
        $action = (string) ($r["action"] ?? "");
        $entityType = $r["entity_type"] ? (string) $r["entity_type"] : null;
        $entityId = $r["entity_id"] ? (string) $r["entity_id"] : null;
        $who = $r["user_name"] ? (string) $r["user_name"] : ($r["user_id"] ? ("User #" . (int) $r["user_id"]) : "System");
        $createdTs = strtotime((string) ($r["created_at"] ?? "")) ?: 0;

        $title = $action;
        if ($action === "createCattle") $title = $who . " created a cattle record.";
        if ($action === "updateCattle") $title = $who . " updated a cattle record.";
        if ($action === "deleteCattle") $title = $who . " deleted a cattle record.";
        if ($action === "createUser") $title = $who . " created a user account.";
        if ($action === "updateUser") $title = $who . " updated a user account.";
        if ($action === "deleteUser") $title = $who . " deleted a user account.";
        if ($action === "deleteOwnAccount") $title = $who . " deleted their account.";
        if ($action === "setUserStatus") $title = $who . " changed a user's status.";
        if ($action === "uploadAvatar") $title = $who . " updated their profile photo.";
        if ($action === "changePassword") $title = $who . " changed their password.";
        if ($action === "setGeofence" || $action === "setGeofencePolygon") $title = $who . " updated a cattle geofence.";
        if ($action === "setFarmGeofencePolygon") $title = $who . " updated the farm geofence.";
        if ($action === "assignCase") $title = $who . " assigned an alert case.";
        if ($action === "resolveCase") $title = $who . " resolved an alert case.";
        if ($action === "deleteAlert") $title = $who . " deleted an alert.";
        if ($action === "clearAlerts") $title = $who . " cleared alerts.";
        if ($action === "addCaseUpdate") $title = $who . " added a case update.";
        if ($action === "registerPushToken") $title = $who . " registered a push token.";

        $out[] = [
            "id" => "audit_" . (int) ($r["audit_id"] ?? 0),
            "kind" => "audit",
            "action" => $action,
            "entity_type" => $entityType,
            "entity_id" => $entityId,
            "title" => $title,
            "meta" => $r["created_at"] ?? null,
            "created_at" => $r["created_at"] ?? null,
            "_ts" => $createdTs,
        ];
    }

    // Also surface stray-alert events (movement-derived) directly from the alerts table,
    // since each location ping is too noisy to log individually.
    $strayRows = runSelect(
        "SELECT a.alert_id, a.cattle_id, a.message, a.created_at,
                c.name AS cattle_name, c.owner_id, u.name AS farmer_name
         FROM alerts a
         LEFT JOIN cattle c ON c.cattle_id = a.cattle_id
         LEFT JOIN users u ON u.user_id = c.owner_id
         ORDER BY a.alert_id DESC
         LIMIT " . $limit
    );
    foreach ($strayRows as $r) {
        $cattle = (string) ($r["cattle_name"] ?? ("Cattle #" . (int) ($r["cattle_id"] ?? 0)));
        $farmer = (string) ($r["farmer_name"] ?? "");
        $title = $cattle . " triggered a stray alert"
            . ($farmer !== "" ? (" (" . $farmer . ")") : "")
            . ".";
        $createdTs = strtotime((string) ($r["created_at"] ?? "")) ?: 0;
        $out[] = [
            "id" => "alert_" . (int) ($r["alert_id"] ?? 0),
            "kind" => "alert",
            "action" => "strayAlert",
            "entity_type" => "alert",
            "entity_id" => (string) ($r["alert_id"] ?? ""),
            "title" => $title,
            "meta" => $r["created_at"] ?? null,
            "created_at" => $r["created_at"] ?? null,
            "_ts" => $createdTs,
        ];
    }

    // Merge by created_at desc and trim.
    usort($out, function ($a, $b) {
        return ((int) ($b["_ts"] ?? 0)) <=> ((int) ($a["_ts"] ?? 0));
    });
    $out = array_slice($out, 0, $limit);
    foreach ($out as &$row) {
        unset($row["_ts"]);
    }
    unset($row);

    return $out;
}

// ================= ANALYTICS (admin) =================

function getAnalytics()
{
    $cattle = viewCattle(0);
    $total = count($cattle);
    $activeRow = runSelect("SELECT COUNT(*) AS t FROM alerts WHERE status = 'sent'", "", []);
    $activeAlerts = (int) ($activeRow[0]["t"] ?? 0);
    $safe = 0;
    $stray = 0;
    $warning = 0;
    $moving = 0;
    $critical = 0;
    $speedSum = 0.0;
    $nSpeed = 0;
    foreach ($cattle as $c) {
        $ui = $c["computed_status"] ?? null;
        $st = $c["status"] ?? "safe";

        if ($ui === "critical") {
            $critical++;
        } elseif ($ui === "stray" || $st === "stray") {
            $stray++;
        } elseif ($ui === "warning" || $st === "warning") {
            $warning++;
        } elseif ($st === "moving") {
            $moving++;
        } else {
            $safe++;
        }
        if (isset($c["speed_mps"]) && (float) $c["speed_mps"] > 0) {
            $speedSum += (float) $c["speed_mps"];
            $nSpeed++;
        }
    }
    $avgMps = $nSpeed > 0 ? round($speedSum / $nSpeed, 3) : 0.0;
    $timePct = computeTimeInsideGeofencePercent();

    return [
        "total_cattle" => $total,
        "active_alerts" => $activeAlerts,
        "safe_count" => $safe,
        "stray_count" => $stray,
        "warning_count" => $warning,
        "critical_count" => $critical,
        "moving_count" => $moving,
        "avg_movement_mps" => $avgMps,
        "time_inside_geofence_pct" => $timePct,
    ];
}

/**
 * Share of recent location samples (up to 50 per cattle) that fall inside the active geofence, if any.
 */
function computeTimeInsideGeofencePercent()
{
    $ids = runSelect("SELECT DISTINCT cattle_id FROM locations", "", []);
    if (empty($ids)) {
        return null;
    }
    $tot = 0;
    $inside = 0;
    foreach ($ids as $idRow) {
        $cid = (int) $idRow["cattle_id"];
        $geoRows = runSelect(
            "SELECT * FROM geofences WHERE cattle_id = ? ORDER BY geofence_id DESC LIMIT 1",
            "i",
            [$cid]
        );
        if (empty($geoRows)) {
            continue;
        }
        $geo = $geoRows[0];
        $locs = runSelect(
            "SELECT latitude, longitude FROM locations WHERE cattle_id = ? ORDER BY recorded_at DESC LIMIT 50",
            "i",
            [$cid]
        );
        foreach ($locs as $loc) {
            $tot++;
            if (!isOutsideGeofenceRow((float) $loc["latitude"], (float) $loc["longitude"], $geo)) {
                $inside++;
            }
        }
    }
    if ($tot === 0) {
        return null;
    }
    return round(100.0 * $inside / $tot, 1);
}

function getUserProfile($userId, $actorId)
{
    if ((int) $userId <= 0) {
        throw new Exception("user_id is required.");
    }
    if ((int) $userId !== (int) $actorId && !isAdminUser((int) $actorId)) {
        throw new Exception("Access denied.");
    }
    $u = getUserById((int) $userId);
    if (empty($u)) {
        throw new Exception("User not found.");
    }
    return $u;
}

// Simulation endpoints — only run when tracking_mode is 'simulation'.
function simulateCattleMovement() {
    // Check tracking mode — skip simulation when in 'real' GPS mode
    if (getTrackingMode() !== 'simulation') {
        return;
    }
    $cattle = runSelect("SELECT cattle_id, device_id FROM cattle WHERE device_id IS NOT NULL");
    foreach ($cattle as $c) {
        $cid = (int)$c['cattle_id'];
        $did = (int)$c['device_id'];
        
        $locs = runSelect("SELECT latitude, longitude, recorded_at 
                           FROM locations 
                           WHERE cattle_id = ? 
                           ORDER BY recorded_at DESC LIMIT 1", "i", [$cid]);
                           
        $lat = 2.7758; // Fallback ranch center
        $lng = 32.2965;
        if (!empty($locs)) {
            $lastTime = strtotime($locs[0]['recorded_at']);
            // Rate limit to once every 4 seconds to prevent runaway movement from frequent polling
            if (time() - $lastTime < 4) continue;
            $lat = (float)$locs[0]['latitude'];
            $lng = (float)$locs[0]['longitude'];
        }

        $dist = mt_rand(5, 25) / 10.0; // random jump 0.5 to 2.5 meters
        $bearing = mt_rand(0, 360);
        
        $newLoc = moveByMeters($lat, $lng, $dist, $bearing);
        
        try {
            saveLocation($did, $cid, $newLoc[0], $newLoc[1]);
        } catch (Exception $e) { }
    }
}

function moveByMeters($lat, $lng, $distanceMeters, $bearingDegrees)
{
    $earthRadius = 6378137;
    $distanceRadians = $distanceMeters / $earthRadius;
    $bearing = deg2rad($bearingDegrees);
    $lat1 = deg2rad($lat);
    $lng1 = deg2rad($lng);

    $lat2 = asin(
        sin($lat1) * cos($distanceRadians) +
            cos($lat1) * sin($distanceRadians) * cos($bearing)
    );
    $lng2 = $lng1 + atan2(
        sin($bearing) * sin($distanceRadians) * cos($lat1),
        cos($distanceRadians) - sin($lat1) * sin($lat2)
    );

    return [rad2deg($lat2), rad2deg($lng2)];
}

// ================= REAL GPS INTEGRATION =================
// Added for ESP32 tracker integration. These functions handle:
// - Device authentication (device_keys table)
// - IoT location processing pipeline
// - Device health monitoring (battery, connectivity)
// - System settings (tracking mode, update interval)
// - Admin device key management

/**
 * Ensure the device_keys table exists (idempotent).
 */
function ensureDeviceKeysTable()
{
    static $done = false;
    if ($done) return;
    $done = true;
    runExec(
        "CREATE TABLE IF NOT EXISTS device_keys (
            id INT AUTO_INCREMENT PRIMARY KEY,
            device_id VARCHAR(50) NOT NULL,
            api_key VARCHAR(255) NOT NULL,
            is_active TINYINT(1) NOT NULL DEFAULT 1,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY ux_device_id (device_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
        "",
        []
    );
}

/**
 * Ensure the system_settings table exists (idempotent).
 */
function ensureSystemSettingsTable()
{
    static $done = false;
    if ($done) return;
    $done = true;
    runExec(
        "CREATE TABLE IF NOT EXISTS system_settings (
            setting_key VARCHAR(80) NOT NULL PRIMARY KEY,
            setting_value TEXT NOT NULL,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
        "",
        []
    );
    // Seed defaults
    try {
        runExec(
            "INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES ('tracking_mode', 'real')",
            "",
            []
        );
        runExec(
            "INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES ('update_interval_sec', '10')",
            "",
            []
        );
        runExec(
            "INSERT IGNORE INTO system_settings (setting_key, setting_value) VALUES ('warning_buffer_m', '25')",
            "",
            []
        );
    } catch (Throwable $e) {
        // ignore — already seeded
    }
}

/**
 * Ensure devices table has the health-monitoring columns.
 */
function ensureDeviceHealthColumns()
{
    static $done = false;
    if ($done) return;
    $done = true;
    foreach ([
        "ALTER TABLE devices ADD COLUMN last_battery_level INT DEFAULT NULL AFTER last_seen",
        "ALTER TABLE devices ADD COLUMN connection_status ENUM('ONLINE','OFFLINE','LOW_BATTERY') NOT NULL DEFAULT 'OFFLINE' AFTER last_battery_level",
    ] as $sql) {
        try {
            runExec($sql, "", []);
        } catch (Throwable $e) {
            // Column already exists; ignore.
        }
    }
}

// ================= TRACKING MODE =================

function getTrackingMode()
{
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }
    try {
        ensureSystemSettingsTable();
        $rows = runSelect(
            "SELECT setting_value FROM system_settings WHERE setting_key = 'tracking_mode' LIMIT 1"
        );
        $val = !empty($rows) ? strtolower(trim($rows[0]["setting_value"])) : "real";
        $cached = ($val === "simulation") ? "simulation" : "real";
    } catch (Throwable $e) {
        $cached = "simulation";
    }
    return $cached;
}

function setTrackingMode($mode)
{
    ensureSystemSettingsTable();
    $mode = strtolower(trim((string) $mode));
    if ($mode !== "real" && $mode !== "simulation") {
        throw new Exception("tracking_mode must be 'real' or 'simulation'.");
    }
    // Try UPDATE first, then INSERT if no row exists
    $res = runExec(
        "UPDATE system_settings SET setting_value = ? WHERE setting_key = 'tracking_mode'",
        "s",
        [$mode]
    );
    if ((int) ($res["affected_rows"] ?? 0) === 0) {
        runExec(
            "INSERT INTO system_settings (setting_key, setting_value) VALUES ('tracking_mode', ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
            "s",
            [$mode]
        );
    }
    // Clear static cache
    // (PHP per-request static; will be fresh on next request)
    return ["tracking_mode" => $mode];
}

function getUpdateInterval()
{
    ensureSystemSettingsTable();
    $rows = runSelect(
        "SELECT setting_value FROM system_settings WHERE setting_key = 'update_interval_sec' LIMIT 1"
    );
    return !empty($rows) ? max(10, (int) $rows[0]["setting_value"]) : 60;
}

function setUpdateInterval($seconds)
{
    ensureSystemSettingsTable();
    $seconds = max(10, min(3600, (int) $seconds));
    $res = runExec(
        "UPDATE system_settings SET setting_value = ? WHERE setting_key = 'update_interval_sec'",
        "s",
        [(string) $seconds]
    );
    if ((int) ($res["affected_rows"] ?? 0) === 0) {
        runExec(
            "INSERT INTO system_settings (setting_key, setting_value) VALUES ('update_interval_sec', ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
            "s",
            [(string) $seconds]
        );
    }
    return ["update_interval_sec" => $seconds];
}

function getWarningBufferMeters()
{
    ensureSystemSettingsTable();
    $rows = runSelect(
        "SELECT setting_value FROM system_settings WHERE setting_key = 'warning_buffer_m' LIMIT 1"
    );
    return !empty($rows) ? max(5, (int) $rows[0]["setting_value"]) : 25;
}

function setWarningBuffer($meters)
{
    ensureSystemSettingsTable();
    $meters = max(5, min(500, (int) $meters));
    $res = runExec(
        "UPDATE system_settings SET setting_value = ? WHERE setting_key = 'warning_buffer_m'",
        "s",
        [(string) $meters]
    );
    if ((int) ($res["affected_rows"] ?? 0) === 0) {
        runExec(
            "INSERT INTO system_settings (setting_key, setting_value) VALUES ('warning_buffer_m', ?)
             ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)",
            "s",
            [(string) $meters]
        );
    }
    return ["warning_buffer_m" => $meters];
}

// ================= DEVICE AUTHENTICATION =================

/**
 * Validate ESP32 tracker credentials.
 * @return array The device_keys row.
 * @throws Exception on invalid credentials.
 */
function validateDeviceAuth($deviceId, $apiKey)
{
    ensureDeviceKeysTable();
    $deviceId = trim((string) $deviceId);
    $apiKey = trim((string) $apiKey);
    if ($deviceId === "" || $apiKey === "") {
        throw new Exception("device_id and api_key are required.");
    }
    $rows = runSelect(
        "SELECT * FROM device_keys WHERE device_id = ? LIMIT 1",
        "s",
        [$deviceId]
    );
    if (empty($rows)) {
        throw new Exception("Device '$deviceId' is not registered.");
    }
    $row = $rows[0];
    if (!(int) ($row["is_active"] ?? 1)) {
        throw new Exception("Device '$deviceId' has been deactivated.");
    }
    // Compare API key — support both plain text and hashed
    $storedKey = (string) ($row["api_key"] ?? "");
    $ok = ($storedKey === $apiKey) || password_verify($apiKey, $storedKey);
    if (!$ok) {
        throw new Exception("Invalid API key for device '$deviceId'.");
    }
    return $row;
}

// ================= IoT LOCATION PROCESSING =================

/**
 * Full pipeline for an incoming IoT GPS report.
 * Auth → find cattle → save location → update health → geofence → alerts.
 *
 * @return array Summary of what happened.
 */
function processIoTLocation($deviceId, $apiKey, $lat, $lng, $battery, $timestamp)
{
    // Step 1: Authenticate device
    $authRow = validateDeviceAuth($deviceId, $apiKey);

    // Step 2: Find the devices table row by device_unique_id
    $devRows = runSelect(
        "SELECT device_id FROM devices WHERE device_unique_id = ? LIMIT 1",
        "s",
        [trim($deviceId)]
    );

    $dbDeviceId = null;
    if (!empty($devRows)) {
        $dbDeviceId = (int) $devRows[0]["device_id"];
    } else {
        // Auto-register the device in the devices table
        $newDev = addDevice($deviceId);
        $dbDeviceId = (int) ($newDev["device_id"] ?? 0);
    }

    if ($dbDeviceId <= 0) {
        throw new Exception("Could not resolve device in database.");
    }

    // Step 3: Find cattle linked to this device
    $cattleRows = runSelect(
        "SELECT cattle_id, name, owner_id FROM cattle WHERE device_id = ? LIMIT 1",
        "i",
        [$dbDeviceId]
    );

    $cattleId = null;
    $ownerPhone = null;
    $herdsmanPhone = null;
    $alertStatus = null;
    if (!empty($cattleRows)) {
        $cattleId = (int) $cattleRows[0]["cattle_id"];
        $ownerId = (int) $cattleRows[0]["owner_id"];
        
        $owner = getUserById($ownerId);
        if ($owner) {
            $ownerPhone = $owner['phone_number'] ?? null;
            $herdsmanPhone = $owner['herdsman_phone_number'] ?? null;
        }
        
        // Resolve the active geofence for this cattle (cattle-specific or farm fallback)
        $geoRows = runSelect("SELECT * FROM geofences WHERE cattle_id = ? ORDER BY geofence_id DESC LIMIT 1", "i", [(int) $cattleId]);
        $geo = $geoRows[0] ?? null;
        if (empty($geo)) {
            $geo = getFarmGeofenceForOwner($ownerId); // Note: this already adds warning boundary internally
        } else {
            $buffer = getWarningBufferMeters();
            $geo = generateWarningBoundary($geo, $buffer);
        }
        
        if (!empty($geo)) {
            if (isOutsideGeofenceRow($lat, $lng, $geo)) {
                $alertStatus = "outside_geofence";
            } elseif (isOutsideWarningGeofenceRow($lat, $lng, $geo)) {
                $alertStatus = "approaching_boundary";
            }
        }
    }

    // Step 4: Save location (if cattle is linked)
    $locationSaved = false;
    if ($cattleId > 0) {
        saveLocation($dbDeviceId, $cattleId, $lat, $lng);
        $locationSaved = true;
    } else {
        // No cattle assigned — still update device health but don't save location
        // Update last_seen on the device
        try {
            runExec("UPDATE devices SET last_seen = NOW() WHERE device_id = ?", "i", [$dbDeviceId]);
        } catch (Throwable $e) {
            // ignore
        }
    }

    // Step 5: Update device health
    updateDeviceHealth($dbDeviceId, $battery);

    // Step 6: Log audit
    try {
        logAudit(null, "iot_location", "device", (string) $deviceId, [
            "lat" => $lat,
            "lng" => $lng,
            "battery" => $battery,
            "cattle_id" => $cattleId,
        ]);
    } catch (Throwable $e) {
        // ignore
    }

    return [
        "device_id" => $deviceId,
        "db_device_id" => $dbDeviceId,
        "cattle_id" => $cattleId,
        "location_saved" => $locationSaved,
        "battery" => $battery,
        "farmer_phone" => $ownerPhone,
        "herdsman_phone" => $herdsmanPhone,
        "alert" => $alertStatus
    ];
}

// ================= DEVICE HEALTH =================

/**
 * Update device health: last_seen, battery, connection status.
 */
function updateDeviceHealth($dbDeviceId, $battery)
{
    ensureDeviceHealthColumns();
    $dbDeviceId = (int) $dbDeviceId;
    if ($dbDeviceId <= 0) return;

    $status = "ONLINE";
    if ($battery !== null && $battery < 20) {
        $status = "LOW_BATTERY";
    }

    try {
        if ($battery !== null) {
            runExec(
                "UPDATE devices SET last_seen = NOW(), last_battery_level = ?, connection_status = ? WHERE device_id = ?",
                "isi",
                [(int) $battery, $status, $dbDeviceId]
            );
        } else {
            runExec(
                "UPDATE devices SET last_seen = NOW(), connection_status = ? WHERE device_id = ?",
                "si",
                [$status, $dbDeviceId]
            );
        }
    } catch (Throwable $e) {
        // Fallback: update without new columns
        try {
            runExec("UPDATE devices SET last_seen = NOW() WHERE device_id = ?", "i", [$dbDeviceId]);
        } catch (Throwable $e2) {
            // ignore
        }
    }

    // Generate low battery alert if needed
    if ($battery !== null && $battery < 20) {
        runLowBatteryAlertForDevice($dbDeviceId, $battery);
    }

    // Daily battery push notification
    if ($battery !== null && shouldFireWellness($dbDeviceId, "daily_battery", 86400)) {
        $cRows = runSelect("SELECT c.cattle_id, c.name as cattle_name, c.owner_id FROM cattle c WHERE c.device_id = ?", "i", [$dbDeviceId]);
        if (!empty($cRows)) {
            $owner = (int) $cRows[0]["owner_id"];
            $cid = (int) $cRows[0]["cattle_id"];
            $cName = $cRows[0]["cattle_name"] ?? "Unknown";
            sendExpoPushToUserId(
                $owner,
                "Daily Battery Report",
                "Tracker battery for cattle {$cName} (#{$cid}) is at {$battery}%.",
                ["cattleId" => $cid, "screen" => "Map"]
            );
        }
    }
}

/**
 * Get device health status.
 */
function getDeviceStatusInfo($deviceDbId)
{
    ensureDeviceHealthColumns();
    $rows = runSelect(
        "SELECT d.device_id, d.device_unique_id, d.status, d.last_seen,
                d.last_battery_level, d.connection_status, d.created_at,
                c.cattle_id, c.name AS cattle_name, c.owner_id,
                u.name AS owner_name, u.farm_name
         FROM devices d
         LEFT JOIN cattle c ON c.device_id = d.device_id
         LEFT JOIN users u ON u.user_id = c.owner_id
         WHERE d.device_id = ?
         LIMIT 1",
        "i",
        [(int) $deviceDbId]
    );
    return $rows[0] ?? null;
}

/**
 * Get all devices with health information (admin).
 */
function getDeviceHealth()
{
    ensureDeviceHealthColumns();
    return runSelect(
        "SELECT d.device_id, d.device_unique_id, d.status, d.last_seen,
                d.last_battery_level, d.connection_status, d.created_at,
                c.cattle_id, c.name AS cattle_name, c.owner_id,
                u.name AS owner_name, u.farm_name
         FROM devices d
         LEFT JOIN cattle c ON c.device_id = d.device_id
         LEFT JOIN users u ON u.user_id = c.owner_id
         ORDER BY d.device_id DESC"
    );
}

/**
 * Check all devices for offline status (no update in 10 minutes).
 * Generates 'Tracker Offline' alert for the linked cattle's owner.
 */
function runDeviceOfflineCheck()
{
    ensureDeviceHealthColumns();
    $threshold = 600; // 10 minutes in seconds

    $devices = runSelect(
        "SELECT d.device_id, d.device_unique_id, d.last_seen, d.connection_status,
                TIMESTAMPDIFF(SECOND, d.last_seen, NOW()) AS elapsed_seconds,
                c.cattle_id, c.name AS cattle_name, c.owner_id,
                u.name AS owner_name, u.farm_name, u.phone_number
         FROM devices d
         LEFT JOIN cattle c ON c.device_id = d.device_id
         LEFT JOIN users u ON u.user_id = c.owner_id
         WHERE d.status = 'active'
           AND d.last_seen IS NOT NULL
           AND d.connection_status != 'OFFLINE'"
    );

    $offlined = 0;
    foreach ($devices as $dev) {
        $elapsed = (int) ($dev["elapsed_seconds"] ?? 0);

        if ($elapsed > $threshold) {
            // Mark offline
            try {
                runExec(
                    "UPDATE devices SET connection_status = 'OFFLINE' WHERE device_id = ?",
                    "i",
                    [(int) $dev["device_id"]]
                );
            } catch (Throwable $e) {
                continue;
            }

            // Generate alert if cattle is linked
            $cid = (int) ($dev["cattle_id"] ?? 0);
            if ($cid > 0) {
                $cattleName = $dev["cattle_name"] ?? "Unknown";
                $ownerName = $dev["owner_name"] ?? "Unknown";
                $farmName = $dev["farm_name"] ?? "Unknown";
                $ownerPhone = $dev["phone_number"] ?? null;
                $deviceLabel = $dev["device_unique_id"] ?? $dev["device_id"];
                $ts = date("Y-m-d H:i:s");

                $msg = "Tracker Offline — Device {$deviceLabel} for cattle {$cattleName} "
                    . "(Farm: {$farmName}, Farmer: {$ownerName}) has not reported "
                    . "for over 10 minutes. Last seen: " . ($dev["last_seen"] ?? "unknown")
                    . ". Time: {$ts}";

                // De-duplicate: only if no recent offline alert
                $existing = runSelect(
                    "SELECT alert_id FROM alerts
                     WHERE cattle_id = ?
                       AND status = 'sent'
                       AND message LIKE '%Tracker Offline%'
                       AND created_at >= DATE_SUB(NOW(), INTERVAL 15 MINUTE)
                     LIMIT 1",
                    "i",
                    [$cid]
                );
                if (empty($existing)) {
                    createAlert($cid, $msg);
                }
            }
            $offlined++;
        }
    }

    return ["devices_offlined" => $offlined];
}

/**
 * Generate low-battery alert for a specific device (throttled).
 */
function runLowBatteryAlertForDevice($dbDeviceId, $battery)
{
    $dbDeviceId = (int) $dbDeviceId;
    $battery = (int) $battery;

    // Find linked cattle
    $cattleRows = runSelect(
        "SELECT c.cattle_id, c.name AS cattle_name, c.owner_id,
                u.name AS owner_name, u.farm_name, u.phone_number,
                d.device_unique_id
         FROM cattle c
         LEFT JOIN users u ON u.user_id = c.owner_id
         LEFT JOIN devices d ON d.device_id = c.device_id
         WHERE c.device_id = ? LIMIT 1",
        "i",
        [$dbDeviceId]
    );
    if (empty($cattleRows)) return;

    $row = $cattleRows[0];
    $cid = (int) $row["cattle_id"];
    $cattleName = $row["cattle_name"] ?? "Unknown";
    $ownerName = $row["owner_name"] ?? "Unknown";
    $farmName = $row["farm_name"] ?? "Unknown";
    $ownerPhone = $row["phone_number"] ?? null;
    $deviceLabel = $row["device_unique_id"] ?? $dbDeviceId;
    $ts = date("Y-m-d H:i:s");

    // De-duplicate: only if no recent low battery alert
    $existing = runSelect(
        "SELECT alert_id FROM alerts
         WHERE cattle_id = ?
           AND status = 'sent'
           AND message LIKE '%Low Battery%'
           AND created_at >= DATE_SUB(NOW(), INTERVAL 30 MINUTE)
         LIMIT 1",
        "i",
        [$cid]
    );
    if (!empty($existing)) return;

    $msg = "Low Battery — Device {$deviceLabel} for cattle {$cattleName} "
        . "(Farm: {$farmName}, Farmer: {$ownerName}) battery is at {$battery}%. "
        . "Please charge or replace the battery. Time: {$ts}";

    createAlert($cid, $msg);
}

// ================= DEVICE KEY MANAGEMENT (Admin) =================

/**
 * Register a new device key pair. Admin only.
 */
function registerDeviceKey($deviceId, $apiKey)
{
    ensureDeviceKeysTable();
    $deviceId = trim((string) $deviceId);
    $apiKey = trim((string) $apiKey);
    if ($deviceId === "") {
        throw new Exception("device_id is required.");
    }
    if ($apiKey === "") {
        throw new Exception("api_key is required.");
    }
    // Check for duplicates
    $existing = runSelect(
        "SELECT id FROM device_keys WHERE device_id = ? LIMIT 1",
        "s",
        [$deviceId]
    );
    if (!empty($existing)) {
        throw new Exception("Device '$deviceId' is already registered.");
    }
    // Store key as plain text (SIM800L sends over HTTP, no benefit to hashing)
    $res = runExec(
        "INSERT INTO device_keys (device_id, api_key, is_active, created_at) VALUES (?, ?, 1, NOW())",
        "ss",
        [$deviceId, $apiKey]
    );

    // Also auto-register in devices table if not present
    $devRows = runSelect(
        "SELECT device_id FROM devices WHERE device_unique_id = ? LIMIT 1",
        "s",
        [$deviceId]
    );
    if (empty($devRows)) {
        try {
            addDevice($deviceId);
        } catch (Throwable $e) {
            // ignore — device already exists
        }
    }

    return [
        "id" => (int) $res["insert_id"],
        "device_id" => $deviceId,
        "registered" => true,
    ];
}

/**
 * Get all device keys. Admin only. Masks the api_key for display.
 */
function getDeviceKeysList()
{
    ensureDeviceKeysTable();
    $rows = runSelect(
        "SELECT dk.id, dk.device_id, dk.api_key, dk.is_active, dk.created_at,
                d.device_id AS db_device_id, d.last_seen, d.last_battery_level, d.connection_status,
                c.cattle_id, c.name AS cattle_name
         FROM device_keys dk
         LEFT JOIN devices d ON d.device_unique_id = dk.device_id
         LEFT JOIN cattle c ON c.device_id = d.device_id
         ORDER BY dk.id DESC"
    );
    // Mask api_key: show first 4 chars + ****
    foreach ($rows as &$r) {
        $key = (string) ($r["api_key"] ?? "");
        $r["api_key_masked"] = strlen($key) > 4
            ? substr($key, 0, 4) . str_repeat("*", min(8, strlen($key) - 4))
            : "****";
        // Don't expose full key in list view
        unset($r["api_key"]);
    }
    unset($r);
    return $rows;
}

/**
 * Delete a device key. Admin only.
 */
function deleteDeviceKey($id)
{
    ensureDeviceKeysTable();
    $id = (int) $id;
    if ($id <= 0) {
        throw new Exception("Invalid device key id.");
    }
    runExec("DELETE FROM device_keys WHERE id = ?", "i", [$id]);
    return ["id" => $id, "deleted" => true];
}

/**
 * Toggle device key active/inactive. Admin only.
 */
function toggleDeviceKey($id, $isActive)
{
    ensureDeviceKeysTable();
    $id = (int) $id;
    $isActive = $isActive ? 1 : 0;
    runExec("UPDATE device_keys SET is_active = ? WHERE id = ?", "ii", [$isActive, $id]);
    $rows = runSelect("SELECT * FROM device_keys WHERE id = ? LIMIT 1", "i", [$id]);
    return $rows[0] ?? null;
}
