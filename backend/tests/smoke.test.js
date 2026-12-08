require("dotenv").config();
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
// make sure its only test database
if (!process.env.DATABASE_URL || !/test/.test(process.env.DATABASE_URL)) {
  throw new Error(
    "Set TEST_DATABASE_URL to a database whose name contains 'test'",
  );
}

const request = require("supertest");
const app = require("../src/server");
const { pool } = require("../src/db/db");

const auth = (token) => ({ Authorization: `Bearer ${token}` });

async function signUp(name) {
  const creds = { user_email: `${name}@example.com`, password: "password123" };
  const reg = await request(app)
    .post("/users")
    .send({ user_name: name, ...creds });
  const login = await request(app).post("/users/login").send(creds);
  return { reg, token: login.body.token };
}

let a, b, locId, reviewId, listId;

// make sure clean empty start for tests
beforeAll(async () => {
  await pool.query("TRUNCATE users, locations, tags CASCADE");
});

// close the pool so jest can exit
afterAll(async () => {
  await pool.end();
});

describe("health and auth", () => {
  test("health check reaches the database", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
  });

  test("register returns the user without the password hash", async () => {
    a = await signUp("usera");
    expect(a.reg.status).toBe(201);
    expect(a.reg.body.user_id).toBeDefined();
    expect(a.reg.body.user_password).toBeUndefined();
    b = await signUp("userb");
  });

  test("duplicate email is 409", async () => {
    const res = await request(app).post("/users").send({
      user_name: "other",
      user_email: "usera@example.com",
      password: "password123",
    });
    expect(res.status).toBe(409);
  });

  test("wrong password is 401 with no token", async () => {
    const res = await request(app)
      .post("/users/login")
      .send({ user_email: "usera@example.com", password: "wrong-password" });
    expect(res.status).toBe(401);
    expect(res.body.token).toBeUndefined();
  });

  test("auth guard: /me needs a valid token", async () => {
    // none
    expect((await request(app).get("/me")).status).toBe(401);
    // bad token
    expect((await request(app).get("/me").set(auth("garbage"))).status).toBe(
      401,
    );

    // real token
    const ok = await request(app).get("/me").set(auth(a.token));
    expect(ok.status).toBe(200);
    expect(ok.body.user_id).toBe(a.reg.body.user_id);
  });

  test("profile hides email from guests, shows it to the owner", async () => {
    const id = a.reg.body.user_id;
    const guest = await request(app).get(`/users/${id}`);
    expect(guest.status).toBe(200);
    expect(guest.body.user_email).toBeUndefined();
    const owner = await request(app).get(`/users/${id}`).set(auth(a.token));
    expect(owner.body.user_email).toBe("usera@example.com");
  });

  test("wrong current password is 403 (401 would log the user out)", async () => {
    const res = await request(app)
      .patch(`/users/${a.reg.body.user_id}`)
      .set(auth(a.token))
      .send({
        password: "newpassword123",
        current_password: "not-my-password",
      });
    expect(res.status).toBe(403);
  });
});

describe("locations", () => {
  test("creating a place needs login", async () => {
    const res = await request(app).post("/locations").send({ loc_name: "x" });
    expect(res.status).toBe(401);
  });

  test("create cleans tags and returns the place", async () => {
    const res = await request(app)
      .post("/locations")
      .set(auth(a.token))
      .send({
        loc_name: "Test Cafe",
        loc_address: "123 Main St",
        loc_coordinates_lat: 34.05,
        loc_coordinates_long: -118.24,
        tags: ["Coffee", " Study spot "],
      });
    expect(res.status).toBe(201);
    //cleaned up
    expect(res.body.tags).toEqual(["coffee", "study spot"]);
    locId = res.body.loc_id;
  });

  test("invalid coordinates are 400", async () => {
    const res = await request(app).post("/locations").set(auth(a.token)).send({
      loc_name: "Bad",
      loc_address: "x",
      loc_coordinates_lat: 200,
      loc_coordinates_long: 0,
    });
    expect(res.status).toBe(400);
  });

  test("tag search finds it, gibberish finds nothing", async () => {
    const hit = await request(app).get("/locations?tag=coffee");
    expect(hit.body.map((p) => p.loc_id)).toContain(locId);
    const miss = await request(app).get("/locations?q=zzzzqqqq");
    expect(miss.body).toEqual([]);
  });

  test("malformed id is 404", async () => {
    expect((await request(app).get("/locations/abc")).status).toBe(404);
  });

  test("non-owner cannot edit or delete (403)", async () => {
    const patch = await request(app)
      .patch(`/locations/${locId}`)
      .set(auth(b.token))
      .send({ loc_name: "Hacked" });
    expect(patch.status).toBe(403);
    const del = await request(app)
      .delete(`/locations/${locId}`)
      .set(auth(b.token));
    expect(del.status).toBe(403);
  });

  test("owner can edit", async () => {
    const res = await request(app)
      .patch(`/locations/${locId}`)
      .set(auth(a.token))
      .send({ loc_name: "Renamed Cafe" });
    expect(res.status).toBe(200);
    expect(res.body.loc_name).toBe("Renamed Cafe");
  });
});

