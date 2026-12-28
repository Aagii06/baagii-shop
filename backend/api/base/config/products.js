// Бараа; бичих нь api/product (хувилбар, үлдэгдэл): /api/base/products
const { products } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: products,
  middleware: adminRead,
};
