const { roles } = require("../config/constants");
const { toIso } = require("./helper");

// Админ самбарын хэрэглэгч (users) утасны дугаараа SMS кодоор баталгаажуулахыг сануулна.
// Баталгаажуулаагүй ч эрх нь ХААГДАХГҮЙ (2026-12-04-нөөс) — хугацаа (phone_verify_deadline) тавихгүй,
// isPhoneBlocked үргэлж false. Хуучин хугацааг migration 20261204000050 хоосолсон.

// Хугацаа тавихгүй (null). Дахин хаах бол at-аас phoneVerifyDays хоногийн дараах огноог буцаана.
module.exports.verifyDeadlineFrom = () => null;

const isPhoneBlocked = () => false;
module.exports.isPhoneBlocked = isPhoneBlocked;

module.exports.PHONE_BLOCKED_MESSAGE =
  "Утасны дугаараа хугацаанд нь баталгаажуулаагүй тул таны эрх хаагдсан байна. Админд хандана уу";

// Фронтод: { phoneVerified, phoneVerifyDeadline (ISO; ADMIN-д null — хаагдахгүй), phoneBlocked }
module.exports.phoneVerifyFields = (user) => ({
  phoneVerified: Boolean(user.phone_verified_at),
  phoneVerifyDeadline:
    user.phone_verified_at || user.role === roles.admin
      ? null
      : toIso(user.phone_verify_deadline),
  phoneBlocked: isPhoneBlocked(user),
});
