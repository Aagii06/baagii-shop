// Вэбийн санал хүсэлт; уншсан тэмдэглэх нь api/feedback: /api/base/feedbacks
const { feedbacks } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: feedbacks,
  middleware: adminRead,
};
