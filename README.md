# SurveySeal PQ — Post-Quantum Cadastral Dossier Demo

Demo-ready build verified on **2026-12-02**. The ML-KEM-1024 public key is already registered on
QoreChain Diana (tx `FABBFCBFC844E06D355D32C7D9C7C401E0EA81CBFB7C129D98FBBEBCC0C68E49`,
height `11121255`, algorithm_id `2`). No further blockchain transaction is needed for the demo.

SurveySeal validates cadastral survey dossiers deterministically, then seals the confidential
payload in the browser with QoreSeal to the registered post-quantum key read live from Diana.
The browser never holds a private key and never signs or broadcasts anything.

## Repository layout

```
SurveySeal-Local/
├─ generate-kem-key.mjs        # one-time ML-KEM key generation (already done)
├─ build-kem-tx.mjs            # builds MsgRegisterKEMKey tx (already used)
├─ sign-kem-tx.mjs             # local hybrid signer (not needed for demo)
├─ simulate-kem-tx.mjs         # tx simulation helper
├─ verify-kem.mjs              # key/tx verification helper
├─ broadcast-kem-tx.mjs        # guarded broadcaster (not needed for demo)
├─ lib/qore.mjs                # shared tx-building helpers (Node, CommonJS deps)
├─ kem-key-backup.json         # ENCRYPTED backup — never commit, copy, or serve
├─ register-kem-message.json   # registration artifact — do not modify
├─ kem-tx-unsigned.json        # signing artifact — do not modify
├─ kem-tx-signed.json          # signed artifact — do not modify
├─ kem-simulation.json         # simulation result
└─ web/                        # React + Vite frontend (the demo app)
   ├─ src/lib/qore.ts          # browser QoreSeal / REST integration
   ├─ src/components/          # views (Dashboard, Dossiers, New Survey, etc.)
   ├─ src/utils/validation.ts  # 5 deterministic cadastral checks
   └─ dist/                    # production build (generated)
```

`kem-key-backup.json` must stay outside `web/`. Never place it in `web/public` or any static
directory; only the encrypted public-key backup exists, and it is not needed by the app.

## Setup

Requirements: Node.js 24+.

```bash
cd web
npm install
npm run dev          # http://localhost:3000
```

Other scripts:

```bash
npm run lint         # tsc --noEmit
npm run build        # production build into web/dist
npm run preview      # preview the production build
```

Note: `esbuild` is pinned to `^0.28.0` to satisfy Vite 8's peer range. No `.env` file is needed;
the app contains no API keys or secrets.

The Node scripts in the project root are **not required** for the demo. Registration is already
complete. Do not re-run signing or broadcasting; those scripts may prompt for a mnemonic and are
irrelevant to the UI demonstration.

## Architecture

```
Browser (React)                                  QoreChain Diana (testnet REST)
┌──────────────────────────────┐                ┌───────────────────────────────┐
│ Chain status card            │  GET key       │ /qorechain/pqc/v1/kem/{addr}  │
│  ML-KEM-1024 + ML-DSA-87     │ ─────────────► │ PQC key status endpoint       │
│                              │                └───────────────────────────────┘
│ New Survey / Dossiers        │
│  deterministic validation    │
│                              │
│ Security Centre              │  GET key
│  resolveRecipient ───────────┼───────────────►
│  QoreSeal seal (mlkem mode)  │                (no POST, no signing, no tx)
│  parseEnvelope + SHA-256     │
│  envelope kept in React state│
│                              │
│ Public Verification          │
│  public fields + envelope    │
│  SHA-256 only                │
└──────────────────────────────┘
```

On-chain state used by the UI is read-only: the registered KEM public key and the ML-DSA-87
key status. Sealing is a local cryptographic operation that wraps the protected payload to the
recipient's ML-KEM-1024 public key with the purpose string `surveyseal:dossier:v1`. Public
metadata is bound as AAD; beacon coordinates, landowner identity, parcel identifier, raw file
hash, and notes go inside the ciphertext.

## Features

- **Dashboard**: status counts, recent activity, validation distribution.
- **Survey Dossiers**: filterable list and detail drawer.
- **New Survey**: PDF or JSON import, real Web Crypto SHA-256 of uploaded bytes, editable
  metadata and beacon schedule, explicit licensed-surveyor review gate.
- **Verification Centre**: 5 deterministic checks (required fields, CRS bounds/precision,
  duplicate beacons, polygon topology, surveyor review), re-run, field editing, review confirmation.
- **Security Centre**: live ML-KEM-1024 key status, real QoreSeal envelope creation, envelope
  digest verification, envelope download (base64), recipient policy, attestation payload preview,
  and independent source-file verification against the digest recorded by the dossier. The panel
  includes a clearly labelled in-memory tamper simulation that flips one byte in a copy of the
  uploaded bytes and shows a digest mismatch without altering the original file or dossier.
- **Public Verification**: lookup by survey reference; shows validation status, source SHA-256,
  and sealed-envelope digest; excludes all confidential fields.
- **Live chain status card**: KEM and signing key state with manual refresh and offline error state.

## Verified test results (2026-12-02)

