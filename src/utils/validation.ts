import {
  CheckOutcome,
  CoordinateSystemCode,
  SurveyBeacon,
  SurveyDossier,
  ValidationCheckResult,
  ValidationReport,
  VerificationOutcome,
} from '../types/survey';

export const CRS_METADATA: Record<
  CoordinateSystemCode,
  {
    name: string;
    unit: 'metres' | 'degrees';
    xLabel: string;
    yLabel: string;
    xMin: number;
    xMax: number;
    yMin: number;
    yMax: number;
  }
> = {
  'EPSG:27700': {
    name: 'OSGB36 / British National Grid',
    unit: 'metres',
    xLabel: 'Easting (m)',
    yLabel: 'Northing (m)',
    xMin: 0,
    xMax: 700000,
    yMin: 0,
    yMax: 1300000,
  },
  'EPSG:4326': {
    name: 'WGS 84 Geographic',
    unit: 'degrees',
    xLabel: 'Longitude (°)',
    yLabel: 'Latitude (°)',
    xMin: -180,
    xMax: 180,
    yMin: -90,
    yMax: 90,
  },
  'EPSG:25830': {
    name: 'ETRS89 / UTM Zone 30N',
    unit: 'metres',
    xLabel: 'Easting (m)',
    yLabel: 'Northing (m)',
    xMin: 166000,
    xMax: 834000,
    yMin: 0,
    yMax: 9330000,
  },
  'EPSG:32630': {
    name: 'WGS 84 / UTM Zone 30N',
    unit: 'metres',
    xLabel: 'Easting (m)',
    yLabel: 'Northing (m)',
    xMin: 166000,
    xMax: 834000,
    yMin: 0,
    yMax: 9330000,
  },
};

function pointsMatch(a: SurveyBeacon, b: SurveyBeacon, tolerance = 0.001): boolean {
  return Math.abs(a.x - b.x) < tolerance && Math.abs(a.y - b.y) < tolerance;
}

function segmentsIntersect(
  p1: SurveyBeacon,
  p2: SurveyBeacon,
  p3: SurveyBeacon,
  p4: SurveyBeacon
): boolean {
  const onSegment = (p: SurveyBeacon, q: SurveyBeacon, r: SurveyBeacon) =>
    q.x <= Math.max(p.x, r.x) &&
    q.x >= Math.min(p.x, r.x) &&
    q.y <= Math.max(p.y, r.y) &&
    q.y >= Math.min(p.y, r.y);

  const orient = (a: SurveyBeacon, b: SurveyBeacon, c: SurveyBeacon) => {
    const val = (b.y - a.y) * (c.x - b.x) - (b.x - a.x) * (c.y - b.y);
    if (Math.abs(val) < 1e-10) return 0;
    return val > 0 ? 1 : 2;
  };

  const o1 = orient(p1, p2, p3);
  const o2 = orient(p1, p2, p4);
  const o3 = orient(p3, p4, p1);
  const o4 = orient(p3, p4, p2);

  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSegment(p1, p3, p2)) return true;
  if (o2 === 0 && onSegment(p1, p4, p2)) return true;
  if (o3 === 0 && onSegment(p3, p1, p4)) return true;
  if (o4 === 0 && onSegment(p3, p2, p4)) return true;

  return false;
}

