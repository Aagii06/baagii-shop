// Барааны хувилбар — products-аар дэлгүүрт хамаарна: /api/base/productVariants
const { productVariants, products } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: productVariants,
  middleware: adminRead,
  parent: { column: "product_id", model: products },
};