describe("reviews", () => {
  // reusable review body
  const review = { rev_title: "Nice", rev_desc: "Good spot", rev_rating: 4.5 };

  test("creator cannot review own place (403)", async () => {
    const res = await request(app)
      .post(`/locations/${locId}/reviews`)
      .set(auth(a.token))
      .send(review);
    expect(res.status).toBe(403);
  });

  test("another user reviews once (201), then cooldown (409)", async () => {
    const first = await request(app)
      .post(`/locations/${locId}/reviews`)
      .set(auth(b.token))
      .send(review);
    expect(first.status).toBe(201);
    reviewId = first.body.rev_id;
    const second = await request(app)
      .post(`/locations/${locId}/reviews`)
      .set(auth(b.token))
      .send(review);
    expect(second.status).toBe(409);
  });

  test("rating out of range is 400", async () => {
    const res = await request(app)
      .post(`/locations/${locId}/reviews`)
      .set(auth(a.token))
      .send({ ...review, rev_rating: 9 });
    expect(res.status).toBe(400);
  });

  test("reviews list includes the reviewer's name", async () => {
    const res = await request(app).get(`/locations/${locId}/reviews`);
    expect(res.status).toBe(200);
    expect(res.body[0].user_name).toBe("userb");
  });

  test("non authors can't edit or delete a review, only owner can edit", async () => {
    const patch = await request(app)
      .patch(`/reviews/${reviewId}`)
      .set(auth(a.token))
      .send({ rev_title: "Hijack" });
    expect(patch.status).toBe(403);
    const del = await request(app)
      .delete(`/reviews/${reviewId}`)
      .set(auth(a.token));
    expect(del.status).toBe(403);
    const own = await request(app)
      .patch(`/reviews/${reviewId}`)
      .set(auth(b.token))
      .send({ rev_title: "Updated" });
    expect(own.status).toBe(200);
  });

  test("author can delete their own review (204), then it's gone", async () => {
    const del = await request(app)
      .delete(`/reviews/${reviewId}`)
      .set(auth(b.token));
    expect(del.status).toBe(204);

    // no longer in list and show it
    const list = await request(app).get(`/locations/${locId}/reviews`);
    expect(list.body.map((r) => r.rev_id)).not.toContain(reviewId);

    // deleting it again is 404
    const again = await request(app)
      .delete(`/reviews/${reviewId}`)
      .set(auth(b.token));
    expect(again.status).toBe(404);
  });
});

describe("lists", () => {
  test("create a list; duplicate name (any casing) is 409", async () => {
    const res = await request(app)
      .post("/lists")
      .set(auth(a.token))
      .send({ list_name: "Favorites" });
    expect(res.status).toBe(201);
    listId = res.body.list_id;
    const dup = await request(app)
      .post("/lists")
      .set(auth(a.token))
      .send({ list_name: "FAVORITES" });
    expect(dup.status).toBe(409);
  });

  test("add a place once (201), again is 409", async () => {
    const first = await request(app)
      .post(`/lists/${listId}/locations`)
      .set(auth(a.token))
      .send({ loc_id: locId });
    expect(first.status).toBe(201);
    const again = await request(app)
      .post(`/lists/${listId}/locations`)
      .set(auth(a.token))
      .send({ loc_id: locId });
    expect(again.status).toBe(409);
  });

  test("list detail shows its places, readable by guests", async () => {
    const res = await request(app).get(`/lists/${listId}`);
    expect(res.status).toBe(200);
    expect(res.body.locations).toHaveLength(1);
    expect(res.body.locations[0].loc_id).toBe(locId);
  });

  test("another user cannot add to or delete the list (403)", async () => {
    const add = await request(app)
      .post(`/lists/${listId}/locations`)
      .set(auth(b.token))
      .send({ loc_id: locId });
    expect(add.status).toBe(403);
    const del = await request(app)
      .delete(`/lists/${listId}`)
      .set(auth(b.token));
    expect(del.status).toBe(403);
  });

  test("filtering lists by owner works", async () => {
    const res = await request(app).get(`/lists?user_id=${a.reg.body.user_id}`);
    expect(res.body.map((l) => l.list_id)).toContain(listId);
  });
});

describe("cleanup behavior", () => {
  test("deleting a place removes it from lists and then returns 404", async () => {
    const del = await request(app)
      .delete(`/locations/${locId}`)
      .set(auth(a.token));
    expect(del.status).toBe(204);
    expect((await request(app).get(`/locations/${locId}`)).status).toBe(404);
    // cascade removed the list entry too
    const list = await request(app).get(`/lists/${listId}`);
    expect(list.body.locations).toHaveLength(0);
  });

  test("deleting an account needs the right password", async () => {
    const id = b.reg.body.user_id;
    const bad = await request(app)
      .delete(`/users/${id}`)
      .set(auth(b.token))
      .send({ password: "wrong" });
    expect(bad.status).toBe(403);
    const ok = await request(app)
      .delete(`/users/${id}`)
      .set(auth(b.token))
      .send({ password: "password123" });
    expect(ok.status).toBe(204);
  });
});