function computePolygonMetrics(
  vertices: SurveyBeacon[],
  crs: CoordinateSystemCode
): { areaSqMeters: number | null; perimeterMeters: number | null } {
  if (vertices.length < 3) {
    return { areaSqMeters: null, perimeterMeters: null };
  }

  let ring = [...vertices];
  if (ring.length > 3 && pointsMatch(ring[0], ring[ring.length - 1])) {
    ring = ring.slice(0, -1);
  }
  if (ring.length < 3) {
    return { areaSqMeters: null, perimeterMeters: null };
  }

  let sum = 0;
  let perimeter = 0;
  const isDegrees = CRS_METADATA[crs].unit === 'degrees';
  const latFactor = isDegrees ? 111320 : 1;
  const avgLatRad = isDegrees
    ? ((ring.reduce((acc, p) => acc + p.y, 0) / ring.length) * Math.PI) / 180
    : 0;
  const lonFactor = isDegrees ? 111320 * Math.cos(avgLatRad) : 1;

  for (let i = 0; i < ring.length; i++) {
    const curr = ring[i];
    const next = ring[(i + 1) % ring.length];
    const x1 = curr.x * lonFactor;
    const y1 = curr.y * latFactor;
    const x2 = next.x * lonFactor;
    const y2 = next.y * latFactor;
    sum += x1 * y2 - x2 * y1;
    perimeter += Math.hypot(x2 - x1, y2 - y1);
  }

  return {
    areaSqMeters: Math.abs(sum) / 2,
    perimeterMeters: perimeter,
  };
}

export interface ValidationInput {
  surveyReference: string;
  projectName: string;
  locationLabel: string;
  revision: string;
  crs: CoordinateSystemCode;
  licensedSurveyor: string;
  parcelIdentifier: string;
  fileFormat: 'JSON' | 'PDF';
  beacons: SurveyBeacon[];
  surveyorReviewConfirmed: boolean;
  surveyorReviewedBy?: string;
}

