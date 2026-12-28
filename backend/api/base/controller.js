const { sequelize, op } = require("../../models");
const { getSelect } = require("../../utils/modelHelper");
const { saveLog } = require("../../utils/logHelper");
const { ok, fail, handle } = require("../../helper/helper");

// Хэрэглэгч хэзээ ч өөрөө бичихгүй баганууд
const SYSTEM_COLUMNS = [
  "id",
  "shop_id",
  "status",
  "created_by",
  "created_at",
  "updated_by",
  "updated_at",
  "deleted_by",
  "deleted_at",
];

const has = (model, column) => Boolean(model.rawAttributes[column]);

// shop_id-гүй хүүхэд хүснэгт (productVariants гэх мэт): эцэг мөр нь энэ дэлгүүрийнх.
// shopId нь resolveShop-оос ирсэн тоо тул literal-д шууд орно.
const parentIn = (req, parent) =>
  sequelize.literal(
    `(SELECT id FROM \`${parent.model.getTableName()}\` WHERE shop_id = ${Number(req.shopId)})`,
  );

// shop_id-тай хүснэгт зөвхөн энэ дэлгүүрийнх (эсвэл config.parent-аар), status-тай
// хүснэгт устгаагүй мөр, мөн config.scope(req)-ийн нэмэлт нөхцөл
const scope = (req, config) => {
  const { model, parent } = config;
  const where = [];
  if (has(model, "shop_id")) where.push({ shop_id: req.shopId });
  else if (parent)
    where.push({ [parent.column]: { [op.in]: parentIn(req, parent) } });
  if (has(model, "status")) where.push({ status: { [op.ne]: "deleted" } });
  if (config.scope) where.push(...[].concat(config.scope(req)));
  return where;
};

// Бичихдээ эцэг мөр нь энэ дэлгүүрийнх эсэхийг шалгана
const checkParent = async (req, config, data, creating) => {
  const { parent } = config;
  if (!parent || has(config.model, "shop_id")) return;
  const id = data[parent.column];
  if (id === undefined && !creating) return;
  const found = await parent.model.count({
    where: { id: id ?? null, shop_id: req.shopId },
  });
  if (!found) throw "Холбогдох мөр олдсонгүй";
};

// Фронт camelCase (sortOrder) илгээж болно → snake_case (sort_order)
const toColumn = (key) => key.replace(/[A-Z]/g, (c) => "_" + c.toLowerCase());

// Моделийн багана мөн, системийн / нууц / зөвхөн унших биш талбарууд
const pickBody = (config, body) => {
  const { model } = config;
  const blocked = new Set([
    ...SYSTEM_COLUMNS,
    ...(config.hidden ?? []),
    ...(config.readOnly ?? []),
  ]);
  const data = {};
  for (const [key, value] of Object.entries(body ?? {})) {
    const column = has(model, key) ? key : toColumn(key);
    if (has(model, column) && !blocked.has(column)) data[column] = value;
  }
  return data;
};

// select-ээс зөвхөн моделийн багана, config.includes-д заасан холбоос үлдээнэ;
// нууц багана хэзээ ч гарахгүй
const queryOptions = (config, select) => {
  const { model } = config;
  const result = {};
  const allowed = new Set(config.includes ?? []);
  const clean = Array.isArray(select)
    ? select.filter((s) =>
        typeof s === "string"
          ? s === "*" || has(model, s)
          : s &&
            typeof s === "object" &&
            Object.keys(s).length === 1 &&
            allowed.has(Object.keys(s)[0]),
      )
    : null;
  if (clean?.length) getSelect(clean, model, result);
  if (result.include) result.include = result.include.filter(Boolean);
  const hidden = config.hidden ?? [];
  if (hidden.length) {
    result.attributes = Array.isArray(result.attributes)
      ? result.attributes.filter((a) => !hidden.includes(a))
      : { exclude: hidden };
  }
  return result;
};

// filter / sort нууц багана руу хандвал (утгыг нь таах боломж) хүлээж авахгүй
const touchesHidden = (config, where, order) => {
  const hidden = config.hidden ?? [];
  if (!hidden.length) return false;
  const bad = (key) =>
    hidden.includes(
      String(key)
        .replace(/^\$|\$$/g, "")
        .split(".")
        .pop(),
    );
  const walk = (node) =>
    Array.isArray(node)
      ? node.some(walk)
      : node && typeof node === "object"
        ? Object.keys(node).some((k) => bad(k) || walk(node[k])) ||
          Object.getOwnPropertySymbols(node).some((k) => walk(node[k]))
        : false;
  return walk(where) || (order ?? []).some(([column]) => bad(column));
};

