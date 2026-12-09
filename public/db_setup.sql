-- =============================================================================
-- সরকারি সান্তাহার কলেজ ছাত্রশিবির - ডাটাবেজ টেবিল স্ট্রাকচার (InfinityFree MySQL)
-- =============================================================================
-- এটি InfinityFree cPanel এর phpMyAdmin এ ইমপোর্ট অথবা এসকিউএল (SQL) ট্যাবে রান করতে পারেন।
-- (নোট: api.php স্ক্রিপ্টটি চালানো হলে এই টেবিলটি স্বয়ংক্রিয়ভাবেই তৈরি হয়ে যায়)
-- =============================================================================

CREATE TABLE IF NOT EXISTS `sgc_site_data` (
  `id` INT(11) NOT NULL DEFAULT 1,
  `content` LONGTEXT NOT NULL COMMENT 'সম্পূর্ণ সাইটের JSON ডাটা',
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ইউজার সাবমিশন ও মেসেজের জন্য ঐচ্ছিক পৃথক টেবিল (প্রয়োজনে)
CREATE TABLE IF NOT EXISTS `sgc_submissions` (
  `id` VARCHAR(64) NOT NULL,
  `form_type` VARCHAR(32) NOT NULL COMMENT 'supporter, scholarship, contact, custom',
  `payload` LONGTEXT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
