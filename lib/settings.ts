/** Website text and image choices the admin can edit. These defaults show until something is saved. */
export type Settings = {
  brand_name: string;
  tagline: string;
  hero_heading: string;
  hero_text: string;
  about_text: string;
  facebook_url: string;
  youtube_url: string;
  instagram_url: string;
  email: string;
  /** Image addresses; the first one is the primary hero image. */
  hero_images: string[];
  creator_image: string;
  background_image: string;
};

export const defaultSettings: Settings = {
  brand_name: "RoThing",
  tagline: "চলুন দেখে আসি, বাংলাদেশ কত সুন্দর!",
  hero_heading: "চলুন দেখে আসি,\nবাংলাদেশ কত সুন্দর!",
  hero_text: "গ্রামবাংলার সৌন্দর্য, মানুষের গল্প আর হারিয়ে যাওয়া ঐতিহ্যের খোঁজে।",
  about_text:
    "RoThing বাংলাদেশের গ্রাম, মানুষ আর প্রকৃতির গল্প বলে। নদীর পাড়, সকালের হাট, ধান কাটার মাঠ, মাটির চুলার পিঠা: প্রতিদিনের এই চেনা দৃশ্যগুলোই আমাদের ভিডিওর বিষয়।\n\nপ্রতিটি ভিডিওর একটি ঠিকানা আছে, আর প্রতিটি জায়গার একটি গল্প আছে। এই মানচিত্রে সেই গল্পগুলো রাখা হয়েছে তাদের নিজের জায়গায়, যেন আপনি ঘরে বসেই বাংলাদেশ ঘুরে দেখতে পারেন।",
  facebook_url: "https://www.facebook.com/rothingofficial",
  youtube_url: "https://www.youtube.com/@rothingofficial",
  instagram_url: "https://www.instagram.com/rothingofficial",
  email: "driverothing@gmail.com",
  hero_images: ["/images/standin-jadukata-boats.jpg", "/images/standin-river-life.jpg"],
  creator_image: "/images/standin-portrait.jpg",
  background_image: "/images/standin-river-sand.jpg",
};

export const settingKeys = Object.keys(defaultSettings) as (keyof Settings)[];

/** Credits the licences of the stand-in photos require. Shown only while one of them is in use. */
export const photoCredits: Record<string, { author: string; source: string }> = {
  "/images/standin-jadukata-boats.jpg": {
    author: "Ayman Nakib Badhan",
    source: "https://commons.wikimedia.org/wiki/File:Boats_of_Jadukata_river.jpg",
  },
  "/images/standin-river-life.jpg": {
    author: "Muhammad Amdad Hossain",
    source: "https://commons.wikimedia.org/wiki/File:Life_on_the_River.jpg",
  },
  "/images/standin-river-sand.jpg": {
    author: "Asker Ibne Firoz",
    source: "https://commons.wikimedia.org/wiki/File:River_is_dying.jpg",
  },
};