export function runDeterministicValidation(input: ValidationInput): ValidationReport {
  const checks: ValidationCheckResult[] = [];
  const crsSpec = CRS_METADATA[input.crs];

  // 1. Required Fields Check (Missing essential info -> WARN / HOLD, never FAIL / FLAGGED)
  const missingFields: string[] = [];
  if (!input.surveyReference.trim()) missingFields.push('Survey reference');
  if (!input.projectName.trim()) missingFields.push('Project name');
  if (!input.locationLabel.trim()) missingFields.push('Location label');
  if (!input.revision.trim()) missingFields.push('Revision identifier');
  if (!input.licensedSurveyor.trim()) missingFields.push('Licensed surveyor attribution');
  if (!input.parcelIdentifier.trim()) missingFields.push('Parcel identifier');

  const refPattern = /^[A-Z]{2,6}-\d{4}-\d{3,5}$/;
  const refWarning =
    input.surveyReference.trim().length > 0 && !refPattern.test(input.surveyReference.trim());

  let requiredOutcome: CheckOutcome = 'PASS';
  const requiredDetails: string[] = [];

  if (missingFields.length > 0) {
    requiredOutcome = 'WARN';
    requiredDetails.push(
      `Essential information unavailable or incomplete: ${missingFields.join(', ')}. Complete these fields to clear HOLD status.`
    );
  } else if (refWarning) {
    requiredOutcome = 'WARN';
    requiredDetails.push(
      `Survey reference "${input.surveyReference}" does not follow standard CAD-YYYY-NNNN format.`
    );
  } else {
    requiredDetails.push(
      'Survey reference, project title, revision, parcel ID, and surveyor attribution are present.'
    );
  }

  checks.push({
    key: 'required_fields',
    label: 'Required Dossier Fields',
    outcome: requiredOutcome,
    summary:
      requiredOutcome === 'PASS'
        ? 'All mandatory cadastral metadata fields supplied.'
        : missingFields.length > 0
          ? `${missingFields.length} essential field(s) missing — held for completion.`
          : 'Fields complete; non-standard reference format.',
    details: requiredDetails,
  });

  // 2. Coordinate Formatting Check
  const beacons = input.beacons ?? [];
  const hasCoordinates = beacons.length > 0;
  const coordErrors: string[] = [];
  const coordWarnings: string[] = [];

  if (hasCoordinates) {
    beacons.forEach((b, idx) => {
      if (!b.id || !b.id.trim()) {
        coordErrors.push(`Vertex #${idx + 1} is missing a beacon identifier.`);
      }
      if (!Number.isFinite(b.x) || !Number.isFinite(b.y)) {
        coordErrors.push(`Beacon ${b.id || `#${idx + 1}`} contains non-numeric coordinates.`);
        return;
      }
      if (b.x < crsSpec.xMin || b.x > crsSpec.xMax || b.y < crsSpec.yMin || b.y > crsSpec.yMax) {
        coordErrors.push(
          `Beacon ${b.id} (${b.x}, ${b.y}) falls outside valid ${input.crs} (${crsSpec.name}) bounds.`
        );
      }
      const xDecimals = (b.x.toString().split('.')[1] || '').length;
      const yDecimals = (b.y.toString().split('.')[1] || '').length;
      if (crsSpec.unit === 'metres' && (xDecimals < 1 || yDecimals < 1)) {
        coordWarnings.push(
          `Beacon ${b.id} lacks sub-metre decimal precision (${b.x}, ${b.y}).`
        );
      }
    });
  }

  const coordOutcome: CheckOutcome = !hasCoordinates
    ? 'NOT AVAILABLE'
    : coordErrors.length > 0
      ? 'FAIL'
      : coordWarnings.length > 0
        ? 'WARN'
        : 'PASS';

  checks.push({
    key: 'coordinate_format',
    label: 'Coordinate Formatting & CRS Bounds',
    outcome: coordOutcome,
    summary:
      coordOutcome === 'NOT AVAILABLE'
        ? 'Coordinate data not available in dossier; geometry cannot be checked until coordinates are supplied.'
        : coordOutcome === 'PASS'
          ? `${beacons.length} beacons validated within ${input.crs} (${crsSpec.name}).`
          : coordOutcome === 'WARN'
            ? coordWarnings[0]
            : `${coordErrors.length} coordinate formatting or CRS bound error(s) detected.`,
    details:
      coordOutcome === 'NOT AVAILABLE'
        ? [
            input.fileFormat === 'PDF'
              ? 'No structured beacon coordinate table was extracted from the PDF. Enter coordinates manually or upload a companion JSON schedule.'
              : 'No beacon coordinate array is present in this dossier.',
          ]
        : coordErrors.length > 0
          ? coordErrors
          : coordWarnings.length > 0
            ? coordWarnings
            : [`All coordinates conform to ${input.crs} numeric range and precision rules.`],
  });

  // 3. Duplicate Beacons Check
  const duplicateDetails: string[] = [];
  if (hasCoordinates) {
    const idIndices = new Map<string, number[]>();
    beacons.forEach((b, idx) => {
      const normalized = b.id.trim().toUpperCase();
      if (!normalized) return;
      const list = idIndices.get(normalized) ?? [];
      list.push(idx);
      idIndices.set(normalized, list);
    });

    const isClosedRing =
      beacons.length >= 4 &&
      pointsMatch(beacons[0], beacons[beacons.length - 1]) &&
      beacons[0].id.trim().toUpperCase() === beacons[beacons.length - 1].id.trim().toUpperCase();

    idIndices.forEach((indices, id) => {
      const validClosingDuplicate =
        isClosedRing && indices.length === 2 && indices[0] === 0 && indices[1] === beacons.length - 1;
      if (indices.length > 1 && !validClosingDuplicate) {
        duplicateDetails.push(
          `Duplicate beacon identifier "${id}" found at vertex positions ${indices.map((i) => i + 1).join(', ')}.`
        );
      }
    });

    const tolerance = crsSpec.unit === 'degrees' ? 1e-7 : 0.001;
    for (let i = 0; i < beacons.length; i++) {
      for (let j = i + 1; j < beacons.length; j++) {
        const isClosingPair = isClosedRing && i === 0 && j === beacons.length - 1;
        if (isClosingPair) continue;
        if (pointsMatch(beacons[i], beacons[j], tolerance)) {
          duplicateDetails.push(
            `Beacons ${beacons[i].id} and ${beacons[j].id} share identical coordinates (${beacons[i].x}, ${beacons[i].y}).`
          );
        }
      }
    }
  }

  const dupOutcome: CheckOutcome = !hasCoordinates
    ? 'NOT AVAILABLE'
    : duplicateDetails.length > 0
      ? 'FAIL'
      : 'PASS';

  checks.push({
    key: 'duplicate_beacons',
    label: 'Duplicate Beacon Detection',
    outcome: dupOutcome,
    summary:
      dupOutcome === 'NOT AVAILABLE'
        ? 'Duplicate beacon check not available until coordinate table is supplied.'
        : dupOutcome === 'PASS'
          ? 'All interior boundary beacons have unique IDs and distinct coordinates.'
          : `${duplicateDetails.length} duplicate beacon collision(s) detected.`,
    details:
      dupOutcome === 'NOT AVAILABLE'
        ? ['Skipped because no structured beacon coordinate array has been provided.']
        : duplicateDetails.length > 0
          ? duplicateDetails
          : ['No duplicate beacon identifiers or overlapping monument coordinates found.'],
  });

  // 4. Polygon Validity Check
  const polyErrors: string[] = [];
  const polyWarnings: string[] = [];
  let areaSqMeters: number | null = null;
  let perimeterMeters: number | null = null;

  if (hasCoordinates) {
    const isClosed = beacons.length >= 4 && pointsMatch(beacons[0], beacons[beacons.length - 1]);
    const uniqueRing = isClosed ? beacons.slice(0, -1) : beacons;

    if (uniqueRing.length < 3) {
      polyErrors.push(
        `Polygon contains only ${uniqueRing.length} distinct vertex/vertices; minimum 3 required for a closed parcel.`
      );
    } else {
      if (!isClosed) {
        polyWarnings.push(
          `Boundary ring is not explicitly closed (last vertex ${beacons[beacons.length - 1].id} does not repeat opening beacon ${beacons[0].id}).`
        );
      }

      const metrics = computePolygonMetrics(beacons, input.crs);
      areaSqMeters = metrics.areaSqMeters;
      perimeterMeters = metrics.perimeterMeters;

      if (areaSqMeters !== null && areaSqMeters < 1) {
        polyErrors.push('Computed parcel area is near zero (collinear or degenerate vertices).');
      }

      const n = uniqueRing.length;
      for (let i = 0; i < n; i++) {
        const a1 = uniqueRing[i];
        const a2 = uniqueRing[(i + 1) % n];
        for (let j = i + 1; j < n; j++) {
          if (Math.abs(i - j) <= 1 || (i === 0 && j === n - 1)) continue;
          const b1 = uniqueRing[j];
          const b2 = uniqueRing[(j + 1) % n];
          if (segmentsIntersect(a1, a2, b1, b2)) {
            polyErrors.push(
              `Self-intersection detected between boundary edge ${a1.id}–${a2.id} and edge ${b1.id}–${b2.id}.`
            );
          }
        }
      }
    }
  }

  const polyOutcome: CheckOutcome = !hasCoordinates
    ? 'NOT AVAILABLE'
    : polyErrors.length > 0
      ? 'FAIL'
      : polyWarnings.length > 0
        ? 'WARN'
        : 'PASS';

  checks.push({
    key: 'polygon_validity',
    label: 'Parcel Polygon Geometry',
    outcome: polyOutcome,
    summary:
      polyOutcome === 'NOT AVAILABLE'
        ? 'Polygon topology check not available without boundary coordinates.'
        : polyOutcome === 'PASS'
          ? `Closed simple polygon verified (${areaSqMeters ? `${areaSqMeters.toLocaleString(undefined, { maximumFractionDigits: 1 })} m²` : 'valid ring'}).`
          : polyOutcome === 'WARN'
            ? polyWarnings[0]
            : `${polyErrors.length} geometric topology error(s) found.`,
    details:
      polyOutcome === 'NOT AVAILABLE'
        ? ['Geometry closure and self-intersection checks require at least 3 coordinate vertices.']
        : polyErrors.length > 0
          ? polyErrors
          : polyWarnings.length > 0
            ? polyWarnings
            : ['Simple non-intersecting closed boundary ring confirmed.'],
  });

  // 5. Required Professional Review & Attestation Gate
  const reviewOutcome: CheckOutcome = input.surveyorReviewConfirmed ? 'PASS' : 'WARN';
  checks.push({
    key: 'surveyor_attestation',
    label: 'Licensed Surveyor Review & Attestation',
    outcome: reviewOutcome,
    summary: input.surveyorReviewConfirmed
      ? `Explicit surveyor review confirmed${input.surveyorReviewedBy ? ` (${input.surveyorReviewedBy})` : ''}.`
      : 'Pending explicit licensed surveyor review and confirmation — required before VERIFIED status.',
    details: input.surveyorReviewConfirmed
      ? ['Surveyor explicitly reviewed dossier fields, coordinates, and source document integrity.']
      : [
          'Surveyor review is never confirmed automatically upon upload or PDF extraction.',
          'Dossier remains on HOLD until an explicit confirmation action is recorded.',
        ],
  });

  // Overall Status Rules:
  // - FLAGGED only when an actual deterministic validation failure (FAIL) is detected.
  // - HOLD when essential information is unavailable (NOT AVAILABLE), incomplete, or pending surveyor review (WARN).
  // - VERIFIED only when ALL deterministic checks pass AND explicit surveyor review is confirmed.
  const hasFail = checks.some((c) => c.outcome === 'FAIL');
  const hasWarnOrUnavailable = checks.some(
    (c) => c.outcome === 'WARN' || c.outcome === 'NOT AVAILABLE'
  );
  const deterministicDataPassed = checks
    .filter((c) => c.key !== 'surveyor_attestation')
    .every((c) => c.outcome === 'PASS');

  let overallStatus: VerificationOutcome = 'VERIFIED';
  let summaryNote =
    'All deterministic checks passed and explicit licensed surveyor review has been confirmed.';

  if (hasFail) {
    overallStatus = 'FLAGGED';
    summaryNote =
      'An actual deterministic validation failure was detected in supplied data. Correct the failing coordinates or geometry before proceeding.';
  } else if (hasWarnOrUnavailable) {
    overallStatus = 'HOLD';
    if (!hasCoordinates) {
      summaryNote =
        'Essential coordinate information is unavailable. Dossier is placed on HOLD pending coordinate entry and surveyor review (not a geometry failure).';
    } else if (deterministicDataPassed && !input.surveyorReviewConfirmed) {
      summaryNote =
        'Deterministic data checks passed, but dossier remains on HOLD until explicit licensed surveyor review and confirmation is recorded.';
    } else {
      summaryNote =
        'No deterministic failures detected, but missing fields, warnings, or pending surveyor review place this dossier on HOLD.';
    }
  }

  return {
    overallStatus,
    evaluatedAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
    checks,
    polygonAreaSqMeters: areaSqMeters,
    polygonPerimeterMeters: perimeterMeters,
    beaconCount: beacons.length,
    summaryNote,
  };
}

export function formatArea(areaSqMeters: number | null): string {
  if (areaSqMeters === null) return 'N/A';
  if (areaSqMeters >= 10000) {
    return `${(areaSqMeters / 10000).toFixed(3)} ha (${Math.round(areaSqMeters).toLocaleString()} m²)`;
  }
  return `${areaSqMeters.toLocaleString(undefined, { maximumFractionDigits: 1 })} m²`;
}

export function getDossierSummaryStats(dossiers: SurveyDossier[]) {
  return {
    total: dossiers.length,
    verified: dossiers.filter((d) => d.validation.overallStatus === 'VERIFIED').length,
    hold: dossiers.filter((d) => d.validation.overallStatus === 'HOLD').length,
    flagged: dossiers.filter((d) => d.validation.overallStatus === 'FLAGGED').length,
  };
}
