# SurveySeal PQ — 3-Minute Demo Script

## Pre-demo checklist (5 minutes before)

- [ ] `cd web && npm run dev` → confirm http://localhost:3000 loads.
- [ ] Confirm network access to `https://api-testnet.qore.host`.
- [ ] Confirm the left status card shows **ML-KEM-1024** and **ML-DSA-87 · possession proven**.
      If not, click the refresh icon once.
- [ ] Reload the page so the demo starts from the six sample dossiers (state is in-memory only).
- [ ] Have a local JSON dossier fixture ready (recommended), or use **Test Sample PDF (Full)**.
      The built-in **Valid JSON** button is a synthetic template with no recorded source digest,
      so it cannot demonstrate source-file verification.
- [ ] Do not open the root `kem-key-backup.json` or any signing script during the demo.

Suggested viewport: maximised desktop window so the sidebar and status card are visible.
The app is responsive, but the desktop sidebar tells the chain story best.

## Timeline (3:00)

**0:00–0:20 — Open and frame**
- Show the Dashboard and the sidebar card: `QoreChain · qorechain-diana`, KEM key
  `ML-KEM-1024 · 1,568 bytes · SHA-256 9673299e…`, `ML-DSA-87 · possession proven`.
- One line: “The recipient's post-quantum key is already registered on testnet; the browser
  only reads it.”

**0:20–0:50 — Create/import a dossier**
- Click **Create New Survey**.
- Upload the local JSON fixture (or **Test Sample PDF (Full)**). Do not use the built-in
  **Valid JSON** template for the source-verification step.
- Point out the real SHA-256 digest and byte count computed from the uploaded bytes.
- Briefly show the editable metadata and beacon schedule.

**0:50–1:20 — Validate and confirm review**
- Tick **Explicit Licensed Surveyor Review & Attestation Confirmation**.
- Click **Start Validation**.
- In the Verification Centre, show VERIFIED and the five checks: required fields, CRS bounds,
  duplicate beacons, polygon geometry, surveyor review.
- Mention the gate: without confirmation the dossier is HOLD, not VERIFIED.

**1:20–2:10 — Seal and verify evidence**
- Open **Security Centre**. Show the live KEM banner (1,568-byte key, full SHA-256).
- Click **Seal Dossier (QoreSeal)**.
- Call out: envelope size (~2.6 KB), ciphertext size (~0.9 KB), envelope SHA-256, and
  `1 ML-KEM-1024 recipient`.
- Click **Verify Sealed Envelope** → “Envelope verified — ML-KEM-1024 seal intact”,
  `mode=mlkem · v1 · checksum match`.
- Optional: download the envelope (base64 text).
- In **Independent Source-File Verification**, upload the same original file → **PASS**; point
  out that the uploaded digest matches the digest recorded by the dossier.
- Click **Simulate Tampering (1 Byte)** → **FAIL**. State that only a separate in-memory copy was
  modified; the original file, dossier, recorded digest, and sealed envelope are unchanged.
  This is a simulated modification, not a decryption or ciphertext check.

**2:10–2:35 — Public Verification**
- Open **Public Verification**, look up the dossier reference.
- Show: public municipality, revision, VERIFIED status, source SHA-256, and
  “QoreSeal envelope sealed for ML-KEM-1024 recipient (SHA-256 …)”.
- Emphasise: coordinates, landowner identity, parcel identifier, and raw files are excluded.

**2:35–2:50 — Attestation preview (not on-chain)**
- Back in Security Centre, click **Inspect Attestation Payload**.
- Read the heading: “Preview — Not Anchored”.
- Say: “Attestation is deliberately preview-only. No survey attestation transaction is
  signed or broadcast, and this demo needs no new blockchain transaction.”

**2:50–3:00 — Close**
- One line on architecture: browser seals locally; the only network call is a GET for the
  public key; private keys never enter the browser.
- One line on limitations: session-only state, no decryption UI, no on-chain attestation. Source
  verification matches only the digest recorded in this session and cannot prove authorship or
  provenance.
- Offer questions.

## Fallback paths

- **Chain unreachable**: the Security Centre shows “Chain unreachable …” and disables sealing.
  Continue with validation and explain the error state; do not retry aggressively.
- **Malformed JSON**: uploader shows a red “is not valid JSON” error — use it to show input
  validation, then load **Valid JSON**.
- **Already sealed**: click **Re-seal Dossier (QoreSeal)**; each seal produces a new envelope.
- **Source verification unavailable**: the selected dossier is a synthetic sample with no
  recorded digest. Create/import a PDF or JSON file first, or use the preserved PDF download from
  a dossier created with **Test Sample PDF (Full)**.
- **Unexpected state**: reload the page. Demo data resets to the six samples; identity reloads.

## Screenshots needed for submission

Capture at 1440 px wide or larger, full browser window, no personal tabs visible.

1. `01-dashboard-live-chain-status.png` — Dashboard with the sidebar KEM/PQC status card.
2. `02-new-survey-import-sha256.png` — Uploaded JSON with file SHA-256 and parsed vertex count.
3. `03-surveyor-review-gate.png` — Step 4 confirmation checkbox and HOLD→VERIFIED explanation.
4. `04-verification-verified.png` — Verification Centre with VERIFIED and the five checks.
5. `05-security-sealed-envelope.png` — Security Centre after sealing: size, ciphertext, SHA-256.
6. `06-envelope-verified.png` — “Envelope verified — ML-KEM-1024 seal intact” with checksum match.
7. `07-source-verification-pass.png` — Source-file PASS with uploaded and recorded digests.
8. `08-source-tamper-fail.png` — Simulated tamper FAIL; original digest shown unchanged.
9. `09-public-verification.png` — Public record with sealed-envelope digest and privacy note.
10. `10-attestation-preview.png` — “Public Smart-Contract Attestation Payload (Preview — Not Anchored)”.
11. `11-chain-offline-state.png` *(optional)* — “Chain unreachable” banner with sealing disabled.

Tips:
- Include the URL bar (`localhost:3000`) to show it is the running app.
- For 05/06, keep the envelope SHA-256 legible; hashes change on every seal.
- For 07/08, show both the uploaded and recorded digests, and label the FAIL as simulated.
- Avoid capturing the project root or any signing/backup artifacts.
