const crypto = require("crypto");

const ALGO = "aes-256-gcm";

const getKey = () => {
  const secret =
    process.env.DB_ENCRYPTION_KEY ||
    process.env.JWT_ACCESS_SECRET ||
    "school_erp_default_master_encryption_key_2026";
  return crypto.createHash("sha256").update(String(secret)).digest();
};

const encryptUri = (plainUri) => {
  if (!plainUri) return null;
  const trimmed = String(plainUri).trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("enc:v1:")) return trimmed;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, getKey(), iv);
  const encrypted = Buffer.concat([
    cipher.update(trimmed, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
};

const decryptUri = (stored) => {
  if (!stored) return null;
  const str = String(stored).trim();
  if (!str) return null;
  if (!str.startsWith("enc:v1:")) {
    // Support plain URIs stored manually
    return str;
  }

  const parts = str.split(":");
  if (parts.length !== 5) {
    throw new Error("Corrupted encrypted MongoDB URI");
  }
  const [, , ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(
    ALGO,
    getKey(),
    Buffer.from(ivHex, "hex")
  );
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
};

const maskMongoUri = (uriOrEncrypted) => {
  try {
    const plain = decryptUri(uriOrEncrypted);
    if (!plain) return "";
    return plain.replace(/\/\/([^:]+):([^@]+)@/, "//$1:****@");
  } catch {
    return "mongodb+srv://****:****@masked";
  }
};

const extractClusterHost = (uriOrEncrypted) => {
  try {
    const plain = decryptUri(uriOrEncrypted);
    if (!plain) return "";
    const match = plain.match(/@([^/?]+)/);
    return match ? match[1] : "";
  } catch {
    return "";
  }
};

module.exports = {
  encryptUri,
  decryptUri,
  maskMongoUri,
  extractClusterHost,
};
