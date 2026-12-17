const crypto = require("crypto");
const dns = require("dns").promises;
const {
  customers,
  partnerRequests,
  users,
  sequelize,
} = require("../../models");
const { partnerStatuses, roles } = require("../../config/constants");
const { Op } = require("sequelize");
const {
  signWeb,
  signPhoneProof,
  readPhoneProof,
} = require("../../middleware/auth");
const { sendPhoneOtp, verifyPhoneOtp } = require("../../helper/otpHelper");
const { mergeGuestCart } = require("../../helper/cartHelper");
const { notify } = require("../../helper/notificationHelper");
const { ok, fail, handle, now, phoneDigits } = require("../../helper/helper");
const { sendCodeMail } = require("../../helper/mailHelper");

// Анх бүртгүүлсэн худалдан авагчийн нэр (web/src/store/authStore.ts DEFAULT_PROFILE_NAME)
const DEFAULT_NAME = "Зочин";

const toCustomer = (customer) => ({
  id: customer.id,
  phone: customer.phone,
  name: customer.name,
  email: customer.email ?? null,
});

module.exports.loginGuest = handle("loginGuest", async (req, res) => {
  const guestId = crypto.randomUUID();
  return ok(res, { token: signWeb({ shopId: req.shopId, guestId }), guestId });
});

// Зочны токенд `{}`, утсаар нэвтэрсэн бол `{ customer, isStaff }`.
// isStaff — энэ утсаар админ эсвэл дэлгүүрийн (shopper) хэрэглэгч бүртгэлтэй эсэх;
// апп зөвхөн тэр үед "Админ хэсэг рүү орох"-ыг харуулна.
module.exports.getUserData = handle("getUserData", async (req, res) => {
  const { customerId } = req.session;
  if (!customerId) return ok(res, {});
  const customer = await customers.findOne({
    where: { id: customerId, shop_id: req.shopId, status: "active" },
  });
  if (!customer) return ok(res, {});
  const isStaff =
    (await users.count({
      where: {
        shop_id: req.shopId,
        phone: customer.phone,
        status: "active",
        role: { [Op.in]: [roles.admin, roles.shopper] },
      },
    })) > 0;
  return ok(res, { customer: toCustomer(customer), isStaff });
});

module.exports.sendOtp = handle("sendOtp", async (req, res) => {
  const result = await sendPhoneOtp(req.shopId, phoneDigits(req.body.phone));
  return res.status(200).json({ ...result, data: null });
});

module.exports.verifyOtp = handle("verifyOtp", async (req, res) => {
  const phone = phoneDigits(req.body.phone);
  const result = await verifyPhoneOtp(req.shopId, phone, req.body.code);
  if (!result.success) return fail(res, result.message);

  const { guestId } = req.session;
  const t = await sequelize.transaction();
  try {
    const at = now();
    let customer = await customers.findOne({
      where: { shop_id: req.shopId, phone, status: "active" },
      transaction: t,
    });
    if (!customer)
      customer = await customers.create(
        {
          shop_id: req.shopId,
          phone,
          name: DEFAULT_NAME,
          status: "active",
          created_at: at,
        },
        { transaction: t },
      );
    await mergeGuestCart(req.shopId, guestId, customer.id, t);
    await t.commit();
    return ok(res, {
      token: signWeb({ shopId: req.shopId, guestId, customerId: customer.id }),
      customer: toCustomer(customer),
    });
  } catch (error) {
    await t.rollback();
    throw error;
  }
});

module.exports.updateMe = handle("updateMe", async (req, res) => {
  const customer = await customers.findOne({
    where: {
      id: req.session.customerId,
      shop_id: req.shopId,
      status: "active",
    },
  });
  if (!customer) return fail(res, "Хэрэглэгч олдсонгүй");
  await customer.update({
    name: req.body.name.trim(),
    updated_by: customer.id,
    updated_at: now(),
  });
  return ok(res, toCustomer(customer));
});

// Профайлын имэйлийг кодоор баталгаажуулна; код phoneOtps-д имэйл хаягаар нь хадгалагдана
const EMAIL_OTP = "customerEmail";
const emailOf = (value) => value?.trim().toLowerCase() || null;
// Домэйн нь имэйл хүлээн авдаг эсэх (MX бичлэг). "gmial.com" мэтийн үсгийн алдааг барина.
// Хайрцаг өөрөө байгаа эсэхийг урьдчилан мэдэх боломжгүй. DNS гацвал (timeout г.м.) саадгүй үлдээнэ.
const emailDomainOk = async (email) => {
  const domain = email.split("@")[1];
  try {
    const mx = await Promise.race([
      dns.resolveMx(domain),
      new Promise((_, reject) =>
        setTimeout(
          () =>
            reject(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })),
          4000,
        ),
      ),
    ]);
    return mx.length > 0;
  } catch (error) {
    return !["ENOTFOUND", "ENODATA"].includes(error.code);
  }
};
const findCustomer = (req) =>
  customers.findOne({
    where: {
      id: req.session.customerId,
      shop_id: req.shopId,
      status: "active",
    },
  });

