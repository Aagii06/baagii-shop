const { protectWeb, requireCustomer } = require("../middleware/auth");

const Router = require("express").Router();

// Каталог, хаягийн жагсаалт нээлттэй; сагс зочны токеноор, захиалга утсаар нэвтэрсэн байхад
Router.use("/auth", require("./auth/router"));
Router.use("/category", require("./category/router"));
Router.use("/store", require("./store/router"));
Router.use("/post", require("./post/router"));
// Хайлтын үг бүртгэх, "Түгээмэл хайлт"
Router.use("/search", require("./search/router"));
Router.use("/customerAddress", require("./customerAddress/router"));
Router.use("/blog", require("./blog/router"));
Router.use("/testimonial", require("./testimonial/router"));
Router.use("/payment", require("./payment/router"));
// "Бидэнд бичнэ үү" маягт — нэвтрэхгүйгээр
Router.use("/feedback", require("./feedback/router"));
Router.use("/cart", protectWeb, require("./cart/router"));
Router.use("/order", protectWeb, requireCustomer, require("./order/router"));
// Худалдан авагчийн мэдэгдэл, апп-ын push токен
Router.use(
  "/notification",
  protectWeb,
  requireCustomer,
  require("./notification/router"),
);

module.exports = Router;
