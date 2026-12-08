const { pool, withTransaction } = require("./db");

const OWNER_EMAIL = (process.argv[2] || "").trim().toLowerCase();

// sample places made-up details, roughly Los Angeles
const PLACES = [
  {
    name: "Sunrise Coffee Lab",
    address: "100 Sunset Blvd, Los Angeles, CA",
    phone: "310-555-0101",
    power: true,
    category: "cafe",
    lat: 34.0983,
    lng: -118.3267,
    tags: ["coffee", "study spot", "wifi"],
    desc: "Small-batch coffee with plenty of outlets.",
  },
  {
    name: "Quiet Corner Books",
    address: "250 Fairfax Ave, Los Angeles, CA",
    phone: "323-555-0102",
    power: true,
    category: "bookstore",
    lat: 34.0736,
    lng: -118.3614,
    tags: ["books", "quiet"],
    desc: "Used books and a reading nook.",
  },
  {
    name: "Palm Park Picnic Area",
    address: "800 Palm Dr, Los Angeles, CA",
    phone: null,
    power: false,
    category: "park",
    lat: 34.0522,
    lng: -118.2437,
    tags: ["outdoors", "free"],
    desc: "Shaded tables and a small lawn.",
  },
  {
    name: "Harbor Street Tacos",
    address: "42 Harbor St, Santa Monica, CA",
    phone: "310-555-0104",
    power: false,
    category: "restaurant",
    lat: 34.0195,
    lng: -118.4912,
    tags: ["tacos", "cheap eats"],
    desc: "Counter-service tacos near the beach.",
  },
  {
    name: "Downtown Co-Work Loft",
    address: "900 Spring St, Los Angeles, CA",
    phone: "213-555-0105",
    power: true,
    category: "coworking",
    lat: 34.0453,
    lng: -118.2505,
    tags: ["wifi", "study spot"],
    desc: "Day passes, desks, and meeting rooms.",
  },
];

async function seed() {
  if (!OWNER_EMAIL) {
    throw new Error("Usage: npm run seed -- your-registered-email@example.com");
  }

  // all-or-nothing check
  await withTransaction(async (client) => {
    const owner = await client.query(
      "SELECT user_id FROM users WHERE user_email = $1",
      [OWNER_EMAIL],
    );
    if (!owner.rows[0]) {
      throw new Error(
        `No user with email ${OWNER_EMAIL}. Register that account first.`,
      );
    }
    const ownerId = owner.rows[0].user_id;

    for (const p of PLACES) {
      const found = await client.query(
        "SELECT loc_id FROM locations WHERE loc_name = $1 AND created_by = $2",
        [p.name, ownerId],
      );
      if (found.rows[0]) continue;

      // add urls later

      const { rows } = await client.query(
        `INSERT INTO locations
           (loc_name, loc_desc, loc_address, loc_phone, loc_is_power, loc_categories,
            loc_coordinates_lat, loc_coordinates_long, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING loc_id`,
        [
          p.name,
          p.desc,
          p.address,
          p.phone,
          p.power,
          p.category,
          p.lat,
          p.lng,
          ownerId,
        ],
      );

      // tags: create if new, then link
      for (const tag of p.tags) {
        const t = await client.query(
          `INSERT INTO tags (tag_name) VALUES ($1)
           ON CONFLICT (tag_name) DO UPDATE SET tag_name = EXCLUDED.tag_name
           RETURNING tag_id`,
          [tag],
        );
        await client.query(
          "INSERT INTO location_tags (loc_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
          [rows[0].loc_id, t.rows[0].tag_id],
        );
      }
    }
  });

  console.log(`Seeded places for ${OWNER_EMAIL}.`);
}

seed()
  .catch((err) => {
    console.error("Seed failed:", err.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
