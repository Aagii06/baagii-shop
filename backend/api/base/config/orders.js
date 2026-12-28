// Захиалга; төлөв солих нь api/order (үлдэгдэл, тооцоо): /api/base/orders
const { orders } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: orders,
  middleware: adminRead,
};
