const jwt = require("jsonwebtoken");

module.exports = function optionalAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (token) {
    try {
      req.user = { user_id: jwt.verify(token, process.env.JWT_SECRET).user_id };
    } catch {
      // bad/expired token = guest = ignore
    }
  }
  next();
};
