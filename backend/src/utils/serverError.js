function serverError(res, err, message = "Server error") {
  console.error(err);
  return res.status(500).json({ error: message });
}

module.exports = serverError;
