/**
 * RFC 10023 Dynamic Y-Scale Calculation Engine
 * 
 * Provides robust dynamic scaling for SVG adoption telemetry charts:
 * - Prevents out-of-bounds rendering when metrics exceed arbitrary fixed thresholds
 * - Handles identical values without division-by-zero
 * - Prevents artificial dramatization of minute daily variations
 * - Generates clean, proportional grid lines
 */

export interface DynamicYScaleResult {
  minObserved: number;
  maxObserved: number;
  minY: number;
  maxY: number;
  range: number;
  gridLines: number[];
}

export interface DynamicYScaleOptions {
  /** Minimum padding as a ratio of maxObserved to avoid dramatizing small changes (default: 0.02) */
  minPaddingRatio?: number;
  /** Padding factor relative to observed range (default: 0.15) */
  rangePaddingRatio?: number;
  /** Number of grid lines to compute (default: 3) */
  gridLineCount?: number;
}

/**
 * Computes robust dynamic Y-scale bounds for an array of numbers.
 * 
 * @param values Array of observed numeric metrics
 * @param options Configuration options
 * @returns DynamicYScaleResult
 */
export function computeDynamicYScale(
  values: number[],
  options: DynamicYScaleOptions = {}
): DynamicYScaleResult {
  if (!values || values.length === 0) {
    return {
      minObserved: 0,
      maxObserved: 100,
      minY: 0,
      maxY: 100,
      range: 100,
      gridLines: [25, 50, 75],
    };
  }

  const minPaddingRatio = options.minPaddingRatio ?? 0.02;
  const rangePaddingRatio = options.rangePaddingRatio ?? 0.15;
  const gridLineCount = options.gridLineCount ?? 3;

  const minObserved = Math.min(...values);
  const maxObserved = Math.max(...values);
  const observedRange = maxObserved - minObserved;

  let padding: number;
  if (observedRange === 0) {
    // Fall D: All values identical -> create a balanced 5% window around the value (min 10 units)
    padding = Math.max(Math.abs(maxObserved) * 0.05, 10);
  } else {
    // Fall E: Small differences -> enforce minimum padding (2% of max) so tiny changes aren't dramatized
    const minPadding = Math.max(maxObserved * minPaddingRatio, 10);
    padding = Math.max(observedRange * rangePaddingRatio, minPadding);
  }

  const rawMin = Math.max(0, Math.floor(minObserved - padding));
  const rawMax = Math.ceil(maxObserved + padding);
  const totalRange = rawMax - rawMin;

  // Generate evenly spaced grid lines within the range
  const gridLines: number[] = [];
  for (let i = 1; i <= gridLineCount; i++) {
    const fraction = i / (gridLineCount + 1);
    gridLines.push(Math.round(rawMin + totalRange * fraction));
  }

  return {
    minObserved,
    maxObserved,
    minY: rawMin,
    maxY: rawMax,
    range: totalRange,
    gridLines,
  };
}

/**
 * Helper to compute an SVG Y-coordinate safely.
 * 
 * @param value The value to position
 * @param scale The computed DynamicYScaleResult
 * @param svgHeight Total SVG canvas height
 * @param paddingY Vertical padding inside canvas
 * @returns Y coordinate in SVG space (0 at top, svgHeight at bottom)
 */
export function calculateSvgY(
  value: number,
  scale: DynamicYScaleResult,
  svgHeight: number,
  paddingY: number
): number {
  if (scale.range <= 0) {
    return svgHeight / 2;
  }
  const ratio = (value - scale.minY) / scale.range;
  const clampedRatio = Math.max(0, Math.min(1, ratio));
  const usableHeight = svgHeight - paddingY * 2;
  return svgHeight - paddingY - clampedRatio * usableHeight;
}

export interface ForSaleDnsPointData {
  date: string;
  activeListings: number;
  conformant: number;
  priced: number;
  dnssec: number;
  inventoryCompleted: number;
  inventoryTotal: number;
  baselineComplete: boolean;
  sweepComplete: boolean;
  sourceEndpoint?: 'adoption-history' | 'stats';
}

