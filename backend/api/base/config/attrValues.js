// Шинж чанарын утга — attrs-аар дэлгүүрт хамаарна: /api/base/attrValues
const { attrValues, attrs } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: attrValues,
  middleware: adminRead,
  parent: { column: "attr_id", model: attrs },
};
