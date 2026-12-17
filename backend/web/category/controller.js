const { buildTree } = require("../../helper/categoryHelper");
const { ok, handle } = require("../../helper/helper");

module.exports.tree = handle("categoryTree", async (req, res) =>
  ok(res, await buildTree(req.shopId)),
);