export interface PointDetailStats {
  date: string;
  formattedDate: string;
  activeListings: number;
  formattedActiveListings: string;
  delta: number | null;
  deltaPct: number | null;
  deltaFormatted: string;
  deltaVsPreviousLabel: string;
  conformant: number;
  conformantFormatted: string;
  conformantPct: string;
  dnssec: number;
  dnssecFormatted: string;
  dnssecPct: string;
  priced: number;
  pricedFormatted: string;
  pricedPct: string;
  sweepComplete: boolean;
  sweepPct: string;
  sweepLabel: string;
  sweepBadge: string;
  ariaLabel: string;
}

/**
 * Computes comprehensive interactive telemetry stats for an adoption observation point.
 */
export function computePointDetails(
  current: ForSaleDnsPointData,
  previous: ForSaleDnsPointData | null,
  isEn: boolean
): PointDetailStats {
  const parts = current.date.split('-');
  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const formattedDate = parts.length === 3
    ? (!isEn
        ? `${parts[2]}.${parts[1]}.${parts[0]}`
        : `${parseInt(parts[2], 10)} ${monthsEn[parseInt(parts[1], 10) - 1] || parts[1]} ${parts[0]}`)
    : current.date;

  const formattedActiveListings = current.activeListings.toLocaleString(isEn ? 'en-US' : 'de-DE');
  const conformantFormatted = current.conformant.toLocaleString(isEn ? 'en-US' : 'de-DE');
  const dnssecFormatted = current.dnssec.toLocaleString(isEn ? 'en-US' : 'de-DE');
  const pricedFormatted = current.priced.toLocaleString(isEn ? 'en-US' : 'de-DE');

  let delta: number | null = null;
  let deltaPct: number | null = null;
  let deltaFormatted: string;
  let deltaVsPreviousLabel: string;

  if (previous && previous.activeListings > 0) {
    delta = current.activeListings - previous.activeListings;
    deltaPct = (delta / previous.activeListings) * 100;

    if (delta > 0) {
      const absFormatted = delta.toLocaleString(isEn ? 'en-US' : 'de-DE');
      const pctFormatted = isEn ? `${deltaPct.toFixed(2)}%` : `${deltaPct.toFixed(2).replace('.', ',')} %`;
      deltaFormatted = `+${absFormatted} (+${pctFormatted})`;
      deltaVsPreviousLabel = isEn
        ? `+${absFormatted} vs previous observation (+${pctFormatted})`
        : `+${absFormatted} zum vorherigen Messpunkt (+${pctFormatted})`;
    } else if (delta < 0) {
      const absFormatted = Math.abs(delta).toLocaleString(isEn ? 'en-US' : 'de-DE');
      const pctFormatted = isEn ? `${Math.abs(deltaPct).toFixed(2)}%` : `${Math.abs(deltaPct).toFixed(2).replace('.', ',')} %`;
      deltaFormatted = `−${absFormatted} (−${pctFormatted})`;
      deltaVsPreviousLabel = isEn
        ? `−${absFormatted} vs previous observation (−${pctFormatted})`
        : `−${absFormatted} zum vorherigen Messpunkt (−${pctFormatted})`;
    } else {
      deltaFormatted = isEn ? '0 (0.00%)' : '0 (0,00 %)';
      deltaVsPreviousLabel = isEn ? '0 vs previous observation (0.00%)' : '0 zum vorherigen Messpunkt (0,00 %)';
    }
  } else {
    deltaFormatted = isEn ? 'First observation' : 'Erster Messpunkt';
    deltaVsPreviousLabel = isEn ? 'First observation in dataset' : 'Erster Messpunkt im Datensatz';
  }

  const conformantPct = current.activeListings > 0
    ? `${((current.conformant / current.activeListings) * 100).toFixed(2).replace('.', isEn ? '.' : ',')}${isEn ? '%' : ' %'}`
    : '100%';

  const dnssecPct = current.activeListings > 0
    ? `${((current.dnssec / current.activeListings) * 100).toFixed(1).replace('.', isEn ? '.' : ',')}${isEn ? '%' : ' %'}`
    : '0%';

  const pricedPct = current.activeListings > 0
    ? `${((current.priced / current.activeListings) * 100).toFixed(1).replace('.', isEn ? '.' : ',')}${isEn ? '%' : ' %'}`
    : '0%';

  const sweepPctNum = current.inventoryTotal > 0
    ? ((current.inventoryCompleted / current.inventoryTotal) * 100).toFixed(1)
    : '100.0';
  const sweepPct = isEn ? `${sweepPctNum}%` : `${sweepPctNum.replace('.', ',')} %`;

  const sweepLabel = current.sweepComplete
    ? (isEn ? 'Full sweep · 100%' : 'Vollständiger Sweep · 100 %')
    : (isEn ? `Partial scan · ${sweepPct} of observed inventory` : `Teilscan · ${sweepPct} des beobachteten Inventars`);

  const sweepBadge = current.sweepComplete
    ? (isEn ? '100% Sweep' : '100 % Sweep')
    : (isEn ? `Scan: ${sweepPct}` : `Scan: ${sweepPct}`);

  const deltaSpeech = delta === null
    ? (isEn ? 'First observation' : 'Erster Messpunkt')
    : delta > 0
      ? (isEn ? `plus ${delta.toLocaleString('en-US')}` : `plus ${delta.toLocaleString('de-DE')}`)
      : delta < 0
        ? (isEn ? `minus ${Math.abs(delta).toLocaleString('en-US')}` : `minus ${Math.abs(delta).toLocaleString('de-DE')}`)
        : (isEn ? 'unchanged' : 'unverändert');

  const ariaLabel = isEn
    ? `${formattedDate}, ${formattedActiveListings} active listings${delta !== null ? `, ${deltaSpeech} compared to previous observation` : ', First observation'}`
    : `${formattedDate}, ${formattedActiveListings} aktive Listings${delta !== null ? `, ${deltaSpeech} zum vorherigen Messpunkt` : ', Erster Messpunkt'}`;

  return {
    date: current.date,
    formattedDate,
    activeListings: current.activeListings,
    formattedActiveListings,
    delta,
    deltaPct,
    deltaFormatted,
    deltaVsPreviousLabel,
    conformant: current.conformant,
    conformantFormatted,
    conformantPct,
    dnssec: current.dnssec,
    dnssecFormatted,
    dnssecPct,
    priced: current.priced,
    pricedFormatted,
    pricedPct,
    sweepComplete: current.sweepComplete,
    sweepPct,
    sweepLabel,
    sweepBadge,
    ariaLabel,
  };
}

