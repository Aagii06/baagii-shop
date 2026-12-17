const { shopBankAccounts } = require("../models");

// Дэлгүүрийн "Дансаар төлөх" данснууд, үндсэн нь эхэндээ.
// Хуучин хэлбэрээр ({ bankName, accountName, accountNumber, iban }) — web/app-ийн BankDetails.
const MAX_SHOP_BANKS = 5;

const toBankDetails = (b) => ({
  bankName: b.bank_name ?? "",
  accountName: b.account_name ?? "",
  accountNumber: b.account_number ?? "",
  iban: b.iban || null,
});

const shopBanks = async (shopId, transaction) =>
  (
    await shopBankAccounts.findAll({
      where: { shop_id: shopId },
      order: [
        ["sort", "asc"],
        ["id", "asc"],
      ],
      raw: true,
      transaction,
    })
  ).map(toBankDetails);

const str = (v) => (typeof v === "string" ? v.trim() : "");

// bank.accounts (шинэ) эсвэл хуучин ганц данс (bankName…). Хоосон мөрийг алгасна, давхардлыг нэг удаа.
const accountsOf = (bank) => {
  const list = Array.isArray(bank?.accounts) ? bank.accounts : [bank ?? {}];
  const seen = new Set();
  return list
    .map((a) => ({
      bankName: str(a?.bankName),
      accountNumber: str(a?.accountNumber).replace(/\s+/g, "").toUpperCase(),
      accountName: str(a?.accountName),
      iban: str(a?.iban).replace(/\s+/g, "").toUpperCase() || null,
    }))
    .filter(
      (a) =>
        (a.bankName || a.accountNumber || a.accountName) &&
        !seen.has(a.accountNumber) &&
        seen.add(a.accountNumber),
    );
};

module.exports = { MAX_SHOP_BANKS, shopBanks, accountsOf };
