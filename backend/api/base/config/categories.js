// Ангилал; бичих нь api/category (order_number дугаарлана): /api/base/categories
const { categories } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: categories,
  middleware: adminRead,
};
