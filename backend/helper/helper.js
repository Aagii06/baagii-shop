const moment = require("moment");

const FORMAT = "YYYY-MM-DD HH:mm:ss";

// Бүх огноог Улаанбаатарын цагаар (+08:00) мөр хэлбэрээр хадгална
module.exports.FORMAT = FORMAT;
module.exports.now = () => moment().utcOffset("+0800").format(FORMAT);
module.exports.today = () => moment().utcOffset("+0800").format("YYYY-MM-DD");
module.exports.parseAt = (value) =>
  moment(value, FORMAT).utcOffset("+0800", true);

// Хадгалсан огноог фронтод ISO (2026-10-31T14:20:00+08:00) болгож өгнө
module.exports.toIso = (value) =>
  value ? moment(value, FORMAT).utcOffset("+0800", true).format() : null;

// DECIMAL багана mysql2-оос мөр ирнэ ("68000.00") — тоо болгоно
module.exports.toNumber = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

// Монгол дугаарын 8 оронг авна: "+976 9911-2345" → "99112345"
module.exports.phoneDigits = (value) =>
  String(value ?? "")
    .replace(/\D/g, "")
    .replace(/^976(?=\d{8}$)/, "");

module.exports.isPhone = (value) =>
  /^\d{8}$/.test(module.exports.phoneDigits(value));

// Facebook холбоос: хуулж тавьсан утгыг https://... хэлбэрт оруулна. Хоосон бол null,
// facebook.com / fb.com / fb.me биш эсвэл буруу бол undefined.
const FACEBOOK_HOSTS = /^(?:[a-z0-9-]+\.)?(?:facebook\.com|fb\.com|fb\.me)$/i;
module.exports.cleanFacebook = (value) => {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  if (raw.length > 255) return undefined;
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return undefined;
  }
  if (!FACEBOOK_HOSTS.test(url.hostname)) return undefined;
  // Хаяг дээр хуудас заагаагүй (зөвхөн facebook.com) бол хүлээж авахгүй
  if (url.pathname.replace(/\/+$/, "") === "" && !url.search) return undefined;
  url.protocol = "https:";
  url.hash = "";
  return url.toString();
};

// Бүх хариу { success, message, data } хэлбэртэй, HTTP 200
module.exports.ok = (res, data = null, message = "Амжилттай") =>
  res.status(200).json({ success: true, message, data });
module.exports.fail = (res, message = "Алдаа", data = null) =>
  res.status(200).json({ success: false, message, data });

// Controller-ийн алдааг нэг газар барина: string шидвэл тэр нь хэрэглэгчид харагдах мессеж
module.exports.handle = (name, fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (error) {
    if (typeof error === "string") return module.exports.fail(res, error);
    console.log(`${name}Error:`, error);
    return module.exports.fail(res, "Алдаа гарлаа");
  }
};