| Test | Result | Evidence |
| --- | --- | --- |
| TypeScript `tsc --noEmit` | PASS | clean |
| Fresh production build | PASS | 810.87 kB JS, 34.15 kB CSS, 1.38 MB PDF worker |
| Phase 1 dependency/persistence scope | PASS | no new packages; no storage APIs added |
| Live ML-KEM-1024 key read | PASS | 1,568 bytes, SHA-256 `9673299e…892a`; ML-DSA-87 possession proven |
| JSON file import | PASS | 945 B uploaded, SHA-256 `34215c1e…7d8306` |
| Sample PDF import | PASS | 1 page extracted, SHA-256 `76134aff…039fe9` |
| Source-file verification — original | PASS | 904 B; uploaded SHA-256 `84d230f5…` matched the recorded digest |
| Source-file verification — modified copy | PASS | UI showed FAIL: uploaded `9c67cf6e…` vs recorded `84d230f5…` |
| Simulated in-memory tamper | PASS | byte 452 changed `0x30 → 0x31`; tampered SHA-256 `4ebf94c3…` shown as FAIL |
| Source verification — no recorded digest | PASS | synthetic CAD-2026-0104 showed unavailable notice; file input disabled |
| Original/dossier unchanged after tamper | PASS | fixture hash unchanged; re-upload PASS; sealed envelope SHA-256 unchanged |
| Existing seal/verify after Phase 1 | PASS | 2,542 B envelope, 870 B ciphertext, `mode=mlkem`, checksum match |
| Validation gate | PASS | New dossier HOLD before review; VERIFIED after confirmation |
| Seal sample dossier CAD-2026-0104 | PASS | 2,615 B envelope, 943 B ciphertext, SHA-256 `ef49402e…cf5e83` |
| Seal new dossier CAD-2026-0151 | PASS | 2,583 B envelope, 911 B ciphertext, SHA-256 `cb42f039…d67ce5` |
| Envelope verification | PASS | `mode=mlkem`, v1, 1 recipient, checksum match |
| Public Verification | PASS | sealed digest `cb42f039…` shown with source SHA-256 |
| Attestation preview | PASS | labelled “Preview — Not Anchored”; no transaction |
| Chain offline error | PASS | “Chain unreachable”, sealing disabled |
| Malformed JSON upload | PASS | red error: “is not valid JSON” |
| Navigation and drawer | PASS | all six sections reachable; drawer opens/closes |
| Refresh behaviour | PASS | state resets; no storage used |
| Secret scan of `src/` and `dist/` | PASS | no mnemonic, seed, backup, or key material strings |
| Signing/broadcast code in web bundle | PASS | none found |
| Network calls during seal | PASS | one GET for the KEM key; no POST/PUT |
| New transaction needed for demo | PASS | none; registration already committed |
| Sealing failure path | NOT TESTED | requires forcing a mid-seal failure |
| Tampered-envelope verification failure | NOT TESTED | no import/tamper UI exposed |
| Arbitrary real-world PDF upload | NOT TESTED | synthetic sample PDF used |
| Bulk coordinate paste UI | NOT TESTED | helper UI not exercised |
| Decryption / recipient envelope access | NOT IMPLEMENTED | requires recipient private key |

## Refresh behaviour

All application data lives in React state. A page refresh discards:

- dossiers created or imported in the session,
- field edits and re-run validation results,
- surveyor review confirmations and recipient toggles,
- sealed envelopes (ciphertext, base64, and SHA-256),
- activity feed entries,
- selected dossier, drawer state, list filter, and public lookup text.

After refresh the six synthetic sample dossiers return and the chain identity is fetched again.
Verified: `localStorage`, `sessionStorage`, and IndexedDB all remain empty. No insecure
persistence has been added.

## Security posture

- No private keys, mnemonics, passwords, or encrypted key backups in `web/` or `dist/`.
- No `.env` file and no API keys in the client; `.env.example` contains placeholders only.
- The only outbound API endpoint is `https://api-testnet.qore.host` (GET only). Google Fonts
  is loaded by the static HTML.
- The browser cannot sign or broadcast; no signing/broadcast code is present in the bundle.
- Attestation remains preview-only and is not anchored on-chain.

## Limitations (honest)

1. No persistence, accounts, authentication, or access control.
2. Sealing always targets one hard-coded demo recipient address; role toggles do not alter
   envelope recipients.
3. The sealed envelope is in-memory only; download is base64 text. Decryption requires the
   recipient's private key and is intentionally not in the browser.
4. No smart-contract attestation or on-chain survey record is implemented; the UI says so.
5. PDF extraction is heuristic; testing used synthetic PDFs.
6. Envelope AAD includes the review state, so re-running validation or editing data invalidates
   a seal by design; re-seal after changes.
7. Blob URLs for uploaded files are not revoked on unmount (minor memory retention).
8. Unused dependencies: `@google/genai`, `express`, `dotenv` (not bundled).
9. Bundle exceeds Vite's 500 kB warning threshold; no code splitting.
10. Vite config uses `__dirname` (warning only). Fonts are loaded from a CDN.
11. Demo depends on testnet REST availability; failures show an error state but there are no retries.
12. Synthetic data only; not a statutory cadastral record system.
13. Source-file verification compares an uploaded file against the digest recorded in the current
    browser session. It does not prove authorship, provenance, or blockchain anchoring, and it
    does not decrypt or inspect the ML-KEM ciphertext. The tamper demonstration is simulated on a
    separate in-memory copy. Synthetic JSON sample records have no recorded digest, so verification
    is shown as unavailable for them; use a dossier created from an uploaded PDF/JSON file.

## Provenance

Frontend UI sourced from the Gemini-generated repository `Skylord1222A/SurveySeal-Local`
at commit `587ba4aa1783475ad1d335bc52ada0511aeffd4a`, then integrated with the local
QoreSeal/QoreSign backend artifacts.

See `DEMO_SCRIPT.md` for the three-minute walkthrough and screenshot checklist.
