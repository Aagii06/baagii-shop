// Нүүр хуудасны сэтгэгдэл: /api/base/testimonials (api/testimonial-тай ижил шалгалт)
const { body } = require("express-validator");
const { testimonials } = require("../../../models");
const { adminAll } = require("../access");

const fields = [
  body("quote").trim().notEmpty().withMessage("Сэтгэгдлийн текст оруулна уу"),
  body("name").trim().notEmpty().withMessage("Нэр оруулна уу"),
  body("rating")
    .optional({ nullable: true })
    .isInt({ min: 1, max: 5 })
    .withMessage("Үнэлгээ 1-5 байна"),
];

module.exports = {
  model: testimonials,
  middleware: adminAll,
  validation: { create: fields, update: fields },
};
