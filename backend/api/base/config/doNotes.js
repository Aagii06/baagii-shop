// Хүргэлтийн бэлэн тэмдэглэл: /api/base/doNotes. Харах нь бүх нэвтэрсэн хэрэглэгч,
// өөрчлөх нь зөвхөн ADMIN.
const { body } = require("express-validator");
const { doNotes } = require("../../../models");
const { isAdmin } = require("../../../middleware/auth");

const allow = (req, res, next) => next();

const fields = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage("Нэр оруулна уу")
    .isLength({ max: 255 })
    .withMessage("Нэр 255 тэмдэгтээс урт байж болохгүй"),
  body("description")
    .optional({ nullable: true })
    .isLength({ max: 255 })
    .withMessage("Тайлбар 255 тэмдэгтээс урт байж болохгүй"),
];

module.exports = {
  model: doNotes,
  middleware: {
    list: allow,
    lookup: allow,
    show: allow,
    create: isAdmin,
    update: isAdmin,
    destroy: isAdmin,
  },
  validation: { create: fields, update: fields },
};
