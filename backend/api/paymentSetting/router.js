const router = require("express").Router();
const { body } = require("express-validator");
const { MAX_SHOP_BANKS, accountsOf } = require("../../helper/shopBankHelper");
const { isAdmin } = require("../../middleware/auth");
const { byAndAt } = require("../../middleware/timeStamp");
const { validate } = require("../../utils/validationHelper");
const controller = require("./controller");

const saveValidation = validate([
  body("bank.enabled").isBoolean(),
  body("qpay.enabled").isBoolean(),
  body("qpay.sandbox").isBoolean(),
  body("delivery.enabled").optional().isBoolean(),
  body("delivery.fee")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Хүргэлтийн үнэ 0-ээс багагүй бүхэл тоо байна"),
  body("bank")
    .custom((b) => accountsOf(b).length <= MAX_SHOP_BANKS)
    .withMessage(`Данс ${MAX_SHOP_BANKS} хүртэл байна`),
  body("bank")
    .custom((b) =>
      accountsOf(b).every(
        (a) => a.bankName && a.accountName && a.accountNumber,
      ),
    )
    .withMessage(
      "Данс бүрт банк, дансны дугаар, хүлээн авагчийн нэрийг оруулна уу",
    ),
  body("bank")
    .custom((b) =>
      accountsOf(b).every((a) => /^(MN\d{18}|\d{6,20})$/.test(a.accountNumber)),
    )
    .withMessage("Дансны дугаар буруу байна"),
  body("bank")
    .custom((b) => !b.enabled || accountsOf(b).length > 0)
    .withMessage("Дор хаяж нэг данс оруулна уу"),
]);

router.get("/delivery", controller.showDelivery);

router.use(isAdmin);

router.get("/", controller.show);
router.put("/", saveValidation, byAndAt, controller.save);

module.exports = router;
