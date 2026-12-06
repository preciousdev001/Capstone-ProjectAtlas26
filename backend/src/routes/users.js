const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { pool } = require("../db/db");
const { uuidParam } = require("../middleware/validateUuid");
const optionalAuth = require("../middleware/optionalAuth");
const serverError = require("../utils/serverError");
const requireAuth = require("../middleware/auth");

const router = express.Router();

// bad id gets 404 before any query
router.param("id", uuidParam);

//if email doesnt exit - hacker can time reesponses and discover which emails are registered - dummy has events out timing

const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

//POST/users - register
router.post("/", async (req, res) => {
  const {
    user_name,
    password,
    user_is_business = false,
    user_prof_img = null,
  } = req.body;
  //make sure lowercase so its no duplicate accounts bc of casing
  const user_email =
    typeof req.body.user_email === "string"
      ? req.body.user_email.trim().toLowerCase()
      : "";

  const cleanUserName = typeof user_name === "string" ? user_name.trim() : "";
  // validation check if they fit the requirements
  if (!cleanUserName || !user_email || !password) {
    return res
      .status(400)
      .json({ error: "user_name, user_email and password are required" });
  }

  if (!EMAIL_RE.test(user_email)) {
    return res.status(400).json({ error: "Invalid email address" });
  }

  if (typeof password !== "string" || password.length < 8) {
    return res
      .status(400)
      .json({ error: "Password must be at least 8 characters" });
  }

  if (typeof user_is_business !== "boolean") {
    return res
      .status(400)
      .json({ error: "user_is_business must be true or false" });
  }

  try {
    //10-12 typical hash range for pass
    const hash = await bcrypt.hash(password, 10);

    //keeps hash out of response
    const { rows } = await pool.query(
      `INSERT INTO users (user_name, user_email, user_password, user_is_business, user_prof_img) 
        VALUES ($1, $2, $3, $4, $5)
        RETURNING user_id, user_name, user_email, user_is_business, user_prof_img`,
      //check if user pass is correct in that case
      [user_name.trim(), user_email, hash, user_is_business, user_prof_img],
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    // postgres UNIQUE violation
    if (err.code === "23505") {
      return res.status(409).json({ error: "Username or email already taken" });
    }
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

//POST /users/login
router.post("/login", async (req, res) => {
  const user_email =
    typeof req.body.user_email === "string"
      ? req.body.user_email.trim().toLowerCase()
      : "";

  const { password } = req.body;

  if (!user_email || typeof password !== "string") {
    return res
      .status(400)
      .json({ error: "user_email and password are required" });
  }

  try {
    const { rows } = await pool.query(
      `SELECT user_id, user_password FROM users WHERE user_email = $1`,
      [user_email],
    );

    const user = rows[0];

    //safety check runs bcrypt, real or dummy hash
    const ok = await bcrypt.compare(
      password,
      user ? user.user_password : DUMMY_HASH,
    );

    //error msg if fail, w/o mentioning what the cause is for potential hacker
    if (!user || !ok)
      return res.status(401).json({ error: "Invalid email or password" });

    // token holds user_id only, signature proves nonaltered but anyone can access jwt
    const token = jwt.sign({ user_id: user.user_id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });
    res.json({ token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// user info for all to see except email and pass
const PUBLIC_COLS = "user_id, user_name, user_is_business, user_prof_img";

// GET /users?q=term - search user by username - public
router.get("/", async (req, res) => {
  // arrays = plain strings only
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (!q)
    return res
      .status(400)
      .json({ error: "Query q is required to search for users" });
  //   pagination
  const limit = Math.min(parseInt(req.query.limit, 10) || 20, 50);
  const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
  try {
    const { rows } = await pool.query(
      `SELECT ${PUBLIC_COLS} FROM users
        WHERE user_name ILIKE $1
        ORDER BY user_name
        LIMIT $2 OFFSET $3`,
      [`%${q}%`, limit, offset],
    );
    res.json(rows);
  } catch (err) {
    return serverError(res, err);
  }
});

// GET /users/:id - public and optionalAuth for owner
router.get("/:id", optionalAuth, async (req, res) => {
  const isSelf = req.user?.user_id === req.params.id;
  //   own prof shows own email
  const cols = isSelf ? `${PUBLIC_COLS}, user_email` : PUBLIC_COLS;
  try {
    const { rows } = await pool.query(
      `SELECT ${cols} FROM users WHERE user_id = $1`,
      [req.params.id],
    );

    // guard check no row = no users
    if (!rows[0]) return res.status(404).json({ error: "User not found" });
    res.json(rows[0]);
  } catch (err) {
    return serverError(res, err);
  }
});

// PATCH /users/:id - update own profile
router.patch("/:id", requireAuth, async (req, res) => {
  // make sure its own acct
  if (req.user.user_id !== req.params.id) {
    return res
      .status(403)
      .json({ error: "You can only edit your own account" });
  }
  // body undefined
  const body = req.body ?? {};

  const sets = [];
  const params = [];

  const add = (col, value) => {
    params.push(value);
    sets.push(`${col} = $${params.length}`);
  };

  //   guard check for username
  if (body.user_name !== undefined) {
    if (
      typeof body.user_name !== "string" ||
      !body.user_name.trim() ||
      body.user_name.trim().length > 50
    ) {
      return res
        .status(400)
        .json({ error: "user_name must be 1-50 characters" });
    }
    add("user_name", body.user_name.trim());
  }
  // email: same normalization and format check as register - efficiency fix later
  if (body.user_email !== undefined) {
    const email =
      typeof body.user_email === "string"
        ? body.user_email.trim().toLowerCase()
        : "";
    if (!EMAIL_RE.test(email))
      return res.status(400).json({ error: "Invalid email address" });
    add("user_email", email);
  }

  //   bus = boolean
  if (body.user_is_business !== undefined) {
    if (typeof body.user_is_business !== "boolean") {
      return res
        .status(400)
        .json({ error: "user_is_business must be true or false" });
    }
    add("user_is_business", body.user_is_business);
  }
  //   guard check for prof img
  if (body.user_prof_img !== undefined) {
    if (body.user_prof_img !== null && typeof body.user_prof_img !== "string") {
      return res
        .status(400)
        .json({ error: "user_prof_img must be a string or null" });
    }
    add("user_prof_img", body.user_prof_img);
  }
  //   pass change = new and old pass needed - new
  const changingPassword = body.password !== undefined;
  if (changingPassword) {
    // guard checks and requirements
    if (typeof body.password !== "string" || body.password.length < 8) {
      return res
        .status(400)
        .json({ error: "Password must be at least 8 characters" });
    }
    if (typeof body.current_password !== "string") {
      return res.status(400).json({
        error: "current_password is required to change your password",
      });
    }
    if (!sets.length && !changingPassword) {
      return res.status(400).json({ error: "No valid fields to update" });
    }
    try {
      if (changingPassword) {
        const found = await pool.query(
          "SELECT user_password FROM users WHERE user_id = $1",
          [req.user.user_id],
        );
        // token for a deleted user - edge case
        if (!found.rows[0])
          return res.status(404).json({ error: "User not found" });

        const ok = await bcrypt.compare(
          body.current_password,
          found.rows[0].user_password,
        );

        if (!ok)
          return res
            .status(403)
            .json({ error: "Current password is incorrect" });
        add("user_password", await bcrypt.hash(body.password, 10));
      }
      const { rows } = await pool.query(
        `UPDATE users SET ${sets.join(", ")} WHERE user_id = $${params.length + 1}
       RETURNING user_id, user_name, user_email, user_is_business, user_prof_img`,
        [...params, req.user.user_id],
      );

      //   guard checks
      if (!rows[0]) return res.status(404).json({ error: "User not found" });

      res.json(rows[0]);
    } catch (err) {
      // UNIQUE error: username or email taken
      if (err.code === "23505") {
        return res
          .status(409)
          .json({ error: "Username or email already taken" });
      }
      return serverError(res, err);
    }
  }
});

// DELETE /users/:id - delete account
router.delete("/:id", requireAuth, async (req, res) => {
  // guard check owner only
  if (req.user.user_id !== req.params.id) {
    return res
      .status(403)
      .json({ error: "You can only delete your own account" });
  }

  const { password } = req.body ?? {};
  // guard check
  if (typeof password !== "string") {
    return res
      .status(400)
      .json({ error: "password is required to delete your account" });
  }

  try {
    const found = await pool.query(
      "SELECT user_password FROM users WHERE user_id = $1",
      [req.user.user_id],
    );

    // guard check for user
    if (!found.rows[0])
      return res.status(404).json({ error: "User not found" });

    // pass verification
    const ok = await bcrypt.compare(password, found.rows[0].user_password);

    // guard check
    if (!ok) return res.status(403).json({ error: "Password is incorrect" });
    // cascades delete lists and reviews, and created by = null
    await pool.query("DELETE FROM users WHERE user_id = $1", [
      req.user.user_id,
    ]);
    res.status(204).end();
  } catch (err) {
    return serverError(res, err);
  }
});

module.exports = router;
