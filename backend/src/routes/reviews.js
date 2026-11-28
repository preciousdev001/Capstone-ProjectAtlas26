const express = require("express");
const { pool } = require("../db/db");
const requireAuth = require("../middleware/auth");
const { uuidParam } = require("../middleware/validateUuid");
const { checkOwner, denyIfNotOwner } = require("../utils/ownership");
const { buildUpdate } = require("../utils/buildUpdate");

const router = express.Router();

// length of time before user can leave another review for same loc
const REVIEW_COOLDOWN = "2 years";

// what can be changed
const EDITABLE = ["rev_title", "rev_desc", "rev_rating", "rev_imgs"];

// validation checks for routes
router.param("locationId", uuidParam);
router.param("reviewId", uuidParam);
router.param("id", uuidParam);

// rating fr 0-5
const validRating = (r) =>
  typeof r === "number" && Number.isFinite(r) && r >= 0 && r <= 5;

// text is required
const validText = (s) => typeof s === "string" && s.trim().length > 0;

// rev and reviewer info - join users to prevent img storage
const SELECT_REVIEW = `SELECT r.rev_id, r.loc_id, r.rev_title, r.rev_desc, r.rev_rating, r.rev_imgs, r.created_at, u.user_id, u.user_name, u.user_prof_img
    FROM reviews r
    JOIN users u ON u.user_id = r.user_id`;

// GET /loc/:locId/rev - public/guest
router.get("/locations/:locationId/reviews", async (req, res) => {
  // page size max 100
  const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
  // rows skip
  const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);

  try {
    // newest order first
    const { rows } = await pool.query(
      `${SELECT_REVIEW} WHERE r.loc_id = $1 ORDER BY r.created_at DESC LIMIT $2 OFFSET $3`,
      [req.params.locationId, limit, offset],
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// GET /loc/:locId/rev/:revId - public/guest
router.get("/locations/:locationId/reviews/:reviewId", async (req, res) => {
  try {
    // match both ids so rev cant be read with wrong loc
    const { rows } = await pool.query(
      `${SELECT_REVIEW} WHERE r.rev_id = $1 AND r.loc_id = $2`,
      [req.params.reviewId, req.params.locationId],
    );
    // guard check for no matches
    if (!rows[0]) return res.status(404).json({ error: "Review not found" });
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// POST /loc/:locId/reviews - logged in
router.post("/locations/:locationId/reviews", requireAuth, async (req, res) => {
  // fields fr body (optional imgs)
  const { rev_title, rev_desc, rev_rating, rev_imgs = null } = req.body ?? {};
  //   title and desc required
  if (!validText(rev_title) || !validText(rev_desc)) {
    return res
      .status(400)
      .json({ error: "rev_title and rev_desc are required" });
  }
  if (!validRating(rev_rating)) {
    return res
      .status(400)
      .json({ error: "rev_rating must be a number from 0 to 5" });
  }

  try {
    // dbl check creator cant review their own loc
    const loc = await pool.query(
      "SELECT created_by FROM locations WHERE loc_id = $1",
      [req.params.locationId],
    );
    // loc doesnts exist check
    if (!loc.rows[0])
      return res.status(404).json({ error: "Location not found" });

    //owners cant review own loc
    if (loc.rows[0].created_by === req.user.user_id) {
      return res
        .status(403)
        .json({ error: "You can't review your own location" });
    }

    // search user's recent rev of loc
    const recent = await pool.query(
      `SELECT 1 FROM reviews
        WHERE user_id = $1 AND loc_id = $2 AND created_at > now() - $3::interval
        LIMIT 1`,
      [req.user.user_id, req.params.locationId, REVIEW_COOLDOWN],
    );

    if (recent.rows[0]) {
      return res.status(409).json({
        error: `You can review this loc again after ${REVIEW_COOLDOWN}`,
      });
    }

    //rev if possible
    const { rows } = await pool.query(
      `INSERT INTO reviews (loc_id, user_id, rev_title, rev_desc, rev_rating, rev_imgs)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING rev_id, loc_id, user_id, rev_title, rev_desc, rev_rating, rev_imgs, created_at`,
      [
        req.params.locationId,
        req.user.user_id,
        rev_title.trim(),
        rev_desc.trim(),
        rev_rating,
        rev_imgs,
      ],
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

//   PATCH /reviews/:id - author only
router.patch("/reviews/:id", requireAuth, async (req, res) => {
  const body = req.body ?? {};

  // title and desc required
  for (const col of ["rev_title", "rev_desc"]) {
    if (body[col] !== undefined) {
      // validate text
      if (!validText(body[col])) {
        return res.status(400).json({ error: `${col} cannot be empty` });
      }
      body[col] = body[col].trim();
    }
  }
  // rating bet 0-5
  if (body.rev_rating !== undefined && !validRating(body.rev_rating)) {
    return res
      .status(400)
      .json({ error: "rev_rating must be a number from 0 to 5" });
  }
  //   imgs string or null
  if (
    body.rev_imgs !== undefined &&
    body.rev_imgs !== null &&
    typeof body.rev_imgs !== "string"
  ) {
    return res.status(400).json({ error: "rev_imgs must be a string" });
  }

  // SET parts for allowed fields
  const { sets, params } = buildUpdate(body, EDITABLE);

  // guard check
  if (!sets.length)
    return res.status(400).json({ error: "No valid fields to update" });

  try {
    // check if missing or owner
    const status = await checkOwner("review", req.params.id, req.user.user_id);
    if (denyIfNotOwner(status, res, "Review")) return;

    // update if owner
    const { rows } = await pool.query(
      `
            UPDATE reviews SET ${sets.join(", ")}
            WHERE rev_id = $${params.length + 1} AND user_id = $${params.length + 2}
            RETURNING rev_id, loc_id, user_id, rev_title, rev_desc, rev_rating, rev_imgs, created_at`,
      [...params, req.params.id, req.user.user_id],
    );
    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// DELETE /rev/:id - author only
router.delete("/reviews/:id", requireAuth, async (req, res) => {
  try {
    // guard check if missing or not owner
    const status = await checkOwner("review", req.params.id, req.user.user_id);

    if (denyIfNotOwner(status, res, "Review")) return;

    // delete logic
    await pool.query("DELETE FROM reviews WHERE rev_id = $1 AND user_id = $2", [
      req.params.id,
      req.user.user_id,
    ]);
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