const findRow = (req, config, id, options = {}) =>
  config.model.findOne({
    ...options,
    where: {
      [op.and]: [
        ...scope(req, config),
        { [config.model.primaryKeyAttribute]: id },
      ],
    },
  });

const log = (req, target, id, action, body, by, at, transaction) =>
  saveLog(
    {
      shop_id: req.shopId,
      object_name: target,
      object_id: id,
      log_action: action,
      modify_data: body ? JSON.stringify(body) : null,
      created_by: by,
      created_at: at,
    },
    transaction,
  );

// list ба lookup: { rows, count }
module.exports.list = handle("baseList", async (req, res) => {
  const config = req.baseConfig;
  const { limit, offset, where, select, order } = req;
  if (touchesHidden(config, where, order))
    return fail(res, "Энэ баганаар шүүх боломжгүй");
  const { rows, count } = await config.model.findAndCountAll({
    ...queryOptions(config, select),
    where: { [op.and]: [...(where ?? []), ...scope(req, config)] },
    limit,
    offset,
    order: order ?? [],
    distinct: true,
  });
  return ok(res, { rows, count });
});

module.exports.show = handle("baseShow", async (req, res) => {
  const config = req.baseConfig;
  const row = await findRow(
    req,
    config,
    req.params.id,
    queryOptions(config, req.select),
  );
  return row ? ok(res, row) : fail(res, "Мэдээлэл олдсонгүй");
});

module.exports.create = handle("baseCreate", async (req, res) => {
  const config = req.baseConfig;
  const { model } = config;
  const { by, at, ...body } = req.body;
  const data = pickBody(config, body);
  await checkParent(req, config, data, true);
  if (has(model, "shop_id")) data.shop_id = req.shopId;
  if (has(model, "status")) data.status = "active";
  if (has(model, "created_by")) data.created_by = by;
  if (has(model, "created_at")) data.created_at = at;

  const row = await sequelize.transaction(async (t) => {
    const created = await model.create(data, { transaction: t });
    await log(req, req.params.target, created.id, "created", body, by, at, t);
    return created;
  });
  const fresh = await findRow(req, config, row.id, queryOptions(config, null));
  return ok(res, fresh ?? row);
});

module.exports.update = handle("baseUpdate", async (req, res) => {
  const config = req.baseConfig;
  const { model } = config;
  const { by, at, ...body } = req.body;
  const row = await findRow(req, config, req.params.id);
  if (!row) return fail(res, "Мэдээлэл олдсонгүй");

  const data = pickBody(config, body);
  await checkParent(req, config, data, false);
  if (has(model, "updated_by")) data.updated_by = by;
  if (has(model, "updated_at")) data.updated_at = at;

  await sequelize.transaction(async (t) => {
    await row.update(data, { transaction: t });
    await log(req, req.params.target, row.id, "updated", body, by, at, t);
  });
  const fresh = await findRow(req, config, row.id, queryOptions(config, null));
  return ok(res, fresh);
});

// status-тай хүснэгтээс зөөлөн устгана (status: "deleted"), бусдаас бүр мөсөн.
// config.blockDeleteStatuses-д байгаа төлөвтэй мөрийг алгасна.
module.exports.destroy = handle("baseDestroy", async (req, res) => {
  const config = req.baseConfig;
  const { model } = config;
  const { ids, by, at } = req.body;
  if (!Array.isArray(ids) || ids.length === 0)
    return fail(res, "Устгах мөрөө сонгоно уу");

  const rows = await model.findAll({
    where: {
      [op.and]: [...scope(req, config), { [model.primaryKeyAttribute]: ids }],
    },
  });
  const blocked = config.blockDeleteStatuses ?? [];
  const deleted = [];
  const skipped = [];

  await sequelize.transaction(async (t) => {
    for (const row of rows) {
      if (has(model, "status") && blocked.includes(row.status)) {
        skipped.push(row.id);
        continue;
      }
      if (has(model, "status")) {
        const data = { status: "deleted" };
        if (has(model, "deleted_by")) data.deleted_by = by;
        if (has(model, "deleted_at")) data.deleted_at = at;
        await row.update(data, { transaction: t });
      } else {
        await row.destroy({ transaction: t });
      }
      await log(req, req.params.target, row.id, "deleted", null, by, at, t);
      deleted.push(row.id);
    }
  });

  if (deleted.length === 0)
    return fail(
      res,
      skipped.length
        ? "Энэ төлөвтэй мөрийг устгах боломжгүй"
        : "Мэдээлэл олдсонгүй",
      { ids: deleted, skippedIds: skipped },
    );
  return ok(res, { ids: deleted, skippedIds: skipped });
});
