const constant = {
  // Админ самбарын хэрэглэгчийн эрх (users.role)
  roles: {
    admin: "ADMIN",
    // Хамтран ажиллах хүсэлт батлагдсан борлуулагч
    shopper: "SHOPPER",
  },

  // Дэлгүүрийн түвшин (stores.tier), өндрөөс нь. Зөвхөн ADMIN тохируулна
  storeTiers: ["gold", "silver", "bronze", "normal"],

  // Захиалгын төлөв: pending → confirmed → delivered, эсвэл бүгдийг буцаавал returned.
  // Удаан төлөгдөөгүй pending захиалгыг ADMIN цуцалбал cancelled (api/order cancel)
  orderStatuses: {
    pending: "pending",
    confirmed: "confirmed",
    delivered: "delivered",
    returned: "returned",
    cancelled: "cancelled",
  },
  // Админ шилжүүлж болох төлөв (одоогийн → дараагийн)
  orderTransitions: {
    pending: ["confirmed", "returned"],
    confirmed: ["delivered", "returned"],
    delivered: ["returned"],
    returned: [],
    cancelled: [],
  },
  // Төлөгдөөгүй pending захиалга энэ хэдэн цагаас хойш автоматаар цуцлагдаж, бараа үлдэгдэлд буцна
  // (helper/orderAutoCancel.js). "Дансаар шилжүүлсэн" гэсэн захиалгыг автоматаар цуцлахгүй —
  // админд сануулга очиж, админ шийднэ.
  unpaidCancelHours: 3,
  // Админ самбарын хэрэглэгч утасны дугаараа энэ хэдэн хоногт (SMS кодоор) баталгаажуулахгүй бол
  // эрх нь хаагдана (helper/phoneVerify.js). ADMIN-ийг хаахгүй — зөвхөн сануулна.
  // 2026-12-04-нөөс хаалт ИДЭВХГҮЙ — зөвхөн сануулна (verifyDeadlineFrom → null)
  phoneVerifyDays: 7,
  // Дэлгүүр бүрийн (shops.id) хүргэлтийн сонголт, хөнгөлөлтийн код — вэбийн
  // web/src/lib/pricing.ts (DELIVERY_OPTIONS / SHIPPING_FEE, VALID_COUPONS)-тэй ижил байна.
  // freeAbove: дэд дүн үүнээс их бол тухайн хүргэлт үнэгүй
  shopSettings: {
    1: {
      // Google Analytics 4 Property ID (админы "Хандалт" хуудас, helper/gaHelper.js)
      gaPropertyId: "567052192",
      delivery: { standard: { fee: 0, freeAbove: null } },
      coupons: { UVS25: 13500 },
    },
    2: {
      delivery: {
        // Хот дотор 6,000₮, үнэгүй хүргэлтгүй
        standard: { fee: 6000, freeAbove: null },
        express: { fee: 8000, freeAbove: null },
        regional: { fee: 15000, freeAbove: null },
      },
      coupons: { AJRUG10: 10000, EEJ25: 22000 },
    },
  },
  paymentMethods: ["card", "qpay", "bank", "cash"],

  partnerStatuses: {
    pending: "pending",
    approved: "approved",
    rejected: "rejected",
  },

  // Сагсанд нэмсэн бараа бүр энэ хугацааны дараа сагснаас автоматаар хасагдана
  cartLineTtlMinutes: 60,

  // Вэбийн "Бидэнд бичнэ үү" санал хүсэлт
  feedbackStatuses: {
    new: "new",
    read: "read",
  },

  // Бараа нэг агуулахаас зарагдана. Вэбийн сагс branchId шаарддаг тул тогтмол утга буцаана.
  defaultBranch: { id: 1, name: "Үндсэн агуулах" },

  // Категори дээд тал нь 4 түвшин, сонголт (attr) дээд тал нь 3 (admin: MAX_CATEGORY_DEPTH, MAX_ATTRS)
  maxCategoryDepth: 4,
  maxCategoryAttrs: 3,
};

module.exports = constant;
