const {
  recordSearch,
  popularSearches,
} = require("../../helper/searchLogHelper");
const { ok, handle } = require("../../helper/helper");

// POST /web/search { q, results } — вэб/апп хайлтын үр дүнг ачаалсны дараа нэг удаа дуудна
module.exports.record = handle("searchRecord", async (req, res) => {
  recordSearch(req, req.body?.q, req.body?.results);
  return ok(res);
});

// GET /web/search/popular — хайлтын талбарын "Түгээмэл хайлт" (үгсийн жагсаалт)
module.exports.popular = handle("searchPopular", async (req, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 8, 1), 20);
  return ok(res, await popularSearches(req.shopId, limit));
});
