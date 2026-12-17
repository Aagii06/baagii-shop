const router = require("express").Router();
const controller = require("./controller");

router.get("/addressTypes", controller.addressTypes);
router.get("/cities", controller.cities);
router.get("/districts", controller.districts);
router.get("/subDistricts", controller.subDistricts);

module.exports = router;
