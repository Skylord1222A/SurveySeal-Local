
import { generateSealKeys } from "@qorechain/qoreseal";
import {
  randomBytes,
  scryptSync,
  createCipheriv
} from "node:crypto";
import { writeFileSync, existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

async function main() {
  const backupFile = "./kem-key-backup.json";

  if (existsSync(backupFile)) {
    throw new Error("Backup already exists. Stopping.");
  }

  const rl = createInterface({ input: stdin, output: stdout });

  try {
    const password = await rl.question("Create backup password (16+ characters): ");
    const confirmation = await rl.question("Enter the same password again: ");

    if (password.length < 16 || password !== confirmation) {
      throw new Error("Passwords do not match or are too short.");
    }

    const keys = generateSealKeys();
    const seed = Buffer.from(keys.seed);
    const publicKey = Buffer.from(keys.mlkemPublicKey);

    if (seed.length !== 32 || publicKey.length !== 1568) {
      throw new Error("Unexpected key lengths. Stopping.");
    }

    const salt = randomBytes(16);
    const iv = randomBytes(12);

    const encryptionKey = scryptSync(password, salt, 32);
    const cipher = createCipheriv("aes-256-gcm", encryptionKey, iv);

    cipher.setAAD(Buffer.from("SurveySealPQ-MLKEM-seed-v1"));

    const encrypted = Buffer.concat([
      cipher.update(seed),
      cipher.final()
    ]);

    const backup = {
      format: "SurveySealPQ encrypted key backup v1",
      algorithm: "ML-KEM-1024",
      algorithm_id: 2,
      public_key_base64: publicKey.toString("base64"),
      kdf: "scrypt",
      salt: salt.toString("base64"),
      cipher: "AES-256-GCM",
      iv: iv.toString("base64"),
      tag: cipher.getAuthTag().toString("base64"),
      encrypted_seed: encrypted.toString("base64")
    };

    writeFileSync(
      backupFile,
      JSON.stringify(backup, null, 2),
      { flag: "wx", mode: 0o600 }
    );

    console.log("\nKey generated successfully.");
    console.log("Algorithm: ML-KEM-1024");
    console.log("Public key length:", publicKey.length, "bytes");
    console.log("Encrypted backup:", backupFile);
    console.log("\nPUBLIC KEY (Base64):");
    console.log(publicKey.toString("base64"));
    console.log("\nNo transaction was submitted.");
  } finally {
    rl.close();
  }
}

main().catch(error => {
  console.error("\nSTOPPED:", error.message);
  process.exitCode = 1;
});
