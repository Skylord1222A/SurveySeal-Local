import { writeFileSync } from "node:fs";
import { resolveSignBytesVersion } from "@qorechain/qoresign/network";
import {
  CHAIN_ID,
  REST,
  DENOM,
  DEFAULT_GAS_LIMIT,
  MSG_REGISTER_KEM_KEY_TYPE_URL,
  buildKemBodyBytes,
  bytesToB64,
  encodeAuthInfo,
  feeForGas,
  fetchAccount,
  loadBackupPublicKey,
  parseFlags,
  sha256Hex
} from "./lib/qore.mjs";

const SENDER = "qor1r0flugt280rq008scltupcpygkzwlurvg2mj04";
const OUT = "./kem-tx-unsigned.json";

async function main() {
  const flags = parseFlags(process.argv.slice(2));
  const gasLimit = flags.gas ? BigInt(flags.gas) : DEFAULT_GAS_LIMIT;
  const feeAmount = feeForGas(gasLimit);

  const { publicKey } = loadBackupPublicKey();
  const bodyBytes = buildKemBodyBytes(SENDER, publicKey);
  const account = await fetchAccount(SENDER);
  if (account.pubKeyType !== "/cosmos.crypto.secp256k1.PubKey") {
    throw new Error(`unexpected account key type ${account.pubKeyType}`);
  }

  const signBytesVersion = await resolveSignBytesVersion({ rest: REST, chainId: CHAIN_ID });
  const authInfoBytes = encodeAuthInfo({
    sequence: account.sequence,
    gasLimit,
    feeAmount,
    signerPublicKey: account.signerPublicKey
  });

  const artifact = {
    tool: "surveyseal-kem-register",
    chainId: CHAIN_ID,
    rest: REST,
    sender: SENDER,
    messageType: MSG_REGISTER_KEM_KEY_TYPE_URL,
    publicKeySha256: sha256Hex(publicKey),
    accountNumber: String(account.accountNumber),
    sequence: String(account.sequence),
    gasLimit: String(gasLimit),
    feeAmount: String(feeAmount),
    denom: DENOM,
    signBytesVersion,
    bodyBytes: bytesToB64(bodyBytes),
    createdAt: new Date().toISOString()
  };

  writeFileSync(OUT, JSON.stringify(artifact, null, 2));

  console.log("Built unsigned KEM registration transaction.");
  console.log("  chain            :", CHAIN_ID);
  console.log("  rest             :", REST);
  console.log("  sender           :", SENDER);
  console.log("  message          :", artifact.messageType);
  console.log("  account_number   :", artifact.accountNumber);
  console.log("  sequence         :", artifact.sequence);
  console.log("  gas_limit        :", artifact.gasLimit);
  console.log("  fee              :", `${artifact.feeAmount}${DENOM}`);
  console.log("  sign_bytes       :", signBytesVersion);
  console.log("  body_bytes       :", Buffer.from(bodyBytes).length, "bytes");
  console.log("  output           :", OUT);
  console.log("\nNo signature and no broadcast. Next: node sign-kem-tx.mjs");
}

main().catch((error) => {
  console.error("\nFAILED:", error.message);
  process.exitCode = 1;
});
