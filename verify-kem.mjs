import { fetchKemKey } from "@qorechain/qoreseal/network";
import { evaluateLayerState } from "@qorechain/qoresign";
import { fetchCommittedExtensionTypeUrls } from "@qorechain/qoresign/network";
import { CHAIN_ID, REST, getJson, loadBackupPublicKey, parseFlags } from "./lib/qore.mjs";

const SENDER = "qor1r0flugt280rq008scltupcpygkzwlurvg2mj04";

function sameBytes(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

async function main() {
  const flags = parseFlags(process.argv.slice(2));
  const { publicKey: expected } = loadBackupPublicKey();

  const kem = await fetchKemKey({ rest: REST, address: SENDER });
  const matches = kem.registered && sameBytes(kem.publicKey, expected);

  console.log("KEM registry check on", CHAIN_ID);
  console.log("  address        :", SENDER);
  console.log("  registered     :", kem.registered);
  console.log("  algorithm_id   :", kem.algorithmId ?? "(none)");
  console.log("  algorithm_name :", kem.algorithmName ?? "(none)");
  console.log("  registered_at  :", kem.registeredHeight ?? "(none)");
  console.log("  public_key     :", kem.publicKey ? `${kem.publicKey.length} bytes` : "(none)");
  console.log("  matches backup :", matches);
  console.log("  RESULT         :", matches ? "PASS" : "FAIL");

  if (typeof flags.tx === "string") {
    const { tx_response: txr } = await getJson(`/cosmos/tx/v1beta1/txs/${encodeURIComponent(flags.tx)}`);
    const urls = await fetchCommittedExtensionTypeUrls({ rest: REST, txhash: flags.tx });
    const layer = evaluateLayerState({
      lane: "native",
      onQoreChain: true,
      signedWithPqLayer: true,
      committedExtensionTypeUrls: urls
    });
    console.log("\nTransaction", flags.tx);
    console.log("  height         :", txr.height);
    console.log("  code           :", txr.code);
    console.log("  gas_used       :", txr.gas_used);
    console.log("  extension URLs :", urls ? urls.join(", ") : "(unavailable)");
    console.log("  pqc layer      :", layer);
    console.log("  tx RESULT      :", txr.code === 0 && matches ? "PASS" : "FAIL");
  }

  if (!matches) process.exitCode = 1;
}

main().catch((error) => {
  console.error("\nFAILED:", error.message);
  process.exitCode = 1;
});
