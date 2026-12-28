// Вэбийн сагс: /api/base/carts
const { carts } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: carts,
  middleware: adminRead,
};
