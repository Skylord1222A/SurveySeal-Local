import { readFileSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import {
  addressFromPublicKey,
  deriveCanonicalPqKey,
  deriveClassicalKey,
  signHybrid,
  verifyHybridTx
} from "@qorechain/qoresign";
import { fetchPqKeyStatus } from "@qorechain/qoresign/network";
import {
  CHAIN_ID,
  REST,
  DENOM,
  encodeAuthInfo,
  feeForGas,
  fetchAccount,
  parseFlags,
  readJson,
  sha256Hex,
  b64ToBytes,
  bytesToB64,
  wipe
} from "./lib/qore.mjs";

const SENDER = "qor1r0flugt280rq008scltupcpygkzwlurvg2mj04";
const IN = "./kem-tx-unsigned.json";
const OUT = "./kem-tx-signed.json";
const MAX_INDEX = 9;

function promptHidden(question) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY) {
      reject(new Error("a terminal is required (stdin is not a TTY)"));
      return;
    }
    process.stdout.write(question);
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const finish = (error) => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("data", onData);
      process.stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") return finish();
        if (ch === "\u0003") return finish(new Error("cancelled"));
        if (ch === "\u007f" || ch === "\b") {
          if (value.length) value = value.slice(0, -1);
          continue;
        }
        if (ch >= " ") value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

function normalizeMnemonic(text) {
  const collapsed = text.replace(/^\uFEFF/, "").replace(/\s+/g, " ").trim();
  return collapsed
    .replace(/^["'`]+\s*/, "")
    .replace(/\s*["'`]+$/, "")
    .trim();
}

function readSecretFile(path) {
  const stat = statSync(path);
  if (!stat.isFile()) throw new Error(`not a regular file: ${path}`);
  if (stat.size === 0 || stat.size > 4096) throw new Error(`unexpected secret file size: ${stat.size} bytes`);
  return normalizeMnemonic(readFileSync(path, "utf8"));
}

function shredSecretFile(path) {
  const { size } = statSync(path);
  writeFileSync(path, Buffer.alloc(size, 0));
  unlinkSync(path);
}

function findClassicalKey(mnemonic) {
  for (let index = 0; index <= MAX_INDEX; index++) {
    const key = deriveClassicalKey({ mnemonic, type: "secp256k1", index });
    const address = addressFromPublicKey(key.publicKey, "secp256k1").bech32;
    if (address === SENDER) return { key, index };
    wipe(key.privateKey);
  }
  throw new Error(`no secp256k1 account in indices 0..${MAX_INDEX} matches ${SENDER}`);
}

function sameBytes(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

async function main() {
  const flags = parseFlags(process.argv.slice(2));
  const unsigned = readJson(IN);
  if (unsigned.sender !== SENDER) throw new Error(`unsigned tx sender ${unsigned.sender} is not ${SENDER}`);
  if (unsigned.chainId !== CHAIN_ID) throw new Error(`unsigned tx chain ${unsigned.chainId} is not ${CHAIN_ID}`);

  const bodyBytes = b64ToBytes(unsigned.bodyBytes);
  const gasLimit = flags.gas ? BigInt(flags.gas) : BigInt(unsigned.gasLimit);
  const feeAmount = feeForGas(gasLimit);
  const signBytesVersion = unsigned.signBytesVersion === "v1" ? "v1" : "v2";

  let mnemonic;
  let secretPath;
  if (typeof flags["mnemonic-file"] === "string") {
    secretPath = flags["mnemonic-file"];
    if (/onedrive|dropbox|google drive|icloud/i.test(secretPath)) {
      throw new Error("refusing a cloud-synced path for the recovery phrase");
    }
    mnemonic = readSecretFile(secretPath);
    console.log("Recovery phrase loaded from file (contents not displayed).");
  } else {
    mnemonic = normalizeMnemonic(await promptHidden("Recovery phrase (input is hidden): "));
  }
  if (!mnemonic) throw new Error("empty recovery phrase");

  const { key: classicalKey, index } = findClassicalKey(mnemonic);
  const pqKey = deriveCanonicalPqKey({ mnemonic, address: SENDER });

  const onChain = await fetchPqKeyStatus({ rest: REST, address: SENDER });
  if (!onChain.registered || !onChain.publicKey) {
    throw new Error("no ML-DSA-87 key registered for this account");
  }
  if (!sameBytes(pqKey.publicKey, onChain.publicKey)) {
    throw new Error("derived ML-DSA-87 key does not match the key registered on chain");
  }

  const account = await fetchAccount(SENDER);
  if (!sameBytes(account.signerPublicKey, classicalKey.publicKey)) {
    throw new Error("derived classical key does not match the account public key on chain");
  }
  const authInfoBytes = encodeAuthInfo({
    sequence: account.sequence,
    gasLimit,
    feeAmount,
    signerPublicKey: account.signerPublicKey
  });

  const signed = signHybrid({
    chainId: CHAIN_ID,
    accountNumber: account.accountNumber,
    bodyBytes,
    authInfoBytes,
    classicalKey,
    pqKey,
    mode: "hybrid",
    signBytesVersion
  });

  const check = verifyHybridTx({
    txBytes: signed.txBytes,
    chainId: CHAIN_ID,
    accountNumber: account.accountNumber,
    classicalPublicKey: account.signerPublicKey,
    pqPublicKey: onChain.publicKey,
    signBytesVersion
  });
  if (!check.valid) {
    wipe(classicalKey.privateKey, pqKey.secretKey);
    throw new Error(`local self-verification failed: ${JSON.stringify(check)}`);
  }

  const artifact = {
    tool: "surveyseal-kem-register",
    chainId: CHAIN_ID,
    rest: REST,
    sender: SENDER,
    accountNumber: String(account.accountNumber),
    sequence: String(account.sequence),
    gasLimit: String(gasLimit),
    feeAmount: String(feeAmount),
    denom: DENOM,
    signBytesVersion,
    classicalSignatureBytes: signed.classicalSignature.length,
    pqSignatureBytes: signed.pqSignature ? signed.pqSignature.length : 0,
    txBytes: bytesToB64(signed.txBytes),
    txSha256: sha256Hex(signed.txBytes),
    createdAt: new Date().toISOString()
  };
  writeFileSync(OUT, JSON.stringify(artifact, null, 2));

  wipe(classicalKey.privateKey, pqKey.secretKey);

  if (secretPath && flags["shred-secret"] === true) {
    shredSecretFile(secretPath);
    console.log("Secret file overwritten with zeros and deleted.");
  }

  console.log("\nSigned locally (hybrid secp256k1 + ML-DSA-87). Nothing was broadcast.");
  console.log("  account index    :", index);
  console.log("  account_number   :", artifact.accountNumber);
  console.log("  sequence         :", artifact.sequence);
  console.log("  gas_limit        :", artifact.gasLimit);
  console.log("  fee              :", `${artifact.feeAmount}${DENOM}`);
  console.log("  pqc layer        : present (ML-DSA-87)");
  console.log("  self-verify      : valid");
  console.log("  tx sha256        :", artifact.txSha256);
  console.log("  output           :", OUT);
  console.log("\nNext: node simulate-kem-tx.mjs");
}

main().catch((error) => {
  console.error("\nFAILED:", error.message);
  if (error.code) console.error("  code:", error.code);
  if (error.details) console.error("  details:", JSON.stringify(error.details));
  process.exitCode = 1;
});
