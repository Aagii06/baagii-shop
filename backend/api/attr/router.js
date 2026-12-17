const router = require("express").Router();
const { body } = require("express-validator");
const { list } = require("../../middleware/base");
const { isAdmin } = require("../../middleware/auth");
const { byAndAt } = require("../../middleware/timeStamp");
const { validate } = require("../../utils/validationHelper");
const controller = require("./controller");

const saveValidation = validate([
  body("name").trim().notEmpty().withMessage("Нэр оруулна уу"),
]);

// Унших нь борлуулагчийн барааны маягтад хэрэгтэй; өөрчлөх нь зөвхөн ADMIN
router
  .route("/")
  .get(list, controller.list)
  .post(isAdmin, saveValidation, byAndAt, controller.create);
router
  .route("/:id")
  .get(controller.show)
  .put(isAdmin, saveValidation, byAndAt, controller.update)
  .delete(isAdmin, byAndAt, controller.destroy);

module.exports = router;
