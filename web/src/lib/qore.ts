import { parseEnvelope, seal } from '@qorechain/qoreseal';
import { fetchKemKey, resolveRecipient } from '@qorechain/qoreseal/network';
import { fetchPqKeyStatus } from '@qorechain/qoresign/network';
import type { ChainIdentity, ChainKeyStatus, SealedEnvelope } from '../types/survey';

export const CHAIN_ID = 'qorechain-diana';
export const REST = 'https://api-testnet.qore.host';
export const DEMO_ADDRESS = 'qor1r0flugt280rq008scltupcpygkzwlurvg2mj04';
export const REGISTRATION_TX_HASH =
  'FABBFCBFC844E06D355D32C7D9C7C401E0EA81CBFB7C129D98FBBEBCC0C68E49';
export const SEAL_PURPOSE = 'surveyseal:dossier:v1';

const ALGORITHM_NAMES: Record<number, string> = {
  1: 'ML-DSA-87',
  2: 'ML-KEM-1024',
};

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(',')}}`;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as unknown as BufferSource);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function sha256Base64(bytes: Uint8Array): Promise<string> {
  return sha256Hex(bytes);
}

async function keyStatus(
  registered: boolean,
  algorithmId: number | undefined,
  publicKey: Uint8Array | undefined,
  extra: Partial<ChainKeyStatus> = {}
): Promise<ChainKeyStatus> {
  return {
    registered,
    algorithmId,
    algorithmName: algorithmId ? ALGORITHM_NAMES[algorithmId] : undefined,
    publicKeyBytes: publicKey?.length,
    keySha256: publicKey ? await sha256Hex(publicKey) : undefined,
    ...extra,
  };
}

export async function getChainIdentity(address: string = DEMO_ADDRESS): Promise<ChainIdentity> {
  const fetchedAt = new Date().toISOString();
  try {
    const [kem, pq] = await Promise.all([
      fetchKemKey({ rest: REST, address }),
      fetchPqKeyStatus({ rest: REST, address }),
    ]);
    return {
      address,
      chainId: CHAIN_ID,
      fetchedAt,
      kem: await keyStatus(kem.registered, kem.algorithmId, kem.publicKey, {
        registeredHeight: kem.registeredHeight ? String(kem.registeredHeight) : undefined,
      }),
      pq: await keyStatus(pq.registered, pq.algorithmId, pq.publicKey, {
        keyType: pq.keyType,
        possessionProven: pq.possessionProven,
      }),
    };
  } catch (error) {
    return {
      address,
      chainId: CHAIN_ID,
      fetchedAt,
      kem: { registered: false },
      pq: { registered: false },
      error: error instanceof Error ? error.message : 'Chain unavailable',
    };
  }
}

export interface SealDossierInput {
  address?: string;
  protectedPayload: unknown;
  publicMetadata: unknown;
}

export async function sealDossier(input: SealDossierInput): Promise<SealedEnvelope> {
  const address = input.address ?? DEMO_ADDRESS;
  const recipient = await resolveRecipient({ rest: REST, chainId: CHAIN_ID, address, mode: 'mlkem' });
  const plaintext = new TextEncoder().encode(stableStringify(input.protectedPayload));
  const aad = new TextEncoder().encode(stableStringify(input.publicMetadata));

  const envelope = seal({
    chainId: CHAIN_ID,
    purpose: SEAL_PURPOSE,
    recipients: [recipient],
    plaintext,
    aad,
    mode: 'mlkem',
  });
  const parsed = parseEnvelope(envelope);
  const envelopeSha256 = await sha256Hex(envelope);
  const sealedAt = new Date().toISOString();

  return {
    envelopeId: `env-${envelopeSha256.slice(0, 16)}`,
    envelopeBase64: bytesToBase64(envelope),
    envelopeSha256,
    bytes: envelope.length,
    mode: 'mlkem',
    version: parsed.version,
    recipientEntries: parsed.entries.length,
    ciphertextBytes: parsed.ciphertext.length,
    recipientAddress: address,
    sealedAt,
    purpose: SEAL_PURPOSE,
    publicMetadataSha256: await sha256Hex(aad),
  };
}

export interface EnvelopeVerification {
  valid: boolean;
  version: number;
  mode: string;
  recipientEntries: number;
  ciphertextBytes: number;
  envelopeSha256: string;
  checksumMatch: boolean;
}

export async function verifySealedEnvelope(
  envelopeBase64: string,
  expectedSha256?: string
): Promise<EnvelopeVerification> {
  const envelope = base64ToBytes(envelopeBase64);
  const parsed = parseEnvelope(envelope);
  const envelopeSha256 = await sha256Hex(envelope);
  const checksumMatch = expectedSha256 ? envelopeSha256 === expectedSha256 : true;
  const valid =
    checksumMatch &&
    parsed.mode === 'mlkem' &&
    parsed.entries.length === 1 &&
    parsed.ciphertext.length > 16;
  return {
    valid,
    version: parsed.version,
    mode: parsed.mode,
    recipientEntries: parsed.entries.length,
    ciphertextBytes: parsed.ciphertext.length,
    envelopeSha256,
    checksumMatch,
  };
}

export interface RegistrationTx {
  txhash: string;
  height: string;
  code: number;
  timestamp?: string;
  messageType?: string;
  sender?: string;
  algorithmId?: number;
}

export async function getRegistrationTx(hash: string = REGISTRATION_TX_HASH): Promise<RegistrationTx> {
  const response = await fetch(`${REST}/cosmos/tx/v1beta1/txs/${hash}`);
  if (!response.ok) throw new Error(`tx lookup failed: ${response.status}`);
  const body = await response.json();
  const txr = body.tx_response ?? {};
  const message = body.tx?.body?.messages?.[0] ?? {};
  return {
    txhash: String(txr.txhash ?? hash),
    height: String(txr.height ?? ''),
    code: Number(txr.code ?? 0),
    timestamp: txr.timestamp,
    messageType: message['@type'] ?? message.type_url,
    sender: message.sender,
    algorithmId: message.algorithm_id,
  };
}
