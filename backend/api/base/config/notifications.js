// Мэдэгдэл: /api/base/notifications
const { notifications } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: notifications,
  middleware: adminRead,
};
