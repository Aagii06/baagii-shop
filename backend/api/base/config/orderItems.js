// Захиалгын бараа — orders-аар дэлгүүрт хамаарна: /api/base/orderItems
const { orderItems, orders } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: orderItems,
  middleware: adminRead,
  parent: { column: "order_id", model: orders },
};
