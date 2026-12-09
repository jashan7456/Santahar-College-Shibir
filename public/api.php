<?php
/**
 * ==============================================================================
 * SGC Shibir - InfinityFree MySQL & PHP Database API Bridge
 * সরকারি সান্তাহার কলেজ ছাত্রশিবির ওয়েবসাইট ডাটাবেজ সংযোগ ব্রিজ
 * ==============================================================================
 * This script provides a secure JSON API bridge between the React frontend 
 * and InfinityFree's MySQL database.
 * 
 * Functions:
 * 1. action=test        : Tests connection to MySQL & file storage
 * 2. action=get         : Fetches all site data from MySQL (or JSON backup)
 * 3. action=save        : Saves complete site data to MySQL & JSON backup
 * 4. action=upload      : Uploads PDF notice attachments & images to /uploads/ folder
 * 5. action=save_config : Updates database configuration credentials
 * ==============================================================================
 */

// Allow CORS from any origin (works on InfinityFree domain, custom domain, and preview)
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// Security constant for config include
define('SGC_SECURE', true);

// Config file path
$config_file = __DIR__ . '/db_config.php';
$json_backup_file = __DIR__ . '/sgc_site_data.json';
$uploads_dir = __DIR__ . '/uploads';

// Pre-configured credentials for InfinityFree MySQL
$db_host = 'sql208.infinityfree.com';
$db_user = 'if0_42907505';
$db_pass = 'PSYdUgPqVgbdS';
$db_name = 'if0_42907505_sgc_shibir';

// Load external config if exists (overrides default credentials if customized)
if (file_exists($config_file)) {
    @include_once $config_file;
}

// Helper: Get database connection with UTF-8 and table initialization
function getDbConnection($host, $user, $pass, $name) {
    if (empty($host) || empty($user) || empty($name)) {
        return null;
    }
    
    // Connect to MySQL (suppress raw PHP warnings and handle gracefully)
    $conn = @new mysqli($host, $user, $pass, $name, 3306);
    if ($conn->connect_error) {
        return null;
    }
    
    @$conn->set_charset("utf8mb4");
    
    // Ensure table exists for storing complete site data
    $createTableSql = "CREATE TABLE IF NOT EXISTS sgc_site_data (
        id INT PRIMARY KEY DEFAULT 1,
        content LONGTEXT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;";
    
    @$conn->query($createTableSql);
    return $conn;
}

$action = isset($_GET['action']) ? trim($_GET['action']) : '';

