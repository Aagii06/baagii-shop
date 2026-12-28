// Ерөнхий CRUD: /api/base/:target — хүснэгт бүрийн тохиргоо ./config/ дотор
const router = require("express").Router();
const controller = require("./controller");
const baseList = require("../../middleware/base").list;
const baseShow = require("../../middleware/base").show;
const { byAndAt } = require("../../middleware/timeStamp");
const config = require("./config");

router
  .route("/:target/lookup")
  .get(config.resolve, baseList, config.middleware("lookup"), controller.list);

router
  .route("/:target")
  .get(config.resolve, baseList, config.middleware("list"), controller.list)
  .post(
    config.resolve,
    config.validate("create"),
    config.middleware("create"),
    byAndAt,
    controller.create,
  )
  // Олноор устгах: body { ids: [1, 2] }
  .delete(
    config.resolve,
    config.validate("destroy"),
    config.middleware("destroy"),
    byAndAt,
    controller.destroy,
  );

router
  .route("/:target/:id")
  .get(config.resolve, baseShow, config.middleware("show"), controller.show)
  .put(
    config.resolve,
    config.validate("update"),
    config.middleware("update"),
    byAndAt,
    controller.update,
  );

module.exports = router;
