export type NavigationSection =
  | 'dashboard'
  | 'dossiers'
  | 'new-survey'
  | 'verification'
  | 'security'
  | 'public-verification';

export type VerificationOutcome = 'VERIFIED' | 'HOLD' | 'FLAGGED';

export type CheckOutcome = 'PASS' | 'WARN' | 'NOT AVAILABLE' | 'FAIL';

export type RecipientRole = 'Client' | 'Surveyor' | 'Auditor';

export type DossierFileFormat = 'JSON' | 'PDF';

export type CoordinateSystemCode =
  | 'EPSG:27700'
  | 'EPSG:4326'
  | 'EPSG:25830'
  | 'EPSG:32630';

export interface SurveyBeacon {
  id: string;
  x: number;
  y: number;
  elevation?: number;
  monumentType?: string;
}

export interface AuthorisedRecipient {
  role: RecipientRole;
  enabled: boolean;
  organisation: string;
  contactName: string;
  accessScope: string;
}

export interface ValidationCheckResult {
  key:
    | 'required_fields'
    | 'coordinate_format'
    | 'duplicate_beacons'
    | 'polygon_validity'
    | 'surveyor_attestation';
  label: string;
  outcome: CheckOutcome;
  summary: string;
  details: string[];
}

export interface ValidationReport {
  overallStatus: VerificationOutcome;
  evaluatedAt: string;
  checks: ValidationCheckResult[];
  polygonAreaSqMeters: number | null;
  polygonPerimeterMeters: number | null;
  beaconCount: number;
  summaryNote: string;
}

export interface SourceDocumentRecord {
  fileName: string;
  fileFormat: DossierFileFormat;
  fileSizeBytes: number;
  fileSizeLabel: string;
  associatedRevision: string;
  sha256Hash: string | null;
  hashStatus: 'Computed from original file bytes (SHA-256)' | 'Not computed (synthetic sample record)';
  storageScopeNote: string;
  blobUrl?: string;
  extractionSummary?: string;
  extractedPageCount?: number;
}

/**
 * Integration-ready descriptor for future QoreChain QoreSeal encryption
 * and public smart-contract attestation. In this frontend prototype stage,
 * all cryptographic and on-chain states remain explicitly unexecuted.
 */
export interface QoreSealIntegrationState {
  encryptionStatus:
    | 'Not Encrypted (Prototype)'
    | 'Payload Structured — Awaiting QoreSeal'
    | 'Sealed — QoreSeal Envelope (ML-KEM-1024)';
  integrityStatus:
    | 'Deterministic Schema Checked'
    | 'Awaiting Cryptographic Digest'
    | 'QoreSeal Envelope Digest Computed (SHA-256)';
  attestationStatus: 'Not Anchored — Smart Contract Disconnected';
  confidentialFieldsSegregated: boolean;
  publicMetadataFields: string[];
  protectedPayloadFields: string[];
  sealed?: SealedEnvelope;
}

export interface SealedEnvelope {
  envelopeId: string;
  envelopeBase64: string;
  envelopeSha256: string;
  bytes: number;
  mode: 'mlkem';
  version: number;
  recipientEntries: number;
  ciphertextBytes: number;
  recipientAddress: string;
  sealedAt: string;
  purpose: string;
  publicMetadataSha256: string;
}

export interface ChainKeyStatus {
  registered: boolean;
  algorithmId?: number;
  algorithmName?: string;
  publicKeyBytes?: number;
  keySha256?: string;
  registeredHeight?: string;
  keyType?: string;
  possessionProven?: boolean;
}

export interface ChainIdentity {
  address: string;
  chainId: string;
  fetchedAt: string;
  kem: ChainKeyStatus;
  pq: ChainKeyStatus;
  error?: string;
}

export interface SurveyDossier {
  id: string;
  surveyReference: string;
  projectName: string;
  locationLabel: string;
  publicMunicipality: string;
  revision: string;
  surveyDate: string;
  uploadedAt: string;
  fileName: string;
  fileFormat: DossierFileFormat;
  fileSizeLabel: string;
  sourceDocument: SourceDocumentRecord;
  crs: CoordinateSystemCode;
  licensedSurveyor: string;
  surveyorLicenceNo: string;
  parcelIdentifier: string;
  landownerConfidentialName: string;
  beacons: SurveyBeacon[];
  surveyorReviewConfirmed: boolean;
  surveyorReviewedAt?: string;
  surveyorReviewedBy?: string;
  recipients: AuthorisedRecipient[];
  validation: ValidationReport;
  qoreSeal: QoreSealIntegrationState;
  notes?: string;
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  surveyReference: string;
  dossierId: string;
  action: string;
  actor: string;
  outcome?: VerificationOutcome;
}

export interface ParsedSurveyUpload {
  surveyReference?: string;
  projectName?: string;
  locationLabel?: string;
  publicMunicipality?: string;
  revision?: string;
  crs?: CoordinateSystemCode;
  licensedSurveyor?: string;
  surveyorLicenceNo?: string;
  parcelIdentifier?: string;
  landownerConfidentialName?: string;
  beacons?: SurveyBeacon[];
  notes?: string;
}

export interface PdfExtractionResult {
  pageCount: number;
  emptyPageCount: number;
  rawText: string;
  pdfMetadata: {
    title?: string;
    author?: string;
    subject?: string;
    creator?: string;
    creationDate?: string;
  };
  extractedFields: {
    surveyReference?: string;
    projectName?: string;
    locationLabel?: string;
    revision?: string;
    crs?: CoordinateSystemCode;
    licensedSurveyor?: string;
    surveyorLicenceNo?: string;
    parcelIdentifier?: string;
    landownerConfidentialName?: string;
  };
  beacons: SurveyBeacon[];
  detectedFieldNames: string[];
  missingFieldNames: string[];
  warnings: string[];
}
