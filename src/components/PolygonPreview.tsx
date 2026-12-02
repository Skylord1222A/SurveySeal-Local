import { CoordinateSystemCode, SurveyBeacon, VerificationOutcome } from '../types/survey';

interface PolygonPreviewProps {
  beacons: SurveyBeacon[];
  crs: CoordinateSystemCode;
  status: VerificationOutcome;
  title?: string;
}

export function PolygonPreview({ beacons, crs, status, title }: PolygonPreviewProps) {
  if (!beacons || beacons.length < 2) {
    return (
      <div className="flex flex-col items-center justify-center h-64 rounded-lg border border-slate-200 bg-slate-50 text-center px-6">
        <p className="text-sm font-medium text-slate-700">No structured boundary geometry available</p>
        <p className="mt-1 text-xs text-slate-500 max-w-sm">
          Upload a JSON survey payload with beacon coordinates or attach a structured coordinate table to render the parcel boundary preview.
        </p>
      </div>
    );
  }

  const width = 480;
  const height = 280;
  const pad = 42;

  const xs = beacons.map((b) => b.x);
  const ys = beacons.map((b) => b.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);

  const offsetX = (width - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;

  const project = (b: SurveyBeacon) => ({
    px: offsetX + (b.x - minX) * scale,
    // Invert Y axis so north points upward in SVG
    py: height - (offsetY + (b.y - minY) * scale),
  });

  const projected = beacons.map((b) => ({ ...b, ...project(b) }));
  const isClosed =
    beacons.length >= 4 &&
    Math.abs(beacons[0].x - beacons[beacons.length - 1].x) < 0.001 &&
    Math.abs(beacons[0].y - beacons[beacons.length - 1].y) < 0.001;

  const pathD = projected
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.px.toFixed(1)} ${pt.py.toFixed(1)}`)
    .join(' ') + (isClosed ? ' Z' : '');

  const strokeColor =
    status === 'VERIFIED' ? '#0f766e' : status === 'HOLD' ? '#b45309' : '#b91c1c';
  const fillColor =
    status === 'VERIFIED'
      ? 'rgba(15, 118, 110, 0.08)'
      : status === 'HOLD'
        ? 'rgba(180, 83, 9, 0.08)'
        : 'rgba(185, 28, 28, 0.08)';

  // Deduplicate display labels for closing vertex
  const uniquePoints = isClosed ? projected.slice(0, -1) : projected;

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50/70">
        <span className="text-xs font-medium text-slate-700">
          {title ?? 'Parcel Boundary Geometry'}
        </span>
        <span className="text-xs font-mono text-slate-500 tabular-nums">{crs}</span>
      </div>
      <div className="p-3 bg-slate-50/40">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto max-h-64 block"
          role="img"
          aria-label={`Cadastral boundary polygon preview in ${crs}`}
        >
          {/* Subtle survey grid */}
          <defs>
            <pattern id="survey-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path
                d="M 32 0 L 0 0 0 32"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="0.75"
              />
            </pattern>
          </defs>
          <rect width={width} height={height} fill="url(#survey-grid)" rx="4" />

          {/* Polygon fill and edges */}
          <path
            d={pathD}
            fill={isClosed ? fillColor : 'none'}
            stroke={strokeColor}
            strokeWidth="2.2"
            strokeLinejoin="round"
            strokeDasharray={isClosed ? undefined : '6 4'}
          />

          {/* Unclosed gap line indicator */}
          {!isClosed && projected.length >= 3 && (
            <line
              x1={projected[projected.length - 1].px}
              y1={projected[projected.length - 1].py}
              x2={projected[0].px}
              y2={projected[0].py}
              stroke="#d97706"
              strokeWidth="1.5"
              strokeDasharray="3 4"
            />
          )}

          {/* North indicator */}
          <g transform={`translate(${width - 28}, 24)`}>
            <line x1="0" y1="12" x2="0" y2="-6" stroke="#475569" strokeWidth="1.5" />
            <polygon points="0,-10 -3.5,-3 3.5,-3" fill="#475569" />
            <text
              x="0"
              y="22"
              textAnchor="middle"
              fontSize="9"
              fontFamily="IBM Plex Mono, monospace"
              fill="#64748b"
            >
              N
            </text>
          </g>

          {/* Vertices and beacon labels */}
          {uniquePoints.map((pt, idx) => (
            <g key={`${pt.id}-${idx}`}>
              <circle
                cx={pt.px}
                cy={pt.py}
                r="4.5"
                fill="#ffffff"
                stroke={strokeColor}
                strokeWidth="2"
              />
              <text
                x={pt.px + 7}
                y={pt.py - 6}
                fontSize="10"
                fontWeight="500"
                fontFamily="IBM Plex Mono, monospace"
                fill="#0f172a"
              >
                {pt.id}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-t border-slate-100 text-xs text-slate-500">
        <span>
          Ring state: <strong className="font-medium text-slate-700">{isClosed ? 'Closed' : 'Open / Unclosed'}</strong>
        </span>
        <span className="font-mono tabular-nums">
          {uniquePoints.length} distinct vertex{uniquePoints.length === 1 ? '' : 'es'}
        </span>
      </div>
    </div>
  );
}
