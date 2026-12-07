const express = require("express");
const { pool } = require("../db/db");
const requireAuth = require("../middleware/auth");
const { uuidParam, UUID_RE } = require("../middleware/validateUuid");
const { checkOwner, denyIfNotOwner } = require("../utils/ownership");
const { buildUpdate } = require("../utils/buildUpdate");
const serverError = require("../utils/serverError");

const router = express.Router();

// validate ids and lisLocId
router.param("id", uuidParam);
router.param("listLocId", uuidParam);

const LIST_EDITABLE = ["list_name", "list_desc", "list_categories"];
const ITEM_EDITABLE = ["list_loc_desc", "loc_id_order"];

// validate non-empty string
const validText = (s) => typeof s === "string" && s.trim().length > 0;
const validOrder = (n) => Number.isInteger(n) && n > 0;

// POST /lists - logged in
router.post("/", requireAuth, async (req, res) => {
  const {
    list_name,
    list_desc = null,
    list_categories = null,
  } = req.body ?? {};
  // guard checks - name required
  if (!validText(list_name))
    return res.status(400).json({ error: "list_name is required" });

  try {
    // user_id comes from token, never body
    const { rows } = await pool.query(
      `INSERT INTO lists (user_id, list_name, list_desc, list_categories)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
      [req.user.user_id, list_name.trim(), list_desc, list_categories],
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    // duplicate list name for this user
    if (err.code === "23505") {
      return res
        .status(409)
        .json({ error: "You already have a list with that name" });
    }
    return serverError(res, err);
  }
});

// GET /lists?q= - public
router.get("/", async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  // optional owner filter
  const owner = typeof req.query.user_id === "string" ? req.query.user_id : "";
  // bad id - Postgres rejects
  if (owner && !UUID_RE.test(owner)) {
    return res.status(400).json({ error: "user_id must be a valid id" });
  }

  const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
  const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
  try {
    // $2 null if no owner filter
    const { rows } = await pool.query(
      `SELECT * FROM lists
       WHERE list_name ILIKE $1 AND ($2::uuid IS NULL OR user_id = $2::uuid)
       ORDER BY list_name
       LIMIT $3 OFFSET $4`,
      [`%${q}%`, owner || null, limit, offset],
    );
    res.json(rows);
  } catch (err) {
    return serverError(res, err);
  }
});

// GET /lists/:id - public
router.get("/:id", async (req, res) => {
  try {
    const list = await pool.query("SELECT * FROM lists WHERE list_id = $1", [
      req.params.id,
    ]);
    // guard check
    if (!list.rows[0]) return res.status(404).json({ error: "List not found" });

    // get loc in order
    const items = await pool.query(
      `SELECT ll.list_loc_id, ll.list_loc_desc, ll.loc_id_order,
              l.loc_id, l.loc_name, l.loc_desc
              FROM list_locations ll
              JOIN locations l ON l.loc_id = ll.loc_id
              WHERE ll.list_id = $1
              ORDER BY ll.loc_id_order`,
      [req.params.id],
    );
    res.json({ ...list.rows[0], locations: items.rows });
  } catch (err) {
    return serverError(res, err);
  }
});

// PATCH /lists/:id - owner
router.patch("/:id", requireAuth, async (req, res) => {
  const body = req.body ?? {};
  // name required
  if (body.list_name !== undefined) {
    if (!validText(body.list_name)) {
      return res.status(400).json({ error: "list_name cannot be empty" });
    }
    body.list_name = body.list_name.trim();
  }

  // SET pieces for avail fields
  const { sets, params } = buildUpdate(body, LIST_EDITABLE);

  //   guard check
  if (!sets.length)
    return res.status(400).json({ error: "No valid fields to update" });
  try {
    // more guard checks
    const status = await checkOwner("list", req.params.id, req.user.user_id);

    if (denyIfNotOwner(status, res, "List")) return;

    // update if owner
    const { rows } = await pool.query(
      `UPDATE lists SET ${sets.join(", ")}
        WHERE list_id = $${params.length + 1} AND user_id = $${params.length + 2}
        RETURNING *`,
      [...params, req.params.id, req.user.user_id],
    );
    res.json(rows[0]);
  } catch (err) {
    if (err.code === "23505") {
      return res
        .status(409)
        .json({ error: "You already have a list with that name" });
    }
    return serverError(res, err);
  }
});

// DEL /lists/:id - owner only
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    // guard checks
    const status = await checkOwner("list", req.params.id, req.user.user_id);

    if (denyIfNotOwner(status, res, "List")) return;
    await pool.query("DELETE FROM lists WHERE list_id = $1 AND user_id = $2", [
      req.params.id,
      req.user.user_id,
    ]);
    res.status(204).end();
  } catch (err) {
    return serverError(res, err);
  }
});

// POST /lists/:id/locations - owner
router.post("/:id/locations", requireAuth, async (req, res) => {
  // fields from the body
  const { loc_id, list_loc_desc = null, loc_id_order = null } = req.body ?? {};
  // valid uuid check
  if (typeof loc_id !== "string" || !UUID_RE.test(loc_id)) {
    return res.status(400).json({ error: "loc_id must be a valid id" });
  }

  //position must be positive whole number
  if (loc_id_order !== null && !validOrder(loc_id_order)) {
    return res
      .status(400)
      .json({ error: "loc_id_order must be a positive whole number" });
  }
  try {
    // guard check
    const status = await checkOwner("list", req.params.id, req.user.user_id);
    if (denyIfNotOwner(status, res, "List")) return;
    // no position defaults to add at end
    const { rows } = await pool.query(
      `INSERT INTO list_locations(list_id, loc_id, list_loc_desc, loc_id_order)
            VALUES ($1, $2, $3,
                COALESCE($4::int,
                (SELECT COALESCE(MAX(loc_id_order), 0) + 1 FROM list_locations WHERE list_id = $1)))
                RETURNING *`,
      [req.params.id, loc_id, list_loc_desc, loc_id_order],
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    // err if loc is in list already or in taken position
    // say which rule was broken
    if (err.code === "23505") {
      return res.status(409).json({
        error:
          loc_id_order === null
            ? "This place is already in the list"
            : "Place already in list or position taken",
      });
    }
    // loc doesnt exist
    if (err.code === "23503") {
      return res.status(404).json({ error: "Location not found" });
    }
    return serverError(res, err);
  }
});

// PATCH /lists/:id/loc/:listLocId - owner
router.patch("/:id/locations/:listLocId", requireAuth, async (req, res) => {
  // body undefined if no JSON
  const body = req.body ?? {};

  // position needs to be positive
  if (body.loc_id_order !== undefined && !validOrder(body.loc_id_order)) {
    return res
      .status(400)
      .json({ error: "loc_id_order must be a positive whole number" });
  }

  const { sets, params } = buildUpdate(body, ITEM_EDITABLE);

  //   guard check - nothing valid
  if (!sets.length)
    return res.status(400).json({ error: "No valid fields to update" });

  try {
    // guard checks
    const status = await checkOwner("list", req.params.id, req.user.user_id);
    if (denyIfNotOwner(status, res, "List")) return;
    // iteme edited in correct list
    const { rows } = await pool.query(
      `UPDATE list_locations SET ${sets.join(", ")}
        WHERE list_loc_id = $${params.length + 1} AND list_id = $${params.length + 2}
        RETURNING *`,
      [...params, req.params.listLocId, req.params.id],
    );
    // no rows = item isnt in list
    if (!rows[0]) return res.status(404).json({ error: "List item not found" });
    res.json(rows[0]);
  } catch (err) {
    // position used by another item ugh need to fix this later
    if (err.code === "23505") {
      return res.status(409).json({ error: "That position is already taken" });
    }
    return serverError(res, err);
  }
});

// DEL /lists/:id/locations/:idlistLocId - owner
router.delete("/:id/locations/:listLocId", requireAuth, async (req, res) => {
  try {
    //  guard checks
    const status = await checkOwner("list", req.params.id, req.user.user_id);
    if (denyIfNotOwner(status, res, "List")) return;
    //    an item can't be removes throuhg wrong list
    const { rowCount } = await pool.query(
      "DELETE FROM list_locations WHERE list_loc_id = $1 AND list_id = $2",
      [req.params.listLocId, req.params.id],
    );
    // item not in list = nothing deleted
    if (rowCount === 0)
      return res.status(404).json({ error: "List item not found" });
    res.status(204).end();
  } catch (err) {
    return serverError(res, err);
  }
});

module.exports = router;
