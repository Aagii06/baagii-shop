const router = require("express").Router();
const controller = require("./controller");

router.post("/upload", controller.upload);

module.exports = router;
