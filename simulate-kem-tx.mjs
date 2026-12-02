import { writeFileSync } from "node:fs";
import {
  hasExactSimulation,
  isSignBytesRefusal,
  simulateTx,
  suggestGasLimit
} from "@qorechain/qoresign/network";
import { describeKemRegistryError, isQoreSealError } from "@qorechain/qoreseal";
import { CHAIN_ID, REST, b64ToBytes, parseFlags, readJson, sha256Hex } from "./lib/qore.mjs";

const IN = "./kem-tx-signed.json";
const OUT = "./kem-simulation.json";

function explain(error) {
  console.error("\nSIMULATION REFUSED");
  if (error.code) console.error("  code    :", error.code);
  if (error.details) {
    const { code, codespace, log } = error.details;
    if (codespace) console.error("  codespace:", codespace);
    if (code !== undefined) console.error("  chain code:", code);
    if (log) console.error("  log     :", log);
    const hint = codespace ? describeKemRegistryError(codespace, Number(code)) : undefined;
    if (hint) console.error("  meaning :", hint);
  } else {
    console.error(" ", error.message);
  }
}

async function main() {
  parseFlags(process.argv.slice(2));
  const signed = readJson(IN);
  if (signed.chainId !== CHAIN_ID) throw new Error(`signed tx chain ${signed.chainId} is not ${CHAIN_ID}`);

  const txBytes = b64ToBytes(signed.txBytes);
  if (sha256Hex(txBytes) !== signed.txSha256) throw new Error("signed tx checksum mismatch");

  const exact = await hasExactSimulation({ rest: REST });
  console.log("Simulating on", CHAIN_ID, "via", REST);
  console.log("  tx sha256  :", signed.txSha256);
  console.log("  gas limit  :", signed.gasLimit);
  console.log("  exact sim  :", exact);

  try {
    const result = await simulateTx({ rest: REST, txBytes, exactSimulation: exact });
    const suggested = suggestGasLimit(result.gasUsed, exact);

    const deltas = {};
    for (const [addr, coins] of Object.entries(result.balanceDeltas)) {
      deltas[addr] = Object.fromEntries(Object.entries(coins).map(([d, v]) => [d, String(v)]));
    }

    const artifact = {
      tool: "surveyseal-kem-register",
      chainId: CHAIN_ID,
      rest: REST,
      txSha256: signed.txSha256,
      exactSimulation: exact,
      gasUsed: String(result.gasUsed),
      suggestedGasLimit: String(suggested),
      balanceDeltas: deltas,
      eventTypes: [...new Set(result.events.map((e) => e.type))],
      createdAt: new Date().toISOString()
    };
    writeFileSync(OUT, JSON.stringify(artifact, null, 2));

    console.log("\nSIMULATION PASSED");
    console.log("  gas used          :", artifact.gasUsed);
    console.log("  suggested gas     :", artifact.suggestedGasLimit);
    console.log("  event types       :", artifact.eventTypes.join(", ") || "(none)");
    console.log("  output            :", OUT);

    if (suggested > BigInt(signed.gasLimit)) {
      console.log("\nSuggested gas exceeds the signed limit. Re-sign before broadcast:");
      console.log(`  node sign-kem-tx.mjs --gas ${suggested}`);
    } else {
      console.log(`\nSigned gas limit is sufficient (suggested ${suggested}).`);
      if (suggested < BigInt(signed.gasLimit)) {
        console.log(`Optional: re-sign at --gas ${suggested} to lower the fee.`);
        console.log("  node sign-kem-tx.mjs --gas", suggested.toString());
      }
      console.log("Next (explicit, spends gas): node broadcast-kem-tx.mjs --confirm");
    }
  } catch (error) {
    explain(error);
    if (isSignBytesRefusal({ code: Number(error.details?.code), codespace: error.details?.codespace })) {
      console.error("\n  hint    : sign-bytes version mismatch; rebuild with node build-kem-tx.mjs");
    }
    if (isQoreSealError(error)) console.error("  seal    :", error.message);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("\nFAILED:", error.message);
  process.exitCode = 1;
});
