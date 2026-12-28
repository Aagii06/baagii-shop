// api/base-ийн хүснэгтүүд: энэ хавтас дахь файл бүр нэг хүснэгтийн тохиргоо.
//
//   module.exports = {
//     model: doNotes,              // models/-ийн модель
//     target: "doNotes",           // URL-ийн нэр (/api/base/doNotes); байхгүй бол model.name
//     middleware: { list, show, lookup, create, update, destroy },
//     validation: { create: [...], update: [...] },  // express-validator
//     hidden: ["password"],        // хэзээ ч буцаахгүй, бичихгүй багана
//     readOnly: ["code"],          // бичихгүй багана (id, shop_id, audit баганаас гадна)
//     includes: ["store"],         // select-ээр татаж болох холбоос (associate-ийн as)
//   };
//
// middleware-д заагаагүй үйлдэл хаалттай ("Passive action").
const fs = require("fs");
const path = require("path");
const { validate } = require("../../../utils/validationHelper");
const { fail } = require("../../../helper/helper");

const basename = path.basename(__filename);

const targets = {};

const getFiles = (dir, files = []) => {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) getFiles(full, files);
    else files.push(full);
  }
  return files;
};

getFiles(__dirname)
  .filter((filePath) => {
    const file = path.basename(filePath);
    return file.indexOf(".") !== 0 && file !== basename && file.endsWith(".js");
  })
  .forEach((file) => {
    const config = require(file);
    targets[config.target || config.model.name] = config;
  });

module.exports.targets = targets;

// Хүснэгт олдохгүй бол цааш явуулахгүй
module.exports.resolve = (req, res, next) => {
  const config = targets[req.params.target];
  if (!config) return fail(res, "Хүснэгт олдсонгүй");
  req.baseConfig = config;
  return next();
};

module.exports.validate = (action) => (req, res, next) => {
  const rules = req.baseConfig.validation?.[action];
  return rules ? validate(rules)(req, res, next) : next();
};

module.exports.middleware = (action) => (req, res, next) => {
  const fn = req.baseConfig.middleware?.[action];
  return fn ? fn(req, res, next) : fail(res, "Passive action");
};