// -----------------------------------------------------------------------------
// 1. ACTION: TEST CONNECTION
// -----------------------------------------------------------------------------
if ($action === 'test') {
    // Check if test credentials provided in query
    $test_host = isset($_GET['host']) && !empty($_GET['host']) ? trim($_GET['host']) : $db_host;
    $test_user = isset($_GET['user']) && !empty($_GET['user']) ? trim($_GET['user']) : $db_user;
    $test_pass = isset($_GET['pass']) && !empty($_GET['pass']) ? trim($_GET['pass']) : $db_pass;
    $test_name = isset($_GET['name']) && !empty($_GET['name']) ? trim($_GET['name']) : $db_name;

    if (empty($test_user) || empty($test_name)) {
        $can_write_file = @file_put_contents($json_backup_file, @file_get_contents($json_backup_file) ?: '{}') !== false;
        
        echo json_encode([
            'success' => true,
            'mode' => 'file_fallback',
            'message' => 'PHP API সক্রিয়! MySQL ক্রেডেনশিয়াল এখনও কনফিগার করা হয়নি, তবে JSON ফাইল ব্যাকআপ সক্রিয় রয়েছে।',
            'details' => [
                'server' => $_SERVER['SERVER_SOFTWARE'] ?? 'PHP Server',
                'php_version' => PHP_VERSION,
                'file_writable' => $can_write_file,
                'backup_file_exists' => file_exists($json_backup_file)
            ]
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $conn = @new mysqli($test_host, $test_user, $test_pass, $test_name, 3306);
    if ($conn->connect_error) {
        echo json_encode([
            'success' => false,
            'message' => 'MySQL ডাটাবেজে কানেক্ট হতে ব্যর্থ: ' . $conn->connect_error,
            'error_code' => $conn->connect_errno,
            'hint' => 'InfinityFree Control Panel থেকে Host (sql208.infinityfree.com), Username (if0_42907505), Database Name ঠিক আছে কিনা নিশ্চিত করুন।'
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    @$conn->set_charset("utf8mb4");
    // Ensure table exists
    $tableCreated = $conn->query("CREATE TABLE IF NOT EXISTS sgc_site_data (
        id INT PRIMARY KEY DEFAULT 1,
        content LONGTEXT NOT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;");

    // Check existing notices count if any
    $existingCount = 0;
    $res = $conn->query("SELECT content FROM sgc_site_data WHERE id = 1 LIMIT 1");
    if ($res && $row = $res->fetch_assoc()) {
        $d = json_decode($row['content'], true);
        if ($d && isset($d['collegeNotices'])) {
            $existingCount = count($d['collegeNotices']);
        }
    }

    echo json_encode([
        'success' => true,
        'mode' => 'mysql',
        'message' => 'অভিনন্দন! InfinityFree MySQL ডাটাবেজের সাথে সফলভাবে সংযুক্ত হয়েছে।',
        'details' => [
            'host' => $test_host,
            'database' => $test_name,
            'table_ready' => $tableCreated ? true : false,
            'existing_notices_count' => $existingCount,
            'server_info' => $conn->server_info
        ]
    ], JSON_UNESCAPED_UNICODE);
    $conn->close();
    exit;
}

// -----------------------------------------------------------------------------
// 2. ACTION: GET SITE DATA
// -----------------------------------------------------------------------------
if ($action === 'get') {
    $conn = getDbConnection($db_host, $db_user, $db_pass, $db_name);
    
    if ($conn) {
        $result = $conn->query("SELECT content, updated_at FROM sgc_site_data WHERE id = 1 LIMIT 1");
        if ($result && $row = $result->fetch_assoc()) {
            $data = json_decode($row['content'], true);
            if ($data !== null) {
                echo json_encode([
                    'success' => true,
                    'source' => 'mysql',
                    'updated_at' => $row['updated_at'],
                    'data' => $data
                ], JSON_UNESCAPED_UNICODE);
                $conn->close();
                exit;
            }
        }
        $conn->close();
    }

    // Fallback: Read from local JSON backup file
    if (file_exists($json_backup_file)) {
        $content = @file_get_contents($json_backup_file);
        $data = json_decode($content, true);
        if ($data !== null) {
            echo json_encode([
                'success' => true,
                'source' => 'file',
                'data' => $data
            ], JSON_UNESCAPED_UNICODE);
            exit;
        }
    }

    // If nothing stored yet
    echo json_encode([
        'success' => true,
        'source' => 'empty',
        'data' => null,
        'message' => 'ডাটাবেজে এখনও কোনো সংরক্ষিত ডাটা পাওয়া যায়নি।'
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

// -----------------------------------------------------------------------------
// 3. ACTION: SAVE SITE DATA
// -----------------------------------------------------------------------------
if ($action === 'save') {
    $rawInput = file_get_contents('php://input');
    if (empty($rawInput)) {
        echo json_encode(['success' => false, 'message' => 'কোনো ডাটা প্রেরণ করা হয়নি (Empty payload)'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    // Validate that it is valid JSON
    $decoded = json_decode($rawInput, true);
    if ($decoded === null) {
        echo json_encode(['success' => false, 'message' => 'প্রেরিত ডাটা সঠিক JSON ফরম্যাটে নেই: ' . json_last_error_msg()], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $savedToMysql = false;
    $mysqlError = null;
    $savedToFile = false;

    // 1. Try saving to MySQL
    $conn = getDbConnection($db_host, $db_user, $db_pass, $db_name);
    if ($conn) {
        // Prepare statement for update
        $stmt = $conn->prepare("REPLACE INTO sgc_site_data (id, content, updated_at) VALUES (1, ?, NOW())");
        if ($stmt) {
            $stmt->bind_param("s", $rawInput);
            if ($stmt->execute()) {
                $savedToMysql = true;
            } else {
                $mysqlError = 'Execute error: ' . $stmt->error;
            }
            $stmt->close();
        } else {
            $mysqlError = 'Prepare error: ' . $conn->error;
        }
        $conn->close();
    } else {
        $mysqlError = 'MySQL ডাটাবেজের সাথে সংযোগ স্থাপন করা যায়নি। ক্রেডেনশিয়াল চেক করুন।';
    }

    // 2. Also save to JSON file as permanent local backup
    $writeRes = @file_put_contents($json_backup_file, $rawInput);
    if ($writeRes !== false) {
        $savedToFile = true;
    }

    if ($savedToMysql || $savedToFile) {
        echo json_encode([
            'success' => true,
            'message' => $savedToMysql
                ? 'InfinityFree MySQL ডাটাবেজে তথ্য সফলভাবে সংরক্ষিত হয়েছে!'
                : 'JSON ফাইলে তথ্য সংরক্ষিত হয়েছে (MySQL সংযোগ সমস্যা: ' . $mysqlError . ')',
            'mysql_saved' => $savedToMysql,
            'mysql_error' => $mysqlError,
            'file_saved' => $savedToFile,
            'updated_at' => date('c')
        ], JSON_UNESCAPED_UNICODE);
    } else {
        echo json_encode([
            'success' => false,
            'message' => 'ডাটা সেভ করতে ব্যর্থ হয়েছে! MySQL ত্রুটি: ' . ($mysqlError ?: 'অজানা ত্রুটি') . '। ফাইল পারমিশন চেক করুন।',
            'mysql_error' => $mysqlError
        ], JSON_UNESCAPED_UNICODE);
    }
    exit;
}

// -----------------------------------------------------------------------------
// 4. ACTION: FILE UPLOAD (PDFs, Images, Documents)
// -----------------------------------------------------------------------------
if ($action === 'upload') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || empty($_FILES['file'])) {
        echo json_encode(['success' => false, 'message' => 'কোনো ফাইল আপলোড করা হয়নি।'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $file = $_FILES['file'];
    if ($file['error'] !== UPLOAD_ERR_OK) {
        echo json_encode(['success' => false, 'message' => 'ফাইল আপলোড ত্রুটি কোড: ' . $file['error']], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $origName = $file['name'];
    $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
    $allowedExts = ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'doc', 'docx', 'xls', 'xlsx'];
    if (!in_array($ext, $allowedExts)) {
        echo json_encode(['success' => false, 'message' => 'অননুমোদিত ফাইল টাইপ। শুধুমাত্র PDF, ছবি এবং ডকুমেন্ট আপলোড করা যাবে।'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if (!is_dir($uploads_dir)) {
        @mkdir($uploads_dir, 0755, true);
    }

    $cleanBase = preg_replace('/[^a-zA-Z0-9_-]/', '_', pathinfo($origName, PATHINFO_FILENAME));
    $newFileName = time() . '_' . substr($cleanBase, 0, 40) . '.' . $ext;
    $targetPath = $uploads_dir . '/' . $newFileName;

    if (move_uploaded_file($file['tmp_name'], $targetPath)) {
        $fileUrl = 'uploads/' . $newFileName;
        echo json_encode([
            'success' => true,
            'message' => 'ফাইল সফলভাবে আপলোড হয়েছে',
            'url' => $fileUrl,
            'name' => $origName,
            'size' => $file['size'],
            'ext' => $ext
        ], JSON_UNESCAPED_UNICODE);
    } else {
        echo json_encode(['success' => false, 'message' => 'ফাইল সার্ভারে সেভ করা যায়নি। uploads ফোল্ডারের পারমিশন চেক করুন।'], JSON_UNESCAPED_UNICODE);
    }
    exit;
}

// -----------------------------------------------------------------------------
// 5. ACTION: SAVE DATABASE CONFIGURATION (db_config.php)
// -----------------------------------------------------------------------------
if ($action === 'save_config') {
    $rawInput = file_get_contents('php://input');
    $configData = json_decode($rawInput, true);

    if (!$configData) {
        echo json_encode(['success' => false, 'message' => 'ভুল কনফিগারেশন প্যারামিটার'], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $new_host = addslashes($configData['host'] ?? 'sql208.infinityfree.com');
    $new_user = addslashes($configData['user'] ?? 'if0_42907505');
    $new_pass = addslashes($configData['pass'] ?? 'PSYdUgPqVgbdS');
    $new_name = addslashes($configData['name'] ?? 'if0_42907505_sgc_shibir');

    $phpCode = "<?php\n" .
        "// SGC Shibir InfinityFree Database Configuration\n" .
        "defined('SGC_SECURE') or die('Restricted access');\n\n" .
        "\$db_host = '{$new_host}';\n" .
        "\$db_user = '{$new_user}';\n" .
        "\$db_pass = '{$new_pass}';\n" .
        "\$db_name = '{$new_name}';\n";

    $writeResult = @file_put_contents($config_file, $phpCode);
    if ($writeResult !== false) {
        echo json_encode([
            'success' => true,
            'message' => 'ডাটাবেজ কনফিগারেশন (db_config.php) সফলভাবে তৈরি হয়েছে!'
        ], JSON_UNESCAPED_UNICODE);
    } else {
        echo json_encode([
            'success' => false,
            'message' => 'db_config.php ফাইল লিখতে ব্যর্থ হয়েছে। htdocs ফোল্ডারে রাইট পারমিশন দিন।'
        ], JSON_UNESCAPED_UNICODE);
    }
    exit;
}

// Default response if no valid action passed
echo json_encode([
    'status' => 'online',
    'app' => 'SGC Shibir InfinityFree API Bridge',
    'version' => '1.2.0',
    'database' => $db_name,
    'host' => $db_host,
    'available_actions' => ['test', 'get', 'save', 'upload', 'save_config'],
    'server_time' => date('Y-m-d H:i:s')
], JSON_UNESCAPED_UNICODE);
