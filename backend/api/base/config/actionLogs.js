// Үйлдлийн түүх: /api/base/actionLogs
const { actionLogs } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: actionLogs,
  middleware: adminRead,
};