// { email } — тэр имэйл рүү код илгээнэ; changeEmail-д code-оор баталгаажуулна
module.exports.sendEmailOtp = handle("sendEmailOtp", async (req, res) => {
  const customer = await findCustomer(req);
  if (!customer) return fail(res, "Хэрэглэгч олдсонгүй");
  const email = emailOf(req.body.email);
  if (email === emailOf(customer.email))
    return fail(res, "Энэ таны одоогийн имэйл байна");
  if (!(await emailDomainOk(email)))
    return fail(res, "Имэйл хаяг буруу байна. Шалгаад дахин оруулна уу");
  // Имэйл тохируулаагүй бол dev-д код консолд хэвлэгдэнэ
  const mailReady = Boolean(
    process.env.MAIL_USER_NAME && process.env.MAIL_USER_PASS,
  );
  if (!mailReady && process.env.NODE_ENV === "production")
    return fail(res, "Имэйл илгээх тохиргоо хийгдээгүй байна");
  const send = mailReady
    ? (code) =>
        sendCodeMail(req.shopId, email, {
          title: "Имэйл баталгаажуулах код",
          intro:
            "Таны профайлд имэйл хаяг нэмэх хүсэлт ирлээ. Доорх кодыг оруулж баталгаажуулна уу.",
          code,
        })
    : null;
  const result = await sendPhoneOtp(req.shopId, email, EMAIL_OTP, send);
  return res.status(200).json({ ...result, data: null });
});

// { email, code } — код зөв бол имэйлийг хадгална
module.exports.changeEmail = handle("changeEmail", async (req, res) => {
  const customer = await findCustomer(req);
  if (!customer) return fail(res, "Хэрэглэгч олдсонгүй");
  const email = emailOf(req.body.email);
  const result = await verifyPhoneOtp(
    req.shopId,
    email,
    req.body.code ?? "",
    EMAIL_OTP,
  );
  if (!result.success) return fail(res, result.message);
  await customer.update({ email, updated_by: customer.id, updated_at: now() });
  return ok(res, toCustomer(customer), "Имэйл хадгалагдлаа");
});

const PARTNER_OTP = "partner";

// Хүсэлтийн өмнө давхардлыг шалгаж, дараа нь код илгээнэ — хүлээгдэж буй дугаарт код дэмий явахгүй
const partnerBlocked = async (shopId, phone) => {
  const existing = await partnerRequests.findOne({
    where: { shop_id: shopId, phone },
    order: [["id", "desc"]],
  });
  if (existing?.status === partnerStatuses.pending)
    return "Таны хүсэлт хүлээгдэж байна. Бид удахгүй холбогдоно";
  if (existing?.status === partnerStatuses.approved)
    return "Энэ дугаар аль хэдийн бүртгэлтэй байна";
  return null;
};

module.exports.sendRegisterOtp = handle("sendRegisterOtp", async (req, res) => {
  const phone = phoneDigits(req.body.phone);
  const blocked = await partnerBlocked(req.shopId, phone);
  if (blocked) return fail(res, blocked);
  const result = await sendPhoneOtp(req.shopId, phone, PARTNER_OTP);
  return res.status(200).json({ ...result, data: null });
});

// { phone, code } — кодыг шалгаад phoneToken буцаана; register-т кодын оронд үүнийг илгээнэ.
// Утас эхлээд баталгаажсаны дараа л вэб дэлгүүрийн мэдээллийг асууна.
module.exports.verifyRegisterOtp = handle(
  "verifyRegisterOtp",
  async (req, res) => {
    const phone = phoneDigits(req.body.phone);
    const blocked = await partnerBlocked(req.shopId, phone);
    if (blocked) return fail(res, blocked);
    const result = await verifyPhoneOtp(
      req.shopId,
      phone,
      req.body.code ?? "",
      PARTNER_OTP,
    );
    if (!result.success) return fail(res, result.message);
    return ok(res, {
      phoneToken: signPhoneProof({
        shopId: req.shopId,
        phone,
        purpose: PARTNER_OTP,
      }),
    });
  },
);

// { userName (утас), phoneToken, storeName, name, email?, address? }. Утсыг үргэлж SMS кодоор
// баталгаажуулна (register/sendOtp → register/verifyOtp) — нэвтэрсэн худалдан авагч ч гэсэн.
module.exports.register = handle("register", async (req, res) => {
  const phone = phoneDigits(req.body.userName);
  if (readPhoneProof(req.body.phoneToken, req.shopId, PARTNER_OTP) !== phone)
    return fail(res, "Утасны дугаараа кодоор дахин баталгаажуулна уу");
  const blocked = await partnerBlocked(req.shopId, phone);
  if (blocked) return fail(res, blocked);

  const { storeName, name, email, address } = req.body;
  await partnerRequests.create({
    shop_id: req.shopId,
    phone,
    store_name: storeName.trim(),
    name: name.trim(),
    email: email?.trim() || null,
    address: address?.trim() || null,
    status: partnerStatuses.pending,
    created_at: now(),
  });
  notify({
    shopId: req.shopId,
    type: "partner",
    title: "Хамтран ажиллах шинэ хүсэлт",
    body: `${storeName.trim()} · ${name.trim()} · ${phone}`,
    link: "/partner-requests",
  });
  return ok(res, null, "Хүсэлтийг хүлээн авлаа");
});
