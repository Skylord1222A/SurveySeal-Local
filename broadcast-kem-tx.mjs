import { verifyHybridTx } from "@qorechain/qoresign";
import { broadcastTx } from "@qorechain/qoresign/network";
import { fetchPqKeyStatus } from "@qorechain/qoresign/network";
import {
  CHAIN_ID,
  REST,
  b64ToBytes,
  fetchAccount,
  parseFlags,
  readJson,
  sha256Hex
} from "./lib/qore.mjs";

const SENDER = "qor1r0flugt280rq008scltupcpygkzwlurvg2mj04";
const IN = "./kem-tx-signed.json";

async function main() {
  const flags = parseFlags(process.argv.slice(2));
  if (flags.confirm !== true) {
    console.error("Refusing to broadcast without --confirm.");
    console.error(`This will submit the signed tx for ${SENDER} on ${CHAIN_ID} and spend gas.`);
    console.error("Re-run with: node broadcast-kem-tx.mjs --confirm");
    process.exitCode = 1;
    return;
  }

  const signed = readJson(IN);
  if (signed.chainId !== CHAIN_ID) throw new Error(`signed tx chain ${signed.chainId} is not ${CHAIN_ID}`);
  if (signed.sender !== SENDER) throw new Error(`signed tx sender ${signed.sender} is not ${SENDER}`);

  const txBytes = b64ToBytes(signed.txBytes);
  if (sha256Hex(txBytes) !== signed.txSha256) throw new Error("signed tx checksum mismatch");

  const account = await fetchAccount(SENDER);
  if (String(account.accountNumber) !== signed.accountNumber) {
    throw new Error(`account number changed (${account.accountNumber} != ${signed.accountNumber})`);
  }
  if (String(account.sequence) !== signed.sequence) {
    throw new Error(`sequence changed (${account.sequence} != ${signed.sequence}); rebuild and re-sign`);
  }

  const pq = await fetchPqKeyStatus({ rest: REST, address: SENDER });
  if (!pq.registered || !pq.publicKey) throw new Error("registered ML-DSA-87 key not found");

  const check = verifyHybridTx({
    txBytes,
    chainId: CHAIN_ID,
    accountNumber: account.accountNumber,
    classicalPublicKey: account.signerPublicKey,
    pqPublicKey: pq.publicKey,
    signBytesVersion: signed.signBytesVersion === "v1" ? "v1" : "v2"
  });
  if (!check.valid) throw new Error(`local signature check failed: ${JSON.stringify(check)}`);

  console.log("Submitting to", CHAIN_ID, "via", REST);
  console.log("  sender      :", SENDER);
  console.log("  sequence    :", signed.sequence);
  console.log("  gas_limit   :", signed.gasLimit);
  console.log("  fee         :", `${signed.feeAmount}${signed.denom}`);
  console.log("  tx sha256   :", signed.txSha256);
  console.log("  local verify: valid");

  const result = await broadcastTx({ rest: REST, txBytes });
  console.log("\nBroadcast result");
  console.log("  txhash      :", result.txhash || "(none)");
  console.log("  code        :", result.code);
  console.log("  codespace   :", result.codespace || "(none)");
  console.log("  log         :", result.log || "(none)");
  console.log("  RESULT      :", result.code === 0 ? "ACCEPTED (mempool)" : "REJECTED");

  if (result.code === 0 && result.txhash) {
    console.log("\nConfirm on chain once included:");
    console.log(`  node verify-kem.mjs --tx ${result.txhash}`);
  } else {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("\nFAILED:", error.message);
  process.exitCode = 1;
});
