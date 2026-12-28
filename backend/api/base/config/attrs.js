// Барааны шинж чанар; бичих нь api/attr (утгуудтай нь хамт): /api/base/attrs
const { attrs } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: attrs,
  middleware: adminRead,
};
