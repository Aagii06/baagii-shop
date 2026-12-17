const { findFile, variantName, servedFile } = require("../helper/fileHelper");

// Нийтэд нээлттэй (хэмжээ нь helper/fileHelper.js VARIANTS): /file/{нэр} — main (800px),
// /file/grid/{нэр} — 600px, /file/thumbnail/{нэр} — 300px, /file/icon/{нэр} — 128px.
// Хувилбар байхгүй бол (хуучин зураг, svg) дараагийн томыг нь, эцэст нь main-ийг өгнө.
// Шинэ зураг WEBP-ээр хадгалагдана; хуучин JPG/PNG-ийн WEBP хуулбар байвал түүнийг өгнө.
const send = (res, ...names) => {
  for (const name of names) {
    const file = findFile(name);
    // Хуучин JPG/PNG-ийн WEBP хуулбар байвал түүнийг илгээнэ (Content-Type: image/webp)
    if (file)
      return res
        .set("Cache-Control", "public, max-age=31536000, immutable")
        .sendFile(servedFile(file));
  }
  return res.status(404).send(null);
};

module.exports.thumbnail = (req, res) =>
  send(
    res,
    variantName("thumb", req.params.name),
    variantName("grid", req.params.name),
    req.params.name,
  );

module.exports.grid = (req, res) =>
  send(res, variantName("grid", req.params.name), req.params.name);

module.exports.icon = (req, res) =>
  send(
    res,
    variantName("icon", req.params.name),
    variantName("thumb", req.params.name),
    req.params.name,
  );

module.exports.main = (req, res) => send(res, req.params.name);
