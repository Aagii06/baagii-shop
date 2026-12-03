const { ok, handle } = require("../../helper/helper");
const ga = require("../../helper/gaHelper");

// GET /analytics?range=today|yesterday|week|month
module.exports.overview = handle("analyticsOverview", async (req, res) => {
  const range = ga.RANGES[req.query.range] ? req.query.range : "today";
  return ok(res, await ga.overview(req.shopId, range));
});