export interface ChartForSalePoint extends ForSaleDnsPointData {
  idx: number;
  dateIdx: number;
  x: number;
  y: number;
}

export interface ChartDmPoint {
  date: string;
  source: string;
  value: number;
  x: number;
  y: number;
}

export interface ChartTimelineEvent {
  date: string;
  title: string;
  titleEn: string;
  category: string;
  description: string;
  descriptionEn: string;
  sourceUrl?: string;
  showOnAdoptionChart?: boolean;
}

export interface ChartEventMarker extends ChartTimelineEvent {
  x: number;
}


export type ChartSeriesKey = 'forSale' | 'domainsMonitor' | 'conformant' | 'priced';

export interface AdoptionChartOptions {
  svgWidth?: number;
  svgHeight?: number;
  paddingX?: number;
  paddingY?: number;
  timelineEvents?: ChartTimelineEvent[];
  activeSeries?: Set<ChartSeriesKey> | ChartSeriesKey[];
}

export interface AdoptionChartDataResult {
  chartDates: string[];
  chartDateIndex: Map<string, number>;
  fsAllPoints: ChartForSalePoint[];
  dmOverlayPoints: ChartDmPoint[];
  chartEvents: ChartEventMarker[];
  scale: DynamicYScaleResult;
  fsCompletePointsString: string;
  fsPartialPointsString: string;
  fsConformantPointsString: string;
  fsPricedPointsString: string;
  dmOverlayLine: string;
  isDmExtendingPastForSale: boolean;
  latestChartDate: string;
}

