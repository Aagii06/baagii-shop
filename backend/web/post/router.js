const router = require("express").Router();
const { recordStoreVisit } = require("../../helper/storeVisitHelper");
const { products, categories, op, sequelize } = require("../../models");
const { productInclude, variantOrder, toWebPost, findProduct } = require("../../helper/productHelper");
const { ok, fail, handle } = require("../../helper/helper");

// Нийтэлсэн (is_active) бараа. ?categoryId=&search=&page=&limit=
router.get(
  "/",
  handle("postList", async (req, res) => {
    const { categoryId, search } = req.query;
    const limit = Math.min(Number(req.query.limit) || 1000, 1000);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const where = { shop_id: req.shopId, status: "active", is_active: true };
    if (categoryId) where.category_id = Number(categoryId);
    if (search?.trim()) where.name = { [op.like]: `%${search.trim()}%` };
    const { rows, count } = await products.findAndCountAll({
      where,
      include: productInclude,
      distinct: true,
      limit,
      offset: (page - 1) * limit,
      // Сүүлд зассан/нэмсэн бараа эхэндээ
      order: [[sequelize.fn("COALESCE", sequelize.col("products.updated_at"), sequelize.col("products.created_at")), "desc"], ["id", "desc"], ...variantOrder],
    });
    return ok(res, { rows: rows.map((p) => toWebPost(p)), count, summary: [] });
  }),
);

router.get(
  "/:id",
  handle("postShow", async (req, res) => {
    const product = await findProduct({ id: req.params.id, shop_id: req.shopId, is_active: true });
    if (!product) return fail(res, "Бараа олдсонгүй");
    // Дэлгүүрийн хандалт; сагсанд шууд нэмэхэд (?track=0) тоолохгүй
    if (req.query.track !== "0") recordStoreVisit(req, product.store_id, "product", product.id);
    return ok(res, toWebPost(product, true));
  }),
);

module.exports = router;
