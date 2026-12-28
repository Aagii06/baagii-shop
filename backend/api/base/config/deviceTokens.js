// Push мэдэгдлийн төхөөрөмж: /api/base/deviceTokens
const { deviceTokens } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: deviceTokens,
  middleware: adminRead,
  hidden: ["token"],
};