/**
 * Formats Y-axis numeric values in a compact, localized format (e.g. 250k, 500k, 1,0 Mio. / 1.0M)
 */
export function formatYAxisCompact(val: number, isEn: boolean): string {
  if (val >= 1_000_000) {
    const millions = val / 1_000_000;
    if (isEn) {
      return `${millions.toFixed(1)}M`;
    }
    return `${millions.toFixed(1).replace('.', ',')} Mio.`;
  }
  if (val >= 1_000) {
    const thousands = val / 1_000;
    if (isEn) {
      return `${thousands.toFixed(0)}k`;
    }
    return `${thousands.toFixed(0)}k`;
  }
  return val.toLocaleString(isEn ? 'en-US' : 'de-DE');
}

/**
 * Prepares coordinated SVG chart data across independent telemetry time series:
 * 1. ForSaleDNS (daily active listings, conformant, priced)
 * 2. Domains Monitor (daily detected domains)
 *
 * Methodological invariants:
 * - Common X-axis covers the union of all distinct calendar dates from both series.
 * - Neither series is clipped or truncated to the other series' latest date.
 * - Missing days in either series are never interpolated or filled with artificial zeros.
 * - If one series updates earlier in the day, its new observation is rendered immediately.
 * - Y-scaling adapts dynamically strictly to the currently active series.
 */
