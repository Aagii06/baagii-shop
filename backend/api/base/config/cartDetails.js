// Сагсны мөр — carts-аар дэлгүүрт хамаарна: /api/base/cartDetails
const { cartDetails, carts } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: cartDetails,
  middleware: adminRead,
  parent: { column: "cart_id", model: carts },
};
