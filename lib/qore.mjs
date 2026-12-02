import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  buildRegisterKemKeyMessage,
  MSG_REGISTER_KEM_KEY_TYPE_URL,
  ML_KEM_1024_PUBLIC_KEY_LENGTH,
  validateMlkemPublicKey
} from "@qorechain/qoreseal";

const require = createRequire(import.meta.url);
const { TxBody, AuthInfo } = require("cosmjs-types/cosmos/tx/v1beta1/tx");
const { Coin } = require("cosmjs-types/cosmos/base/v1beta1/coin");
const { PubKey } = require("cosmjs-types/cosmos/crypto/secp256k1/keys");

export { TxBody, AuthInfo, PubKey, MSG_REGISTER_KEM_KEY_TYPE_URL, ML_KEM_1024_PUBLIC_KEY_LENGTH };

export const CHAIN_ID = process.env.QORE_CHAIN_ID || "qorechain-diana";
export const REST = (process.env.QORE_REST || "https://api-testnet.qore.host").replace(/\/+$/, "");
export const DENOM = "uqor";
export const DEFAULT_GAS_LIMIT = 1_000_000n;

// Minimum gas price on Diana is 0.1 uqor/gas = 1/10.
export function feeForGas(gasLimit) {
  const gas = BigInt(gasLimit);
  return (gas + 9n) / 10n;
}

export async function getJson(path) {
  const res = await fetch(`${REST}${path}`, { headers: { accept: "application/json" } });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  if (!res.ok) {
    const err = new Error(`GET ${path} failed: ${res.status} ${JSON.stringify(body).slice(0, 300)}`);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

export async function fetchAccount(address) {
  const { account } = await getJson(`/cosmos/auth/v1beta1/accounts/${address}`);
  if (!account) throw new Error(`account ${address} not found on ${CHAIN_ID}`);
  const base = account.base_account ?? account;
  const pubKey = base.pub_key?.key ? Uint8Array.from(Buffer.from(base.pub_key.key, "base64")) : undefined;
  return {
    accountNumber: BigInt(base.account_number),
    sequence: BigInt(base.sequence),
    signerPublicKey: pubKey,
    pubKeyType: base.pub_key?.["@type"]
  };
}

export function loadBackupPublicKey(path = "./kem-key-backup.json") {
  const backup = JSON.parse(readFileSync(path, "utf8"));
  const publicKey = Uint8Array.from(Buffer.from(backup.public_key_base64, "base64"));
  if (publicKey.length !== ML_KEM_1024_PUBLIC_KEY_LENGTH) {
    throw new Error(`backup public key is ${publicKey.length} bytes, expected ${ML_KEM_1024_PUBLIC_KEY_LENGTH}`);
  }
  validateMlkemPublicKey(publicKey);
  return { publicKey, algorithmId: backup.algorithm_id };
}

export function buildKemBodyBytes(sender, mlkemPublicKey) {
  const message = buildRegisterKemKeyMessage({ sender, mlkemPublicKey });
  if (message.typeUrl !== MSG_REGISTER_KEM_KEY_TYPE_URL) {
    throw new Error(`unexpected message type ${message.typeUrl}`);
  }
  const body = TxBody.fromPartial({
    messages: [{ typeUrl: message.typeUrl, value: message.value }],
    memo: ""
  });
  return TxBody.encode(body).finish();
}

export function encodeAuthInfo({ sequence, gasLimit, feeAmount, signerPublicKey }) {
  if (!signerPublicKey || signerPublicKey.length !== 33) {
    throw new Error("signerPublicKey must be a 33-byte compressed secp256k1 key");
  }
  const pubAny = PubKey.encode(PubKey.fromPartial({ key: signerPublicKey })).finish();
  const authInfo = AuthInfo.fromPartial({
    signerInfos: [
      {
        publicKey: { typeUrl: "/cosmos.crypto.secp256k1.PubKey", value: pubAny },
        modeInfo: { single: { mode: 1 } },
        sequence: BigInt(sequence)
      }
    ],
    fee: {
      amount: [Coin.fromPartial({ denom: DENOM, amount: String(feeAmount) })],
      gasLimit: BigInt(gasLimit),
      payer: "",
      granter: ""
    }
  });
  return AuthInfo.encode(authInfo).finish();
}

export function sha256Hex(bytes) {
  return createHash("sha256").update(Buffer.from(bytes)).digest("hex");
}

export function parseFlags(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith("--")) {
      const key = argv[i].slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    }
  }
  return flags;
}

export function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

export function b64ToBytes(s) {
  return Uint8Array.from(Buffer.from(s, "base64"));
}

export function bytesToB64(b) {
  return Buffer.from(b).toString("base64");
}

export function wipe(...arrays) {
  for (const a of arrays) {
    if (a && typeof a.fill === "function") a.fill(0);
  }
}