export function prepareAdoptionChartData(
  forSalePoints: ForSaleDnsPointData[],
  dmPoints: Array<{ date: string; source: string; value: number }>,
  options: AdoptionChartOptions = {}
): AdoptionChartDataResult {
  const svgWidth = options.svgWidth ?? 720;
  const svgHeight = options.svgHeight ?? 200;
  const paddingX = options.paddingX ?? 55;
  const paddingY = options.paddingY ?? 25;

  const activeSeriesSet = options.activeSeries
    ? new Set(options.activeSeries)
    : new Set<ChartSeriesKey>(['forSale', 'domainsMonitor']);

  // 1. Unified date axis: all unique dates sorted chronologically
  const datesSet = new Set<string>();
  for (const p of forSalePoints) datesSet.add(p.date);
  for (const p of dmPoints) datesSet.add(p.date);
  const chartDates = Array.from(datesSet).sort();

  const chartDateIndex = new Map<string, number>();
  chartDates.forEach((d, i) => chartDateIndex.set(d, i));

  // 2. Scale covering ONLY observed values from currently active series
  const detailedForSalePoints = forSalePoints.filter((p) => p.sourceEndpoint !== 'stats');
  const allValues: number[] = [];
  if (activeSeriesSet.has('forSale')) {
    allValues.push(...forSalePoints.map((p) => p.activeListings));
  }
  if (activeSeriesSet.has('conformant')) {
    allValues.push(...detailedForSalePoints.map((p) => p.conformant));
  }
  if (activeSeriesSet.has('priced')) {
    allValues.push(...detailedForSalePoints.map((p) => p.priced));
  }
  if (activeSeriesSet.has('domainsMonitor')) {
    allValues.push(...dmPoints.map((p) => p.value));
  }

  // Fallback to all values if no series active (safeguard)
  if (allValues.length === 0) {
    allValues.push(...forSalePoints.map((p) => p.activeListings));
    if (dmPoints.length > 0) allValues.push(...dmPoints.map((p) => p.value));
  }

  const scale = computeDynamicYScale(allValues, {
    minPaddingRatio: 0.02,
    rangePaddingRatio: 0.15,
    gridLineCount: 3,
  });

  const totalDateSpan = Math.max(1, chartDates.length - 1);
  const usableWidth = svgWidth - paddingX * 2;

  // 3. ForSaleDNS points mapped to their exact calendar date position
  const fsAllPoints: ChartForSalePoint[] = forSalePoints.map((pt, idx) => {
    const dateIdx = chartDateIndex.get(pt.date) ?? idx;
    const x = paddingX + (dateIdx / totalDateSpan) * usableWidth;
    const y = calculateSvgY(pt.activeListings, scale, svgHeight, paddingY);
    return {
      ...pt,
      idx,
      dateIdx,
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
    };
  });

  // 4. Domains Monitor points mapped to their exact calendar date position
  const dmOverlayPoints: ChartDmPoint[] = [];
  for (const p of dmPoints) {
    const dateIdx = chartDateIndex.get(p.date);
    if (dateIdx !== undefined) {
      const x = paddingX + (dateIdx / totalDateSpan) * usableWidth;
      const y = calculateSvgY(p.value, scale, svgHeight, paddingY);
      dmOverlayPoints.push({
        ...p,
        x: Number(x.toFixed(1)),
        y: Number(y.toFixed(1)),
      });
    }
  }

  // 5. SVG polylines
  const sweepPts = fsAllPoints.filter((p) => p.sweepComplete);
  const fsCompletePointsString = sweepPts.length >= 2 ? sweepPts.map((p) => `${p.x},${p.y}`).join(' ') : '';

  const firstComplete = fsAllPoints.findIndex((p) => p.sweepComplete);
  const fsPartialPointsString = firstComplete > 0 ? fsAllPoints.slice(0, firstComplete + 1).map((p) => `${p.x},${p.y}`).join(' ') : '';

  const fsDetailedAllPoints = fsAllPoints.filter((p) => p.sourceEndpoint !== 'stats');
  const fsConformantPointsString = fsDetailedAllPoints.length >= 2
    ? fsDetailedAllPoints.map((p) => `${p.x},${calculateSvgY(p.conformant, scale, svgHeight, paddingY).toFixed(1)}`).join(' ')
    : '';

  const fsPricedPointsString = fsDetailedAllPoints.length >= 2
    ? fsDetailedAllPoints.map((p) => `${p.x},${calculateSvgY(p.priced, scale, svgHeight, paddingY).toFixed(1)}`).join(' ')
    : '';

  const dmOverlayLine = dmOverlayPoints.length >= 2 ? dmOverlayPoints.map((p) => `${p.x},${p.y}`).join(' ') : '';

  const latestFsDate = forSalePoints.length > 0 ? forSalePoints[forSalePoints.length - 1].date : '';
  const latestDmDate = dmPoints.length > 0 ? dmPoints[dmPoints.length - 1].date : '';
  const isDmExtendingPastForSale = latestDmDate > latestFsDate;
  const latestChartDate = chartDates.length > 0 ? chartDates[chartDates.length - 1] : '';

  // 6. Curated milestone & event markers along the X-axis
  // Methodological invariants (Section 8):
  // Event markers are strictly annotations along the X-axis.
  // They do NOT alter any data series, generate Y-values, extend curves, or affect Y-scaling.
  const chartEvents: ChartEventMarker[] = [];
  if (options.timelineEvents && chartDates.length > 0) {
    const minDate = chartDates[0];
    const maxDate = chartDates[chartDates.length - 1];

    for (const event of options.timelineEvents) {
      if (!event.showOnAdoptionChart) continue;
      // Only include markers within the visible timeframe of the chart
      if (event.date < minDate || event.date > maxDate) continue;

      let x: number;
      const dateIdx = chartDateIndex.get(event.date);
      if (dateIdx !== undefined) {
        x = paddingX + (dateIdx / totalDateSpan) * usableWidth;
      } else {
        const minTime = new Date(minDate).getTime();
        const maxTime = new Date(maxDate).getTime();
        const eventTime = new Date(event.date).getTime();
        const ratio = maxTime > minTime ? (eventTime - minTime) / (maxTime - minTime) : 0;
        x = paddingX + Math.max(0, Math.min(1, ratio)) * usableWidth;
      }

      chartEvents.push({
        ...event,
        x: Number(x.toFixed(1)),
      });
    }
  }

  return {
    chartDates,
    chartDateIndex,
    fsAllPoints,
    dmOverlayPoints,
    chartEvents,
    scale,
    fsCompletePointsString,
    fsPartialPointsString,
    fsConformantPointsString,
    fsPricedPointsString,
    dmOverlayLine,
    isDmExtendingPastForSale,
    latestChartDate,
  };
}

