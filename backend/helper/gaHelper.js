const jwt = require("jsonwebtoken");
const moment = require("moment");
const { shopSettings } = require("../config/constants");
const { loadAccount } = require("./pushHelper");

// Google Analytics 4 Data API — админы "Хандалт" хуудас (api/analytics).
// Push-ийн service account (FIREBASE_SERVICE_ACCOUNT)-аар нэвтэрнэ: тэр email GA4 property дээр
// Viewer эрхтэй, Google Cloud төсөлд "Google Analytics Data API" асаалттай байх ёстой.
// Property ID нь дэлгүүр бүрт: config/constants.js → shopSettings[shopId].gaPropertyId.

const API = "https://analyticsdata.googleapis.com/v1beta/properties";
const CACHE_MS = 2 * 60 * 1000;

module.exports.propertyIdOf = (shopId) =>
  shopSettings[shopId]?.gaPropertyId || null;

let cachedToken = { token: null, expires: 0 };
const accessToken = async (acc) => {
  if (cachedToken.token && Date.now() < cachedToken.expires - 60_000)
    return cachedToken.token;
  const tokenUri = acc.token_uri || "https://oauth2.googleapis.com/token";
  const assertion = jwt.sign(
    { scope: "https://www.googleapis.com/auth/analytics.readonly" },
    acc.private_key,
    {
      algorithm: "RS256",
      issuer: acc.client_email,
      audience: tokenUri,
      expiresIn: 3600,
    },
  );
  const res = await fetch(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token)
    throw new Error(`GA token: ${res.status} ${JSON.stringify(data)}`);
  cachedToken = {
    token: data.access_token,
    expires: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  return cachedToken.token;
};

// Google-ийн алдааг админд ойлгомжтой мессеж болгоно (handle() string-ийг харуулна)
const friendlyError = (status, data) => {
  const reason = data?.error?.details?.find((d) => d.reason)?.reason;
  if (reason === "SERVICE_DISABLED")
    return 'Google Cloud төсөлд "Google Analytics Data API" асаагүй байна (Enable хийгээд хэдэн минут хүлээнэ үү)';
  if (status === 403)
    return "Service account-д GA4 property дээр эрх алга (Admin → Property access management → Viewer)";
  if (status === 404)
    return "GA4 Property ID олдсонгүй (config/constants.js → gaPropertyId)";
  if (status === 429)
    return "Google Analytics-ийн хүсэлтийн хязгаар хэтэрлээ, түр хүлээгээд дахин оролдоно уу";
  return null;
};

const call = async (propertyId, method, body) => {
  const acc = loadAccount();
  if (!acc)
    throw "Service account тохируулаагүй байна (FIREBASE_SERVICE_ACCOUNT)";
  const res = await fetch(`${API}/${propertyId}:${method}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await accessToken(acc)}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (res.ok) return data;
  const message = friendlyError(res.status, data);
  if (message) throw message;
  throw new Error(`GA ${method}: ${res.status} ${JSON.stringify(data)}`);
};

// Хугацаа: хяналтын самбарын борлуулалтынхтай ижил (өнөөдөр/өчигдөр — цагаар, 7/30 хоног — өдрөөр).
// GA-ийн "today" нь property-ийн цагийн бүсээр; өдрийн жагсаалтыг +08:00-аар нөхнө.
const RANGES = {
  today: {
    cur: ["today", "today"],
    prev: ["yesterday", "yesterday"],
    unit: "hour",
    days: 1,
  },
  yesterday: {
    cur: ["yesterday", "yesterday"],
    prev: ["2daysAgo", "2daysAgo"],
    unit: "hour",
    days: 1,
  },
  week: {
    cur: ["6daysAgo", "today"],
    prev: ["13daysAgo", "7daysAgo"],
    unit: "day",
    days: 7,
  },
  month: {
    cur: ["29daysAgo", "today"],
    prev: ["59daysAgo", "30daysAgo"],
    unit: "day",
    days: 30,
  },
};
module.exports.RANGES = RANGES;

const dr = ([startDate, endDate]) => ({ startDate, endDate });
const num = (v) => Number(v ?? 0) || 0;
const dims = (row) => (row.dimensionValues ?? []).map((d) => d.value);
const mets = (row) => (row.metricValues ?? []).map((m) => num(m.value));

const TOTAL_METRICS = [
  "activeUsers",
  "newUsers",
  "sessions",
  "screenPageViews",
  "averageSessionDuration",
];

const readTotals = (report) => {
  const empty = () => Object.fromEntries(TOTAL_METRICS.map((m) => [m, 0]));
  const out = { current: empty(), previous: empty() };
  for (const row of report.rows ?? []) {
    // 2 хугацаатай үед GA "dateRange" хэмжигдэхүүн нэмнэ: date_range_0 / date_range_1
    const key = dims(row)[0] === "date_range_1" ? "previous" : "current";
    mets(row).forEach((v, i) => (out[key][TOTAL_METRICS[i]] = v));
  }
  return out;
};

const readSeries = (report, range) => {
  const { unit, days } = RANGES[range];
  const byKey = new Map(
    (report.rows ?? []).map((row) => [dims(row)[0], mets(row)]),
  );
  if (unit === "hour") {
    const day = moment()
      .utcOffset("+0800")
      .startOf("day")
      .subtract(range === "yesterday" ? 1 : 0, "day");
    return Array.from({ length: 24 }, (_, h) => {
      const [users = 0, views = 0] =
        byKey.get(String(h).padStart(2, "0")) ?? [];
      return { start: day.clone().add(h, "hours").format(), users, views };
    });
  }
  const first = moment()
    .utcOffset("+0800")
    .startOf("day")
    .subtract(days - 1, "days");
  return Array.from({ length: days }, (_, i) => {
    const date = first.clone().add(i, "days");
    const [users = 0, views = 0] = byKey.get(date.format("YYYYMMDD")) ?? [];
    return { start: date.format(), users, views };
  });
};

const readRows = (report, map) =>
  (report?.rows ?? []).map((row) => map(dims(row), mets(row)));

// Нэг path олон гарчигтай байж болно — path бүрийг нэг мөр болгоно
const mergePages = (rows) => {
  const byPath = new Map();
  for (const { path, title, views, users } of rows) {
    const cur = byPath.get(path);
    if (cur) {
      cur.views += views;
      cur.users += users;
    } else byPath.set(path, { path, title, views, users });
  }
  return [...byPath.values()].sort((a, b) => b.views - a.views).slice(0, 8);
};

// Увсаас / Улаанбаатараас / Оросоос / бусад газраас — GA-ийн IP-ээр тогтоосон бүс, хот. Монголын гар утасны сүлжээний IP ихэвчлэн
// "Улаанбаатар" гэж гардаг тул Увсынх нь бодитоос бага гарч болно. Бүс/хот мөр бүрийн хэрэглэгчийг нэмдэг
// тул нэг хүн 2 газраас орвол 2 тоологдоно.
const UVS = /uvs|ulaangom|увс|улаангом/i;
const UB = /ulaanbaatar|ulan ?bator|улаанбаатар/i;
const readOrigin = (report) => {
  const out = { uvs: 0, ub: 0, ru: 0, other: 0 };
  for (const [region, city, country, users] of readRows(
    report,
    ([r, c, k], [u]) => [r, c, k, u],
  ))
    out[
      UVS.test(region) || UVS.test(city)
        ? "uvs"
        : UB.test(region) || UB.test(city)
          ? "ub"
          : country === "RU"
            ? "ru"
            : "other"
    ] += users;
  return out;
};

const cache = new Map();

/** Нэг хугацааны тойм — 2 минут cache (GA-ийн квотыг хэмнэнэ). */
module.exports.overview = async (shopId, range) => {
  const propertyId = module.exports.propertyIdOf(shopId);
  if (!propertyId) throw "Энэ дэлгүүрт Google Analytics тохируулаагүй байна";
  const key = `${shopId}:${range}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.data;

  const { cur, prev, unit } = RANGES[range];
  const current = [dr(cur)];
  const top = (dimension, metric, limit) => ({
    dateRanges: current,
    dimensions: [{ name: dimension }],
    metrics: [{ name: metric }],
    orderBys: [{ metric: { metricName: metric }, desc: true }],
    limit,
  });

  const [main, extra, realtime] = await Promise.all([
    call(propertyId, "batchRunReports", {
      requests: [
        {
          dateRanges: [dr(cur), dr(prev)],
          metrics: TOTAL_METRICS.map((name) => ({ name })),
        },
        {
          dateRanges: current,
          dimensions: [{ name: unit === "hour" ? "hour" : "date" }],
          metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }],
          limit: 100,
        },
        top("sessionDefaultChannelGroup", "sessions", 8),
        {
          dateRanges: current,
          dimensions: [{ name: "pagePath" }, { name: "pageTitle" }],
          metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }],
          orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
          limit: 20,
        },
        top("deviceCategory", "activeUsers", 5),
      ],
    }),
    call(propertyId, "batchRunReports", {
      requests: [
        {
          dateRanges: current,
          dimensions: [{ name: "itemName" }],
          metrics: [
            { name: "itemsViewed" },
            { name: "itemsAddedToCart" },
            { name: "itemsPurchased" },
          ],
          orderBys: [{ metric: { metricName: "itemsViewed" }, desc: true }],
          limit: 8,
        },
        top("city", "activeUsers", 6),
        {
          dateRanges: current,
          dimensions: [
            { name: "region" },
            { name: "city" },
            { name: "countryId" },
          ],
          metrics: [{ name: "activeUsers" }],
          limit: 500,
        },
      ],
    }),
    call(propertyId, "runRealtimeReport", {
      metrics: [{ name: "activeUsers" }],
    }).catch((e) => {
      console.log("gaRealtimeError:", e?.message ?? e);
      return null;
    }),
  ]);

  const [totals, series, channels, pages, devices] = main.reports ?? [];
  const [items, cities, places] = extra.reports ?? [];
  const named = (report) =>
    readRows(report, ([name], [value]) => ({ name, value }));

  const data = {
    range,
    unit,
    ...readTotals(totals ?? {}),
    realtime: realtime
      ? num(realtime.rows?.[0]?.metricValues?.[0]?.value)
      : null,
    series: readSeries(series ?? {}, range),
    channels: named(channels),
    devices: named(devices),
    cities: named(cities).filter((c) => c.name && c.name !== "(not set)"),
    origin: readOrigin(places),
    pages: mergePages(
      readRows(pages, ([path, title], [views, users]) => ({
        path,
        title,
        views,
        users,
      })),
    ),
    items: readRows(items, ([name], [viewed, addedToCart, purchased]) => ({
      name,
      viewed,
      addedToCart,
      purchased,
    })).filter((i) => i.name && i.name !== "(not set)"),
  };
  cache.set(key, { at: Date.now(), data });
  return data;
};
