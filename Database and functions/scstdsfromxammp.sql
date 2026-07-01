-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Jun 14, 2026 at 02:14 PM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+03:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `scstds`
--

-- --------------------------------------------------------

--
-- Table structure for table `alerts`
--

CREATE TABLE `alerts` (
  `alert_id` int(11) NOT NULL,
  `cattle_id` int(11) NOT NULL,
  `alert_type` varchar(30) NOT NULL DEFAULT 'info',
  `message` text NOT NULL,
  `status` enum('sent','read') DEFAULT 'sent',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `alerts`
--

INSERT INTO `alerts` (`alert_id`, `cattle_id`, `alert_type`, `message`, `status`, `created_at`) VALUES
(12, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1136m, Farmer: Farmer John, Time: 2026-06-13 13:01:04)', 'sent', '2026-06-13 11:01:04'),
(13, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1137m, Farmer: Farmer John, Time: 2026-06-13 13:03:09)', 'sent', '2026-06-13 11:03:09'),
(14, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1138m, Farmer: Farmer John, Time: 2026-06-13 13:05:11)', 'sent', '2026-06-13 11:05:11'),
(15, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1133m, Farmer: Farmer John, Time: 2026-06-13 13:07:16)', 'sent', '2026-06-13 11:07:16'),
(16, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1139m, Farmer: Farmer John, Time: 2026-06-13 13:09:20)', 'sent', '2026-06-13 11:09:20'),
(17, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1130m, Farmer: Farmer John, Time: 2026-06-13 13:17:36)', 'sent', '2026-06-13 11:17:36'),
(18, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1125m, Farmer: Farmer John, Time: 2026-06-13 13:19:37)', 'sent', '2026-06-13 11:19:37'),
(19, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1127m, Farmer: Farmer John, Time: 2026-06-13 13:21:44)', 'sent', '2026-06-13 11:21:44'),
(20, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1132m, Farmer: Farmer John, Time: 2026-06-13 13:24:36)', 'sent', '2026-06-13 11:24:36'),
(21, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1133m, Farmer: Farmer John, Time: 2026-06-13 13:26:45)', 'sent', '2026-06-13 11:26:45'),
(22, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1132m, Farmer: Farmer John, Time: 2026-06-13 13:28:46)', 'sent', '2026-06-13 11:28:46'),
(23, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1133m, Farmer: Farmer John, Time: 2026-06-13 13:30:48)', 'sent', '2026-06-13 11:30:48'),
(24, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1131m, Farmer: Farmer John, Time: 2026-06-13 13:42:20)', 'sent', '2026-06-13 11:42:20'),
(25, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1129m, Farmer: Farmer John, Time: 2026-06-13 13:47:19)', 'sent', '2026-06-13 11:47:19'),
(26, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1129m, Farmer: Farmer John, Time: 2026-06-13 13:50:44)', 'sent', '2026-06-13 11:50:44'),
(27, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1129m, Farmer: Farmer John, Time: 2026-06-13 13:59:18)', 'sent', '2026-06-13 11:59:18'),
(28, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1151m, Farmer: Farmer John, Time: 2026-06-13 14:01:29)', 'sent', '2026-06-13 12:01:29'),
(29, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1130m, Farmer: Farmer John, Time: 2026-06-13 14:32:02)', 'sent', '2026-06-13 12:32:02'),
(30, 1, 'stray', 'Cattle Cattle 1 has moved outside the boundary! (Distance: 1129m, Farmer: Farmer John, Time: 2026-06-13 14:34:05)', 'sent', '2026-06-13 12:34:05'),
(31, 1, 'device_offline', 'Tracker Offline — Device GG002 for cattle Cattle 1 (Farm: John Dairy Farm, Farmer: Farmer John) has not reported for over 10 minutes. Last seen: 2026-06-13 15:35:40. Time: 2026-06-14 09:40:12', 'sent', '2026-06-14 07:40:12');

-- --------------------------------------------------------

--
-- Table structure for table `audit_logs`
--

CREATE TABLE `audit_logs` (
  `id` bigint(20) NOT NULL,
  `user_id` int(11) DEFAULT NULL,
  `action` varchar(80) NOT NULL,
  `entity_type` varchar(50) DEFAULT NULL,
  `entity_id` varchar(32) DEFAULT NULL,
  `metadata` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`metadata`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `audit_logs`
--

INSERT INTO `audit_logs` (`id`, `user_id`, `action`, `entity_type`, `entity_id`, `metadata`, `created_at`) VALUES
(1, 1, 'createCattle', 'cattle', '5', NULL, '2026-05-08 06:34:05'),
(2, 1, 'uploadAvatar', 'user', '1', NULL, '2026-06-09 16:34:06'),
(3, 1, 'updateUser', 'user', '4', '{\"target\":4}', '2026-06-11 16:44:39'),
(4, 1, 'setFarmGeofencePolygon', 'farm_geofence', '4', '{\"shape_type\":\"circle\"}', '2026-06-11 16:44:39'),
(5, 1, 'updateUser', 'user', '1', NULL, '2026-06-11 16:45:15'),
(6, 2, 'updateUser', 'user', '6', '{\"target\":6}', '2026-06-13 10:52:49'),
(7, 2, 'setFarmGeofencePolygon', 'farm_geofence', '6', '{\"shape_type\":\"circle\"}', '2026-06-13 10:52:50'),
(8, 2, 'updateCattle', 'cattle', '1', NULL, '2026-06-13 10:53:07'),
(9, 2, 'clearAlerts', 'alert', NULL, '{\"cleared\":true,\"deleted\":11}', '2026-06-13 11:00:58'),
(10, 2, 'clearAlerts', 'alert', NULL, '{\"cleared\":true,\"deleted\":0}', '2026-06-13 11:01:00'),
(11, 2, 'registerDeviceKey', 'device_key', '1', NULL, '2026-06-13 11:03:12'),
(12, 2, 'registerDeviceKey', 'device_key', '2', NULL, '2026-06-13 12:04:55'),
(13, 2, 'deleteDeviceKey', 'device_key', '2', NULL, '2026-06-13 12:06:25'),
(14, 2, 'registerDeviceKey', 'device_key', '3', NULL, '2026-06-13 12:07:23'),
(15, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784604,\"lng\":32.29986,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:21:04'),
(16, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784604,\"lng\":32.29986,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:21:19'),
(17, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784604,\"lng\":32.29986,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:21:34'),
(18, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784604,\"lng\":32.29986,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:21:49'),
(19, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784604,\"lng\":32.29986,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:22:04'),
(20, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784604,\"lng\":32.29986,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:22:19'),
(21, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784604,\"lng\":32.29986,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:22:35'),
(22, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784607,\"lng\":32.299887,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:22:50'),
(23, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784607,\"lng\":32.299887,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:23:05'),
(24, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784607,\"lng\":32.299887,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:23:20'),
(25, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784607,\"lng\":32.299887,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:23:35'),
(26, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784607,\"lng\":32.299887,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:23:51'),
(27, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784602,\"lng\":32.299876,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:24:06'),
(28, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784602,\"lng\":32.299876,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:24:21'),
(29, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784602,\"lng\":32.299876,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:24:36'),
(30, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784602,\"lng\":32.299876,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:24:51'),
(31, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784602,\"lng\":32.299876,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:25:07'),
(32, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784602,\"lng\":32.299876,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:25:22'),
(33, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784602,\"lng\":32.299876,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:25:37'),
(34, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784602,\"lng\":32.299876,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:25:52'),
(35, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784602,\"lng\":32.299876,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:26:08'),
(36, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784602,\"lng\":32.299876,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:26:23'),
(37, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784602,\"lng\":32.299876,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:26:38'),
(38, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784602,\"lng\":32.299876,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:26:53'),
(39, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784602,\"lng\":32.299876,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:27:08'),
(40, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.7846,\"lng\":32.299858,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:27:23'),
(41, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.7846,\"lng\":32.299858,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:27:38'),
(42, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.7846,\"lng\":32.299858,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:27:54'),
(43, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.7846,\"lng\":32.299858,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:28:09'),
(44, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.7846,\"lng\":32.299858,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:28:24'),
(45, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784632,\"lng\":32.299837,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:28:39'),
(46, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784632,\"lng\":32.299837,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:28:55'),
(47, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784632,\"lng\":32.299837,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:29:10'),
(48, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784632,\"lng\":32.299837,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:29:28'),
(49, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784632,\"lng\":32.299837,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:29:43'),
(50, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784632,\"lng\":32.299837,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:29:58'),
(51, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784632,\"lng\":32.299837,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:30:14'),
(52, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784632,\"lng\":32.299837,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:30:29'),
(53, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784632,\"lng\":32.299837,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:30:44'),
(54, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784632,\"lng\":32.299837,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:31:02'),
(55, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784632,\"lng\":32.299837,\"battery\":null,\"cattle_id\":null}', '2026-06-13 12:31:17'),
(56, 2, 'updateCattle', 'cattle', '1', NULL, '2026-06-13 12:31:44'),
(57, 2, 'updateCattle', 'cattle', '1', NULL, '2026-06-13 12:32:01'),
(58, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784614,\"lng\":32.299873,\"battery\":null,\"cattle_id\":1}', '2026-06-13 12:32:03'),
(59, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784618,\"lng\":32.299865,\"battery\":null,\"cattle_id\":1}', '2026-06-13 12:32:19'),
(60, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784618,\"lng\":32.299865,\"battery\":null,\"cattle_id\":1}', '2026-06-13 12:32:34'),
(61, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784618,\"lng\":32.299865,\"battery\":null,\"cattle_id\":1}', '2026-06-13 12:32:49'),
(62, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784618,\"lng\":32.299865,\"battery\":null,\"cattle_id\":1}', '2026-06-13 12:33:04'),
(63, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784586,\"lng\":32.299886,\"battery\":null,\"cattle_id\":1}', '2026-06-13 12:33:20'),
(64, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784586,\"lng\":32.299886,\"battery\":null,\"cattle_id\":1}', '2026-06-13 12:33:35'),
(65, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784586,\"lng\":32.299886,\"battery\":null,\"cattle_id\":1}', '2026-06-13 12:33:50'),
(66, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784586,\"lng\":32.299886,\"battery\":null,\"cattle_id\":1}', '2026-06-13 12:34:06'),
(67, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784616,\"lng\":32.29987,\"battery\":null,\"cattle_id\":1}', '2026-06-13 12:35:25'),
(68, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784616,\"lng\":32.29987,\"battery\":null,\"cattle_id\":1}', '2026-06-13 12:35:39'),
(69, NULL, 'iot_location', 'device', 'GG002', '{\"lat\":2.784616,\"lng\":32.299853,\"battery\":null,\"cattle_id\":1}', '2026-06-13 12:35:40'),
(70, 2, 'deleteDeviceKey', 'device_key', '1', NULL, '2026-06-13 12:58:51'),
(71, 2, 'setTrackingMode', 'system', NULL, '{\"tracking_mode\":\"real\"}', '2026-06-13 13:02:32');

-- --------------------------------------------------------

--
-- Table structure for table `cattle`
--

CREATE TABLE `cattle` (
  `cattle_id` int(11) NOT NULL,
  `name` varchar(100) NOT NULL,
  `breed` varchar(80) DEFAULT NULL,
  `date_of_birth` date DEFAULT NULL,
  `weight_kg` decimal(6,2) DEFAULT NULL,
  `gender` enum('male','female','unknown') DEFAULT 'unknown',
  `notes` text DEFAULT NULL,
  `device_id` int(11) DEFAULT NULL,
  `owner_id` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `cattle`
--

INSERT INTO `cattle` (`cattle_id`, `name`, `breed`, `date_of_birth`, `weight_kg`, `gender`, `notes`, `device_id`, `owner_id`, `created_at`) VALUES
(1, 'Cattle 1', 'Ankoel', '2026-05-17', 200.00, 'male', 'White', 3, 3, '2026-05-07 21:53:57'),
(2, 'Cattle 2', 'Ankole', '2026-05-03', 200.00, 'male', 'Black', NULL, 3, '2026-05-08 05:20:57'),
(3, 'Cattle 3', 'Ankole', '2026-04-05', 400.00, 'female', 'Brown', NULL, 3, '2026-05-08 05:31:55'),
(4, 'Cattle 5', 'H', '2026-05-13', 330.00, 'female', NULL, NULL, 3, '2026-05-08 05:42:58'),
(5, 'Bessie', NULL, NULL, NULL, 'unknown', NULL, 1, 1, '2026-05-08 06:34:05');

-- --------------------------------------------------------

--
-- Table structure for table `devices`
--

CREATE TABLE `devices` (
  `device_id` int(11) NOT NULL,
  `device_unique_id` varchar(100) NOT NULL,
  `status` enum('active','inactive') DEFAULT 'active',
  `last_seen` timestamp NULL DEFAULT NULL,
  `last_battery_level` int(11) DEFAULT NULL,
  `connection_status` enum('ONLINE','OFFLINE','LOW_BATTERY') NOT NULL DEFAULT 'OFFLINE',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `devices`
--

INSERT INTO `devices` (`device_id`, `device_unique_id`, `status`, `last_seen`, `last_battery_level`, `connection_status`, `created_at`) VALUES
(1, 'TRACKER-99', 'active', '2026-06-13 12:55:58', NULL, 'OFFLINE', '2026-05-08 06:34:05'),
(2, 'GG001', 'active', NULL, NULL, 'OFFLINE', '2026-06-13 11:03:12'),
(3, 'GG002', 'active', '2026-06-13 12:35:40', NULL, 'OFFLINE', '2026-06-13 12:04:55');

-- --------------------------------------------------------

--
-- Table structure for table `device_keys`
--

CREATE TABLE `device_keys` (
  `id` int(11) NOT NULL,
  `device_id` varchar(50) NOT NULL,
  `api_key` varchar(255) NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `device_keys`
--

INSERT INTO `device_keys` (`id`, `device_id`, `api_key`, `is_active`, `created_at`) VALUES
(3, 'GG002', 'CATTLE', 1, '2026-06-13 12:07:23');

-- --------------------------------------------------------

--
-- Table structure for table `farm_geofences`
--

CREATE TABLE `farm_geofences` (
  `farm_geofence_id` int(11) NOT NULL,
  `owner_id` int(11) NOT NULL,
  `center_lat` decimal(10,7) NOT NULL,
  `center_lng` decimal(10,7) NOT NULL,
  `radius` double NOT NULL,
  `polygon_json` text DEFAULT NULL,
  `warning_polygon_json` text DEFAULT NULL,
  `shape_type` enum('polygon','circle','rectangle') NOT NULL DEFAULT 'polygon',
  `shape_meta` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `farm_geofences`
--

INSERT INTO `farm_geofences` (`farm_geofence_id`, `owner_id`, `center_lat`, `center_lng`, `radius`, `polygon_json`, `shape_type`, `shape_meta`, `created_at`) VALUES
(1, 3, 2.7840898, 32.3104950, 200, '[{\"latitude\":2.784547950421535,\"longitude\":32.31049496680498},{\"latitude\":2.7845391473712353,\"longitude\":32.31058445129607},{\"latitude\":2.7845130765170065,\"longitude\":32.31067049694447},{\"latitude\":2.7844707397482558,\"longitude\":32.310749797060865},{\"latitude\":2.7844137640449085,\"longitude\":32.31081930418406},{\"latitude\":2.784344338953231,\"longitude\":32.31087634719351},{\"latitude\":2.7842651324425027,\"longitude\":32.31091873395914},{\"latitude\":2.784179188376156,\"longitude\":32.31094483558351},{\"latitude\":2.7840898095375604,\"longitude\":32.31095364899913},{\"latitude\":2.784000430705746,\"longitude\":32.31094483551526},{\"latitude\":2.7839144866587078,\"longitude\":32.31091873383303},{\"latitude\":2.783835280176877,\"longitude\":32.31087634702873},{\"latitude\":2.7837658551192863,\"longitude\":32.3108193040057},{\"latitude\":2.7837088794500255,\"longitude\":32.31074979689608},{\"latitude\":2.7836665427101726,\"longitude\":32.31067049681835},{\"latitude\":2.783640471875253,\"longitude\":32.31058445122782},{\"latitude\":2.7836316688317333,\"longitude\":32.31049496680498},{\"latitude\":2.783640471875253,\"longitude\":32.310405482382144},{\"latitude\":2.7836665427101726,\"longitude\":32.31031943679161},{\"latitude\":2.7837088794500255,\"longitude\":32.31024013671388},{\"latitude\":2.7837658551192863,\"longitude\":32.310170629604265},{\"latitude\":2.783835280176877,\"longitude\":32.310113586581224},{\"latitude\":2.7839144866587078,\"longitude\":32.31007119977694},{\"latitude\":2.784000430705746,\"longitude\":32.310045098094704},{\"latitude\":2.7840898095375604,\"longitude\":32.31003628461083},{\"latitude\":2.784179188376156,\"longitude\":32.31004509802645},{\"latitude\":2.7842651324425027,\"longitude\":32.31007119965082},{\"latitude\":2.784344338953231,\"longitude\":32.31011358641645},{\"latitude\":2.7844137640449085,\"longitude\":32.310170629425905},{\"latitude\":2.7844707397482558,\"longitude\":32.310240136549105},{\"latitude\":2.7845130765170065,\"longitude\":32.310319436665495},{\"latitude\":2.7845391473712353,\"longitude\":32.31040548231389}]', 'circle', '{\"type\":\"circle\",\"center\":{\"latitude\":2.7840898096266344,\"longitude\":32.31049496680498},\"radiusMeters\":51}', '2026-05-07 21:55:16'),
(2, 4, 2.7851685, 32.3051124, 200, '[{\"latitude\":2.785484980673482,\"longitude\":32.305112443864346},{\"latitude\":2.78547889879422,\"longitude\":32.3051738543529},{\"latitude\":2.7854608868797106,\"longitude\":32.30523290486914},{\"latitude\":2.7854316371180112,\"longitude\":32.3052873261333},{\"latitude\":2.78539227356167,\"longitude\":32.305335026765576},{\"latitude\":2.7853443089309935,\"longitude\":32.30537417365694},{\"latitude\":2.7852895864737297,\"longitude\":32.30540326239758},{\"latitude\":2.785230209164851,\"longitude\":32.305421175174104},{\"latitude\":2.7851684588212042,\"longitude\":32.30542722356277},{\"latitude\":2.785106708480708,\"longitude\":32.305421175141944},{\"latitude\":2.7850473311808033,\"longitude\":32.30540326233816},{\"latitude\":2.7849926087369705,\"longitude\":32.30537417357931},{\"latitude\":2.7849446441221355,\"longitude\":32.30533502668154},{\"latitude\":2.7849052805816363,\"longitude\":32.30528732605567},{\"latitude\":2.784876030833366,\"longitude\":32.30523290480973},{\"latitude\":2.784858018927831,\"longitude\":32.30517385432075},{\"latitude\":2.7848519370517204,\"longitude\":32.305112443864346},{\"latitude\":2.784858018927831,\"longitude\":32.30505103340794},{\"latitude\":2.784876030833366,\"longitude\":32.30499198291896},{\"latitude\":2.7849052805816363,\"longitude\":32.30493756167302},{\"latitude\":2.784944644122135,\"longitude\":32.30488986104715},{\"latitude\":2.7849926087369705,\"longitude\":32.30485071414938},{\"latitude\":2.7850473311808033,\"longitude\":32.30482162539053},{\"latitude\":2.785106708480708,\"longitude\":32.30480371258675},{\"latitude\":2.7851684588212042,\"longitude\":32.30479766416592},{\"latitude\":2.785230209164851,\"longitude\":32.30480371255459},{\"latitude\":2.78528958647373,\"longitude\":32.30482162533111},{\"latitude\":2.7853443089309935,\"longitude\":32.30485071407175},{\"latitude\":2.78539227356167,\"longitude\":32.304889860963115},{\"latitude\":2.7854316371180112,\"longitude\":32.30493756159539},{\"latitude\":2.7854608868797106,\"longitude\":32.30499198285955},{\"latitude\":2.78547889879422,\"longitude\":32.30505103337579}]', 'circle', '{\"radiusMeters\":35}', '2026-06-11 16:44:39'),
(3, 6, 2.7820604, 32.3054045, 200, '[{\"latitude\":2.7823498241109097,\"longitude\":32.30540446937084},{\"latitude\":2.782344263535416,\"longitude\":32.305460615954864},{\"latitude\":2.7823277954987797,\"longitude\":32.30551460485576},{\"latitude\":2.78230105285863,\"longitude\":32.30556436130906},{\"latitude\":2.7822650633201302,\"longitude\":32.30560797320119},{\"latitude\":2.7822212099418224,\"longitude\":32.30564376455121},{\"latitude\":2.782171177978784,\"longitude\":32.30567035990227},{\"latitude\":2.7821168901510105,\"longitude\":32.305686737256124},{\"latitude\":2.7820604326911034,\"longitude\":32.30569226719827},{\"latitude\":2.7820039752338275,\"longitude\":32.30568673722927},{\"latitude\":2.7819496874135474,\"longitude\":32.305670359852655},{\"latitude\":2.7818996554617224,\"longitude\":32.30564376448639},{\"latitude\":2.781855802096642,\"longitude\":32.305607973131025},{\"latitude\":2.7818198125713702,\"longitude\":32.30556436124423},{\"latitude\":2.7817930699424345,\"longitude\":32.30551460480615},{\"latitude\":2.7817766019132906,\"longitude\":32.30546061592801},{\"latitude\":2.7817710413404284,\"longitude\":32.30540446937084},{\"latitude\":2.7817766019132906,\"longitude\":32.30534832281367},{\"latitude\":2.7817930699424345,\"longitude\":32.305294333935535},{\"latitude\":2.7818198125713702,\"longitude\":32.305244577497454},{\"latitude\":2.781855802096642,\"longitude\":32.30520096561066},{\"latitude\":2.7818996554617224,\"longitude\":32.30516517425529},{\"latitude\":2.7819496874135474,\"longitude\":32.30513857888903},{\"latitude\":2.7820039752338275,\"longitude\":32.30512220151241},{\"latitude\":2.7820604326911034,\"longitude\":32.305116671543416},{\"latitude\":2.7821168901510105,\"longitude\":32.30512220148556},{\"latitude\":2.782171177978784,\"longitude\":32.30513857883941},{\"latitude\":2.7822212099418224,\"longitude\":32.30516517419047},{\"latitude\":2.7822650633201302,\"longitude\":32.30520096554049},{\"latitude\":2.78230105285863,\"longitude\":32.305244577432624},{\"latitude\":2.7823277954987797,\"longitude\":32.305294333885925},{\"latitude\":2.782344263535416,\"longitude\":32.30534832278682}]', 'circle', '{\"radiusMeters\":32}', '2026-06-13 10:52:50');

-- --------------------------------------------------------

--
-- Table structure for table `geofences`
--

CREATE TABLE `geofences` (
  `geofence_id` int(11) NOT NULL,
  `cattle_id` int(11) NOT NULL,
  `center_lat` decimal(10,7) NOT NULL,
  `center_lng` decimal(10,7) NOT NULL,
  `radius` double NOT NULL,
  `polygon_json` text DEFAULT NULL,
  `warning_polygon_json` text DEFAULT NULL,
  `shape_type` enum('polygon','circle','rectangle') NOT NULL DEFAULT 'polygon',
  `shape_meta` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `locations`
--

CREATE TABLE `locations` (
  `location_id` bigint(20) NOT NULL,
  `device_id` int(11) NULL DEFAULT NULL,
  `cattle_id` int(11) NOT NULL,
  `latitude` decimal(10,7) NOT NULL,
  `longitude` decimal(10,7) NOT NULL,
  `recorded_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `locations`
--

INSERT INTO `locations` (`location_id`, `device_id`, `cattle_id`, `latitude`, `longitude`, `recorded_at`) VALUES
(1, 1, 5, 2.7758140, 32.2965140, '2026-05-08 06:34:30'),
(2, 1, 5, 2.7758101, 32.2965118, '2026-06-09 16:33:13'),
(3, 1, 5, 2.7757878, 32.2965091, '2026-06-09 18:31:55'),
(4, 1, 5, 2.7757737, 32.2965169, '2026-06-11 15:24:10'),
(5, 1, 5, 2.7757603, 32.2965078, '2026-06-11 16:27:28'),
(6, 1, 5, 2.7757779, 32.2965010, '2026-06-13 09:32:31'),
(7, 1, 5, 2.7757789, 32.2964821, '2026-06-13 10:38:06'),
(8, 0, 1, 2.7845830, 32.2996560, '2026-06-13 10:38:12'),
(9, 0, 1, 2.7845830, 32.2996560, '2026-06-13 10:38:27'),
(10, 0, 1, 2.7845830, 32.2996560, '2026-06-13 10:38:43'),
(11, 0, 1, 2.7845830, 32.2996560, '2026-06-13 10:38:58'),
(12, 0, 1, 2.7845830, 32.2996560, '2026-06-13 10:39:13'),
(13, 0, 1, 2.7845830, 32.2996560, '2026-06-13 10:39:29'),
(14, 0, 1, 2.7847710, 32.2995900, '2026-06-13 10:39:44'),
(15, 0, 1, 2.7847710, 32.2995900, '2026-06-13 10:40:00'),
(16, 0, 1, 2.7847710, 32.2995900, '2026-06-13 10:40:15'),
(17, 0, 1, 2.7847520, 32.2997930, '2026-06-13 10:40:30'),
(18, 0, 1, 2.7847520, 32.2997930, '2026-06-13 10:40:46'),
(19, 0, 1, 2.7846560, 32.2998080, '2026-06-13 10:41:02'),
(20, 0, 1, 2.7846560, 32.2998080, '2026-06-13 10:41:17'),
(21, 0, 1, 2.7846560, 32.2998080, '2026-06-13 10:41:32'),
(22, 0, 1, 2.7846560, 32.2998080, '2026-06-13 10:41:48'),
(23, 0, 1, 2.7846560, 32.2998080, '2026-06-13 10:42:04'),
(24, 0, 1, 2.7846700, 32.2998530, '2026-06-13 10:42:19'),
(25, 0, 1, 2.7846700, 32.2998530, '2026-06-13 10:42:34'),
(26, 0, 1, 2.7846700, 32.2998530, '2026-06-13 10:42:49'),
(27, 0, 1, 2.7846700, 32.2998530, '2026-06-13 10:43:05'),
(28, 0, 1, 2.7846700, 32.2998530, '2026-06-13 10:43:20'),
(29, 0, 1, 2.7846370, 32.2997910, '2026-06-13 10:43:35'),
(30, 0, 1, 2.7846370, 32.2997910, '2026-06-13 10:43:51'),
(31, 0, 1, 2.7846370, 32.2997910, '2026-06-13 10:44:06'),
(32, 0, 1, 2.7846370, 32.2997910, '2026-06-13 10:44:22'),
(33, 0, 1, 2.7846370, 32.2997910, '2026-06-13 10:44:37'),
(34, 0, 1, 2.7846370, 32.2997910, '2026-06-13 10:44:52'),
(35, 0, 1, 2.7846370, 32.2997910, '2026-06-13 10:45:07'),
(36, 0, 1, 2.7846370, 32.2997910, '2026-06-13 10:45:23'),
(37, 0, 1, 2.7846370, 32.2997910, '2026-06-13 10:45:38'),
(38, 0, 1, 2.7846420, 32.2997950, '2026-06-13 10:45:53'),
(39, 0, 1, 2.7846420, 32.2997950, '2026-06-13 10:46:08'),
(40, 0, 1, 2.7846420, 32.2997950, '2026-06-13 10:46:23'),
(41, 0, 1, 2.7846880, 32.2997850, '2026-06-13 10:46:39'),
(42, 0, 1, 2.7846570, 32.2997500, '2026-06-13 10:46:54'),
(43, 0, 1, 2.7846210, 32.2998350, '2026-06-13 10:47:09'),
(44, 0, 1, 2.7846690, 32.2994750, '2026-06-13 10:47:24'),
(45, 0, 1, 2.7846560, 32.2996200, '2026-06-13 10:47:40'),
(46, 0, 1, 2.7846560, 32.2996200, '2026-06-13 10:47:55'),
(47, 0, 1, 2.7846560, 32.2996200, '2026-06-13 10:48:10'),
(48, 0, 1, 2.7846560, 32.2996200, '2026-06-13 10:48:26'),
(49, 0, 1, 2.7846560, 32.2996200, '2026-06-13 10:48:41'),
(50, 0, 1, 2.7846450, 32.2997850, '2026-06-13 10:48:56'),
(51, 0, 1, 2.7846450, 32.2997850, '2026-06-13 10:49:11'),
(52, 0, 1, 2.7846450, 32.2997850, '2026-06-13 10:49:26'),
(53, 0, 1, 2.7846450, 32.2997850, '2026-06-13 10:49:42'),
(54, 0, 1, 2.7846450, 32.2997850, '2026-06-13 10:49:57'),
(55, 0, 1, 2.7847620, 32.2998320, '2026-06-13 10:50:12'),
(56, 0, 1, 2.7847620, 32.2998320, '2026-06-13 10:50:28'),
(57, 0, 1, 2.7847620, 32.2998320, '2026-06-13 10:50:43'),
(58, 0, 1, 2.7846390, 32.2999140, '2026-06-13 10:50:59'),
(59, 0, 1, 2.7846390, 32.2999140, '2026-06-13 10:51:14'),
(60, 0, 1, 2.7846390, 32.2999140, '2026-06-13 10:51:30'),
(61, 0, 1, 2.7846390, 32.2999140, '2026-06-13 10:51:48'),
(62, 0, 1, 2.7846820, 32.3000500, '2026-06-13 10:52:03'),
(63, 0, 1, 2.7846820, 32.3000500, '2026-06-13 10:52:18'),
(64, 0, 1, 2.7846820, 32.3000500, '2026-06-13 10:52:34'),
(65, 0, 1, 2.7846820, 32.3000500, '2026-06-13 10:52:49'),
(66, 0, 1, 2.7846630, 32.2995440, '2026-06-13 10:53:05'),
(67, 0, 1, 2.7846630, 32.2995440, '2026-06-13 10:53:20'),
(68, 0, 1, 2.7846630, 32.2995440, '2026-06-13 10:53:36'),
(69, 0, 1, 2.7846630, 32.2995440, '2026-06-13 10:53:51'),
(70, 0, 1, 2.7846630, 32.2995440, '2026-06-13 10:54:06'),
(71, 0, 1, 2.7846630, 32.2995440, '2026-06-13 10:54:22'),
(72, 0, 1, 2.7846630, 32.2995440, '2026-06-13 10:54:37'),
(73, 0, 1, 2.7846630, 32.2995440, '2026-06-13 10:54:52'),
(74, 0, 1, 2.7846480, 32.2998200, '2026-06-13 10:58:30'),
(75, 0, 1, 2.7846480, 32.2998200, '2026-06-13 10:58:45'),
(76, 0, 1, 2.7846480, 32.2998200, '2026-06-13 10:59:00'),
(77, 0, 1, 2.7846480, 32.2998200, '2026-06-13 10:59:16'),
(78, 0, 1, 2.7846480, 32.2998200, '2026-06-13 10:59:31'),
(79, 0, 1, 2.7846480, 32.2998200, '2026-06-13 10:59:47'),
(80, 0, 1, 2.7846480, 32.2998200, '2026-06-13 11:00:02'),
(81, 0, 1, 2.7846480, 32.2998200, '2026-06-13 11:00:18'),
(82, 0, 1, 2.7846480, 32.2998200, '2026-06-13 11:00:33'),
(83, 0, 1, 2.7846480, 32.2998200, '2026-06-13 11:00:49'),
(84, 0, 1, 2.7846480, 32.2998200, '2026-06-13 11:01:04'),
(85, 0, 1, 2.7846480, 32.2998200, '2026-06-13 11:01:20'),
(86, 0, 1, 2.7846480, 32.2998200, '2026-06-13 11:01:35'),
(87, 0, 1, 2.7846480, 32.2998200, '2026-06-13 11:01:51'),
(88, 0, 1, 2.7846480, 32.2998200, '2026-06-13 11:02:07'),
(89, 0, 1, 2.7846480, 32.2998200, '2026-06-13 11:02:22'),
(90, 0, 1, 2.7846480, 32.2998200, '2026-06-13 11:02:38'),
(91, 0, 1, 2.7846480, 32.2998200, '2026-06-13 11:02:53'),
(92, 0, 1, 2.7846330, 32.2998090, '2026-06-13 11:03:09'),
(93, 0, 1, 2.7846330, 32.2998090, '2026-06-13 11:03:24'),
(94, 0, 1, 2.7846330, 32.2998090, '2026-06-13 11:03:39'),
(95, 0, 1, 2.7846330, 32.2998090, '2026-06-13 11:03:54'),
(96, 0, 1, 2.7846330, 32.2998090, '2026-06-13 11:04:10'),
(97, 0, 1, 2.7846330, 32.2998090, '2026-06-13 11:04:25'),
(98, 0, 1, 2.7846330, 32.2998090, '2026-06-13 11:04:40'),
(99, 0, 1, 2.7846330, 32.2998090, '2026-06-13 11:04:56'),
(100, 0, 1, 2.7846230, 32.2998070, '2026-06-13 11:05:11'),
(101, 0, 1, 2.7846230, 32.2998070, '2026-06-13 11:05:27'),
(102, 0, 1, 2.7846070, 32.2998170, '2026-06-13 11:05:43'),
(103, 0, 1, 2.7846070, 32.2998170, '2026-06-13 11:05:58'),
(104, 0, 1, 2.7846070, 32.2998170, '2026-06-13 11:06:13'),
(105, 0, 1, 2.7846070, 32.2998170, '2026-06-13 11:06:29'),
(106, 0, 1, 2.7845930, 32.2998430, '2026-06-13 11:06:44'),
(107, 0, 1, 2.7845930, 32.2998430, '2026-06-13 11:07:00'),
(108, 0, 1, 2.7845930, 32.2998430, '2026-06-13 11:07:15'),
(109, 0, 1, 2.7845930, 32.2998430, '2026-06-13 11:07:31'),
(110, 0, 1, 2.7846120, 32.2997920, '2026-06-13 11:07:47'),
(111, 0, 1, 2.7846360, 32.2997920, '2026-06-13 11:08:02'),
(112, 0, 1, 2.7846360, 32.2997920, '2026-06-13 11:08:18'),
(113, 0, 1, 2.7846380, 32.2997980, '2026-06-13 11:08:33'),
(114, 0, 1, 2.7846380, 32.2997980, '2026-06-13 11:08:49'),
(115, 0, 1, 2.7846380, 32.2997980, '2026-06-13 11:09:04'),
(116, 0, 1, 2.7846380, 32.2997980, '2026-06-13 11:09:20'),
(117, 0, 1, 2.7846240, 32.2998790, '2026-06-13 11:17:36'),
(118, 0, 1, 2.7846240, 32.2998790, '2026-06-13 11:18:06'),
(119, 0, 1, 2.7846240, 32.2998790, '2026-06-13 11:18:09'),
(120, 0, 1, 2.7845900, 32.2999200, '2026-06-13 11:19:05'),
(121, 0, 1, 2.7845900, 32.2999200, '2026-06-13 11:19:22'),
(122, 0, 1, 2.7845900, 32.2999200, '2026-06-13 11:19:37'),
(123, 0, 1, 2.7845900, 32.2999200, '2026-06-13 11:19:52'),
(124, 0, 1, 2.7845970, 32.2998970, '2026-06-13 11:20:07'),
(125, 0, 1, 2.7845970, 32.2998970, '2026-06-13 11:20:23'),
(126, 0, 1, 2.7845970, 32.2998970, '2026-06-13 11:20:40'),
(127, 0, 1, 2.7845970, 32.2998970, '2026-06-13 11:20:57'),
(128, 0, 1, 2.7845970, 32.2998970, '2026-06-13 11:21:13'),
(129, 0, 1, 2.7845970, 32.2998970, '2026-06-13 11:21:29'),
(130, 0, 1, 2.7845970, 32.2998970, '2026-06-13 11:21:44'),
(131, 0, 1, 2.7845970, 32.2998970, '2026-06-13 11:22:02'),
(132, 0, 1, 2.7846170, 32.2998570, '2026-06-13 11:24:36'),
(133, 0, 1, 2.7846060, 32.2998480, '2026-06-13 11:26:45'),
(134, 0, 1, 2.7846060, 32.2998480, '2026-06-13 11:27:00'),
(135, 0, 1, 2.7846060, 32.2998480, '2026-06-13 11:27:15'),
(136, 0, 1, 2.7846060, 32.2998480, '2026-06-13 11:27:30'),
(137, 0, 1, 2.7846060, 32.2998480, '2026-06-13 11:27:45'),
(138, 0, 1, 2.7846060, 32.2998480, '2026-06-13 11:28:00'),
(139, 0, 1, 2.7846060, 32.2998480, '2026-06-13 11:28:16'),
(140, 0, 1, 2.7846060, 32.2998480, '2026-06-13 11:28:31'),
(141, 0, 1, 2.7846060, 32.2998550, '2026-06-13 11:28:46'),
(142, 0, 1, 2.7846060, 32.2998550, '2026-06-13 11:29:01'),
(143, 0, 1, 2.7846060, 32.2998550, '2026-06-13 11:29:16'),
(144, 0, 1, 2.7846060, 32.2998550, '2026-06-13 11:29:32'),
(145, 0, 1, 2.7846060, 32.2998550, '2026-06-13 11:29:47'),
(146, 0, 1, 2.7846060, 32.2998550, '2026-06-13 11:30:02'),
(147, 0, 1, 2.7846060, 32.2998550, '2026-06-13 11:30:17'),
(148, 0, 1, 2.7846060, 32.2998550, '2026-06-13 11:30:32'),
(149, 0, 1, 2.7846030, 32.2998500, '2026-06-13 11:30:48'),
(150, 0, 1, 2.7846030, 32.2998500, '2026-06-13 11:31:03'),
(151, 0, 1, 2.7846030, 32.2998500, '2026-06-13 11:31:18'),
(152, 0, 1, 2.7846030, 32.2998500, '2026-06-13 11:31:33'),
(153, 0, 1, 2.7846030, 32.2998500, '2026-06-13 11:31:48'),
(154, 0, 1, 2.7846030, 32.2998500, '2026-06-13 11:32:04'),
(155, 0, 1, 2.7846110, 32.2998670, '2026-06-13 11:32:19'),
(156, 0, 1, 2.7846110, 32.2998670, '2026-06-13 11:32:35'),
(157, 0, 1, 2.7846050, 32.2998640, '2026-06-13 11:42:20'),
(158, 1, 5, 2.7757623, 32.2964859, '2026-06-13 11:42:26'),
(159, 0, 1, 2.7846000, 32.2998640, '2026-06-13 11:42:36'),
(160, 0, 1, 2.7846000, 32.2998640, '2026-06-13 11:42:54'),
(161, 0, 1, 2.7846000, 32.2998640, '2026-06-13 11:43:13'),
(162, 0, 1, 2.7845980, 32.2998770, '2026-06-13 11:43:28'),
(163, 0, 1, 2.7846000, 32.2998670, '2026-06-13 11:43:43'),
(164, 0, 1, 2.7846000, 32.2998670, '2026-06-13 11:43:59'),
(165, 0, 1, 2.7845600, 32.2998800, '2026-06-13 11:47:19'),
(166, 0, 1, 2.7845600, 32.2998800, '2026-06-13 11:50:44'),
(167, 0, 1, 2.7845760, 32.2998810, '2026-06-13 11:59:18'),
(168, 0, 1, 2.7845760, 32.2998810, '2026-06-13 11:59:33'),
(169, 0, 1, 2.7845760, 32.2998810, '2026-06-13 11:59:53'),
(170, 0, 1, 2.7847000, 32.2996880, '2026-06-13 12:01:14'),
(171, 0, 1, 2.7847000, 32.2996880, '2026-06-13 12:01:29'),
(172, 0, 1, 2.7847000, 32.2996880, '2026-06-13 12:01:45'),
(173, 3, 1, 2.7846140, 32.2998730, '2026-06-13 12:32:02'),
(174, 3, 1, 2.7846180, 32.2998650, '2026-06-13 12:32:19'),
(175, 3, 1, 2.7846180, 32.2998650, '2026-06-13 12:32:34'),
(176, 3, 1, 2.7846180, 32.2998650, '2026-06-13 12:32:49'),
(177, 3, 1, 2.7846180, 32.2998650, '2026-06-13 12:33:04'),
(178, 3, 1, 2.7845860, 32.2998860, '2026-06-13 12:33:19'),
(179, 3, 1, 2.7845860, 32.2998860, '2026-06-13 12:33:35'),
(180, 3, 1, 2.7845860, 32.2998860, '2026-06-13 12:33:50'),
(181, 3, 1, 2.7845860, 32.2998860, '2026-06-13 12:34:05'),
(182, 3, 1, 2.7846160, 32.2998700, '2026-06-13 12:35:25'),
(183, 3, 1, 2.7846160, 32.2998700, '2026-06-13 12:35:39'),
(184, 3, 1, 2.7846160, 32.2998530, '2026-06-13 12:35:40'),
(185, 1, 5, 2.7757528, 32.2964954, '2026-06-13 12:55:58');

-- --------------------------------------------------------

--
-- Table structure for table `notifications`
--

CREATE TABLE `notifications` (
  `notification_id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `title` varchar(150) DEFAULT NULL,
  `message` text DEFAULT NULL,
  `is_read` tinyint(1) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `push_tokens`
--

CREATE TABLE `push_tokens` (
  `id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `token` varchar(500) NOT NULL,
  `platform` varchar(32) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `push_tokens`
--

INSERT INTO `push_tokens` (`id`, `user_id`, `token`, `platform`, `created_at`, `updated_at`) VALUES
(1, 1, 'ExponentPushToken[CdHyjROjepItiqxE2Wb7ex]', 'android', '2026-06-14 11:26:26', '2026-06-14 11:26:26');

-- --------------------------------------------------------

--
-- Table structure for table `system_settings`
--

CREATE TABLE `system_settings` (
  `setting_key` varchar(80) NOT NULL,
  `setting_value` text NOT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `system_settings`
--

INSERT INTO `system_settings` (`setting_key`, `setting_value`, `updated_at`) VALUES
('tracking_mode', 'real', '2026-06-13 13:02:32'),
('update_interval_sec', '60', '2026-06-13 10:01:52'),
('warning_buffer_m', '20', '2026-06-29 00:00:00');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `user_id` int(11) NOT NULL,
  `name` varchar(100) NOT NULL,
  `phone_number` varchar(20) NOT NULL,
  `herdsman_phone_number` varchar(20) DEFAULT NULL,
  `email` varchar(100) DEFAULT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('farmer','admin') DEFAULT 'farmer',
  `farm_name` varchar(120) DEFAULT NULL,
  `avatar_uri` varchar(255) DEFAULT NULL,
  `account_status` enum('active','blocking') NOT NULL DEFAULT 'active',
  `last_active_at` timestamp NULL DEFAULT NULL,
  `auth_token` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`user_id`, `name`, `phone_number`, `herdsman_phone_number`, `email`, `password`, `role`, `farm_name`, `avatar_uri`, `account_status`, `last_active_at`, `created_at`) VALUES
(1, 'Olanya Elvis Emmanuel', '0785344088', NULL, 'elvisemmason15@gmail.com', '$2y$10$CDJVQCIpKi37A057J3k68eJ81d/a.zsUee94IWuCPPet9Oi2mqwe.', 'admin', NULL, '/scstds/uploads/avatars/user_1_1781022846.png', 'active', '2026-06-14 11:26:24', '2026-05-07 20:50:08'),
(2, 'Admin User', '1234567890', NULL, 'admin@example.com', '$2y$10$kOW.WPS38qFZXUSn.V7k0OdKGL5BzwOUbwiG7BYSC491pArfdVVVK', 'admin', NULL, '/scstds/uploads/avatars/user_1_1778189102.png', 'active', '2026-06-13 09:34:42', '2026-05-07 20:57:16'),
(3, 'Farmer John', '0987654321', '+256785344088', 'john@example.com', '$2y$10$oKsuzyVEz8.WOoLTfyU2DuH3/eUrTo1ehVQBgOFn3BEhCL8h3D2sq', 'farmer', 'John Dairy Farm', NULL, 'active', '2026-06-11 17:22:17', '2026-05-07 20:57:16'),
(4, 'Farmer Jane', '1112223333', NULL, 'jane@example.com', '$2y$10$h0T2AW7C2It7uPRhWNIzMu.cSrE8uOeUmDX/uQzU0UGXOZyRk8vKe', 'farmer', 'Jane\'s farm', '/scstds/uploads/avatars/user_3_1778219210.jpg', 'active', '2026-05-08 05:44:46', '2026-05-07 20:57:16'),
(5, 'Eric', '07855441662', NULL, 'eric@gmail.com', '$2y$10$d2A/HPWPyn3VALcVG9mXsO.bkohWFsH1yyS/xjmuwehI1kdphXnn2', 'farmer', 'Eric farm', NULL, 'active', '2026-05-07 21:50:54', '2026-05-07 21:18:17'),
(6, 'Cris', '078555544', NULL, 'cris@gmail.com', '$2y$10$8SmQeMes8rMnFBf6N56Jf.x19.81l/bLiizTbk6TLRpN8U2.qRhrS', 'farmer', 'Cris farm', NULL, 'active', '2026-05-07 21:50:54', '2026-05-07 21:44:34');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `alerts`
--
ALTER TABLE `alerts`
  ADD PRIMARY KEY (`alert_id`),
  ADD KEY `cattle_id` (`cattle_id`),
  ADD KEY `created_at` (`created_at`);

--
-- Indexes for table `audit_logs`
--
ALTER TABLE `audit_logs`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `cattle`
--
ALTER TABLE `cattle`
  ADD PRIMARY KEY (`cattle_id`),
  ADD KEY `owner_id` (`owner_id`),
  ADD KEY `device_id` (`device_id`);

--
-- Indexes for table `devices`
--
ALTER TABLE `devices`
  ADD PRIMARY KEY (`device_id`),
  ADD UNIQUE KEY `device_unique_id` (`device_unique_id`);

--
-- Indexes for table `device_keys`
--
ALTER TABLE `device_keys`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `ux_device_id` (`device_id`);

--
-- Indexes for table `farm_geofences`
--
ALTER TABLE `farm_geofences`
  ADD PRIMARY KEY (`farm_geofence_id`),
  ADD KEY `owner_id` (`owner_id`);

--
-- Indexes for table `geofences`
--
ALTER TABLE `geofences`
  ADD PRIMARY KEY (`geofence_id`),
  ADD KEY `cattle_id` (`cattle_id`);

--
-- Indexes for table `locations`
--
ALTER TABLE `locations`
  ADD PRIMARY KEY (`location_id`),
  ADD KEY `device_id` (`device_id`),
  ADD KEY `cattle_id` (`cattle_id`),
  ADD KEY `recorded_at` (`recorded_at`),
  ADD KEY `idx_locations_cattle_time` (`cattle_id`, `recorded_at` DESC);

--
-- Indexes for table `notifications`
--
ALTER TABLE `notifications`
  ADD PRIMARY KEY (`notification_id`),
  ADD KEY `user_id` (`user_id`);

--
-- Indexes for table `push_tokens`
--
ALTER TABLE `push_tokens`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `system_settings`
--
ALTER TABLE `system_settings`
  ADD PRIMARY KEY (`setting_key`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`user_id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `alerts`
--
ALTER TABLE `alerts`
  MODIFY `alert_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=32;

--
-- AUTO_INCREMENT for table `audit_logs`
--
ALTER TABLE `audit_logs`
  MODIFY `id` bigint(20) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=72;

--
-- AUTO_INCREMENT for table `cattle`
--
ALTER TABLE `cattle`
  MODIFY `cattle_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `devices`
--
ALTER TABLE `devices`
  MODIFY `device_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `device_keys`
--
ALTER TABLE `device_keys`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `farm_geofences`
--
ALTER TABLE `farm_geofences`
  MODIFY `farm_geofence_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT for table `geofences`
--
ALTER TABLE `geofences`
  MODIFY `geofence_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `locations`
--
ALTER TABLE `locations`
  MODIFY `location_id` bigint(20) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=186;

--
-- AUTO_INCREMENT for table `notifications`
--
ALTER TABLE `notifications`
  MODIFY `notification_id` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `push_tokens`
--
ALTER TABLE `push_tokens`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=2;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `user_id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `alerts`
--
ALTER TABLE `alerts`
  ADD CONSTRAINT `alerts_ibfk_1` FOREIGN KEY (`cattle_id`) REFERENCES `cattle` (`cattle_id`) ON DELETE CASCADE;

--
-- Constraints for table `cattle`
--
ALTER TABLE `cattle`
  ADD CONSTRAINT `cattle_ibfk_1` FOREIGN KEY (`owner_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints for table `farm_geofences`
--
ALTER TABLE `farm_geofences`
  ADD CONSTRAINT `farm_geofences_ibfk_1` FOREIGN KEY (`owner_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints for table `geofences`
--
ALTER TABLE `geofences`
  ADD CONSTRAINT `geofences_ibfk_1` FOREIGN KEY (`cattle_id`) REFERENCES `cattle` (`cattle_id`) ON DELETE CASCADE;

--
-- Constraints for table `locations`
--
ALTER TABLE `locations`
  ADD CONSTRAINT `locations_ibfk_1` FOREIGN KEY (`cattle_id`) REFERENCES `cattle` (`cattle_id`) ON DELETE CASCADE;

--
-- Constraints for table `notifications`
--
ALTER TABLE `notifications`
  ADD CONSTRAINT `notifications_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

--
-- Constraints for table `push_tokens`
--
ALTER TABLE `push_tokens`
  ADD CONSTRAINT `push_tokens_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE;

COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;

-- ============================================================================
-- GRAZEGUARD BUG-FIX MIGRATIONS
-- Run this section on any EXISTING database that was created before these
-- fixes. Safe to run multiple times (uses IF NOT EXISTS / IGNORE patterns).
-- For a fresh import this section is a no-op (schema already correct above).
-- ============================================================================

-- Fix 1: Add alert_type column to alerts table for structured stray detection.
-- Replaces fragile LIKE text matching with a typed column.
ALTER TABLE `alerts`
  ADD COLUMN IF NOT EXISTS `alert_type` varchar(30) NOT NULL DEFAULT 'info'
  AFTER `cattle_id`;

-- Backfill alert_type for all existing rows.
UPDATE `alerts` SET `alert_type` = 'stray'
  WHERE `alert_type` = 'info'
    AND (`message` LIKE '%outside the boundary%' OR `message` LIKE '%Breach Detected%');

UPDATE `alerts` SET `alert_type` = 'device_offline'
  WHERE `alert_type` = 'info' AND `message` LIKE '%Tracker Offline%';

UPDATE `alerts` SET `alert_type` = 'low_battery'
  WHERE `alert_type` = 'info' AND `message` LIKE '%Low Battery%';

-- Fix 2: Make locations.device_id nullable so cattle without a registered
-- device can still have their GPS saved and geofence checked.
ALTER TABLE `locations`
  MODIFY `device_id` int(11) NULL DEFAULT NULL;

-- Fix 3: Ensure tracking_mode is 'real' on the online server.
-- This does nothing if the row is already set correctly.
INSERT IGNORE INTO `system_settings` (`setting_key`, `setting_value`)
  VALUES ('tracking_mode', 'real');

UPDATE `system_settings`
  SET `setting_value` = 'real'
  WHERE `setting_key` = 'tracking_mode' AND `setting_value` = 'simulation';