export type ChartTimeRange = '7d' | '28d' | 'all';

/**
 * Computes whole calendar days between two YYYY-MM-DD dates (later - earlier).
 */
export function computeDaysBetween(earlierDate: string, laterDate: string): number {
  if (!earlierDate || !laterDate) return 0;
  const a = Date.parse(`${earlierDate.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${laterDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  return Math.round((b - a) / 86_400_000);
}

/**
 * Filters ForSaleDNS and Domains Monitor series to a true calendar window
 * anchored on the latest available date among the currently active series.
 */
export function filterSeriesByTimeRange<
  TFS extends { date: string },
  TDM extends { date: string },
>(
  forSalePoints: TFS[],
  dmPoints: TDM[],
  timeRange: ChartTimeRange,
  activeSeries?: Set<ChartSeriesKey> | ChartSeriesKey[]
): { forSalePoints: TFS[]; dmPoints: TDM[] } {
  if (timeRange === 'all') {
    return { forSalePoints, dmPoints };
  }

  const activeSet = activeSeries
    ? new Set(activeSeries)
    : new Set<ChartSeriesKey>(['forSale', 'domainsMonitor']);
  const fsActive =
    activeSet.has('forSale') || activeSet.has('conformant') || activeSet.has('priced');
  const dmActive = activeSet.has('domainsMonitor');

  const candidateLatest: string[] = [];
  if (fsActive && forSalePoints.length > 0) {
    candidateLatest.push(forSalePoints[forSalePoints.length - 1].date);
  }
  if (dmActive && dmPoints.length > 0) {
    candidateLatest.push(dmPoints[dmPoints.length - 1].date);
  }
  if (candidateLatest.length === 0) {
    if (forSalePoints.length > 0) candidateLatest.push(forSalePoints[forSalePoints.length - 1].date);
    if (dmPoints.length > 0) candidateLatest.push(dmPoints[dmPoints.length - 1].date);
  }

  if (candidateLatest.length === 0) {
    return { forSalePoints: [], dmPoints: [] };
  }

  candidateLatest.sort();
  const anchorDate = candidateLatest[candidateLatest.length - 1];
  const anchorTime = Date.parse(`${anchorDate}T00:00:00Z`);
  const days = timeRange === '7d' ? 7 : 28;
  const cutoffDate = new Date(anchorTime - (days - 1) * 86_400_000).toISOString().slice(0, 10);

  return {
    forSalePoints: forSalePoints.filter((p) => p.date >= cutoffDate),
    dmPoints: dmPoints.filter((p) => p.date >= cutoffDate),
  };
}

/**
 * Selects non-overlapping X-axis tick indices across a date array.
 * Always includes index 0 and totalDates - 1, avoiding collisions near the right edge.
 */
export function getVisibleXAxisTickIndices(totalDates: number, maxTicks = 7): Set<number> {
  const indices = new Set<number>();
  if (totalDates <= 0) return indices;
  if (totalDates <= maxTicks) {
    for (let i = 0; i < totalDates; i++) indices.add(i);
    return indices;
  }

  indices.add(0);
  const lastIdx = totalDates - 1;
  indices.add(lastIdx);

  const step = Math.max(1, Math.ceil(lastIdx / (maxTicks - 1)));
  const minGapFromEnd = Math.max(2, Math.floor(step * 0.55));
  for (let i = step; i < lastIdx; i += step) {
    if (lastIdx - i >= minGapFromEnd) {
      indices.add(i);
    }
  }
  return indices;
}

