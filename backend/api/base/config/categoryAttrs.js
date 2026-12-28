// Ангиллын шинж чанар — categories-аар дэлгүүрт хамаарна: /api/base/categoryAttrs
const { categoryAttrs, categories } = require("../../../models");
const { adminRead } = require("../access");

module.exports = {
  model: categoryAttrs,
  middleware: adminRead,
  parent: { column: "category_id", model: categories },
};
