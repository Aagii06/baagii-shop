// Хамтран ажиллах хүсэлт; батлах нь api/partnerRequest: /api/base/partnerRequests
const { partnerRequests } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: partnerRequests,
  middleware: adminRead,
};
