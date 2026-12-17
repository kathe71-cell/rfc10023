import { describe, it, expect } from 'vitest';
import {
  prepareAdoptionChartData,
  computeDynamicYScale,
  formatYAxisCompact,
  filterSeriesByTimeRange,
  getVisibleXAxisTickIndices,
  computeDaysBetween,
  ChartSeriesKey,
  ForSaleDnsPointData,
} from '../src/utils/chartScaling';
import { ADOPTION_HISTORY, ADOPTION_HISTORY_FORSALEDNS } from '../src/data/ecosystem';

/**
 * Deterministic 30-day fixture with clearly separated series ranges so that
 * UI/chart scaling & slicing tests verify isolation independently of live
 * mutable monitoring JSON growth.
 */
function buildDeterministicFixture(): {
  fsPoints: ForSaleDnsPointData[];
  dmPoints: Array<{ date: string; source: string; value: number }>;
} {
  const fsPoints: ForSaleDnsPointData[] = [];
  const dmPoints: Array<{ date: string; source: string; value: number }> = [];

  for (let day = 1; day <= 30; day++) {
    const date = `2026-10-${String(day).padStart(2, '0')}`;
    const step = day - 1;
    fsPoints.push({
      date,
      activeListings: 750_000 + step * 4_500, // 750,000 .. 880,500
      conformant: 600_000 + step * 4_000, // 600,000 .. 716,000
      priced: 400_000 + step * 4_000, // 400,000 .. 516,000
      dnssec: 165_000 + step * 100,
      inventoryCompleted: 343_818_996,
      inventoryTotal: 343_818_996,
      baselineComplete: false,
      sweepComplete: true,
    });
    dmPoints.push({
      date,
      source: 'domainsMonitor',
      value: 1_450_000 + step * 7_000, // 1,450,000 .. 1,653,000
    });
  }

  // Add one extra trailing Domains Monitor date to test natural unequal timelines
  dmPoints.push({
    date: '2026-10-31',
    source: 'domainsMonitor',
    value: 1_660_000,
  });

  return { fsPoints, dmPoints };
}

describe('GSC Modernization Regression Tests', () => {
  const { fsPoints: fixtureFsPoints, dmPoints: fixtureDmPoints } = buildDeterministicFixture();

  describe('Series Toggle & Dynamic Y-Scale (Deterministic Fixture)', () => {
    it('scales solely to ForSaleDNS when only forSale series is active', () => {
      const activeSeries = new Set<ChartSeriesKey>(['forSale']);
      const data = prepareAdoptionChartData(fixtureFsPoints, fixtureDmPoints, { activeSeries });

      const fsMax = Math.max(...fixtureFsPoints.map((p) => p.activeListings));
      const fsMin = Math.min(...fixtureFsPoints.map((p) => p.activeListings));
      const dmMin = Math.min(...fixtureDmPoints.map((p) => p.value));

      // Scale must strictly reflect ForSaleDNS activeListings and ignore Domains Monitor (1.45M+)
      expect(data.scale.maxObserved).toBe(fsMax);
      expect(data.scale.minObserved).toBe(fsMin);
      expect(data.scale.maxY).toBeGreaterThanOrEqual(fsMax);
      expect(data.scale.maxY).toBeLessThan(dmMin);
      expect(data.scale.minY).toBeLessThanOrEqual(fsMin);
      expect(data.fsCompletePointsString).not.toBe('');
    });

    it('scales solely to Domains Monitor when only domainsMonitor series is active', () => {
      const activeSeries = new Set<ChartSeriesKey>(['domainsMonitor']);
      const data = prepareAdoptionChartData(fixtureFsPoints, fixtureDmPoints, { activeSeries });

      const fsMax = Math.max(...fixtureFsPoints.map((p) => p.activeListings));
      const dmMax = Math.max(...fixtureDmPoints.map((p) => p.value));
      const dmMin = Math.min(...fixtureDmPoints.map((p) => p.value));

      // Scale must strictly reflect Domains Monitor and not be pulled down to ForSaleDNS
      expect(data.scale.maxObserved).toBe(dmMax);
      expect(data.scale.minObserved).toBe(dmMin);
      expect(data.scale.maxY).toBeGreaterThanOrEqual(dmMax);
      expect(data.scale.minY).toBeLessThanOrEqual(dmMin);
      expect(data.scale.minY).toBeGreaterThan(fsMax);
      expect(data.dmOverlayLine).not.toBe('');
    });

    it('scales jointly when both forSale and domainsMonitor are active', () => {
      const activeSeries = new Set<ChartSeriesKey>(['forSale', 'domainsMonitor']);
      const data = prepareAdoptionChartData(fixtureFsPoints, fixtureDmPoints, { activeSeries });

      const dmMax = Math.max(...fixtureDmPoints.map((p) => p.value));
      const fsMin = Math.min(...fixtureFsPoints.map((p) => p.activeListings));

      expect(data.scale.maxObserved).toBe(dmMax);
      expect(data.scale.minObserved).toBe(fsMin);
      expect(data.scale.maxY).toBeGreaterThanOrEqual(dmMax);
      expect(data.scale.minY).toBeLessThanOrEqual(fsMin);
    });

    it('scales strictly to secondary metric priced when active', () => {
      const activeSeries = new Set<ChartSeriesKey>(['priced']);
      const data = prepareAdoptionChartData(fixtureFsPoints, fixtureDmPoints, { activeSeries });

      const pricedMax = Math.max(...fixtureFsPoints.map((p) => p.priced));
      const pricedMin = Math.min(...fixtureFsPoints.map((p) => p.priced));
      const fsMin = Math.min(...fixtureFsPoints.map((p) => p.activeListings));

      expect(data.scale.maxObserved).toBe(pricedMax);
      expect(data.scale.minObserved).toBe(pricedMin);
      expect(data.scale.maxY).toBeGreaterThanOrEqual(pricedMax);
      expect(data.scale.maxY).toBeLessThan(fsMin);
      expect(data.fsPricedPointsString).not.toBe('');
    });

    it('scales strictly to secondary metric conformant when active', () => {
      const activeSeries = new Set<ChartSeriesKey>(['conformant']);
      const data = prepareAdoptionChartData(fixtureFsPoints, fixtureDmPoints, { activeSeries });

      const conformantMax = Math.max(...fixtureFsPoints.map((p) => p.conformant));
      const conformantMin = Math.min(...fixtureFsPoints.map((p) => p.conformant));
      const fsMax = Math.max(...fixtureFsPoints.map((p) => p.activeListings));

      expect(data.scale.maxObserved).toBe(conformantMax);
      expect(data.scale.minObserved).toBe(conformantMin);
      expect(data.scale.maxY).toBeGreaterThanOrEqual(conformantMax);
      expect(data.scale.maxY).toBeLessThan(fsMax);
      expect(data.fsConformantPointsString).not.toBe('');
    });
  });

  describe('Compact Y-Axis Formatting (formatYAxisCompact)', () => {
    it('formats thousands in DE and EN correctly', () => {
      expect(formatYAxisCompact(250000, false)).toBe('250k');
      expect(formatYAxisCompact(250000, true)).toBe('250k');
      expect(formatYAxisCompact(50000, false)).toBe('50k');
    });

    it('formats millions with proper comma / period localization', () => {
      expect(formatYAxisCompact(1000000, false)).toBe('1,0 Mio.');
      expect(formatYAxisCompact(1500000, false)).toBe('1,5 Mio.');
      expect(formatYAxisCompact(1000000, true)).toBe('1.0M');
      expect(formatYAxisCompact(1500000, true)).toBe('1.5M');
    });

    it('formats small values as integers', () => {
      expect(formatYAxisCompact(500, false)).toBe('500');
      expect(formatYAxisCompact(0, false)).toBe('0');
    });
  });

  describe('Time Range Filtering & True Calendar Points (Deterministic Fixture)', () => {
    it('slices cleanly to 7 days without creating artificial data points', () => {
      const last7 = fixtureFsPoints.slice(-7);
      expect(last7.length).toBe(7);

      const activeSeries = new Set<ChartSeriesKey>(['forSale']);
      const data = prepareAdoptionChartData(last7, fixtureDmPoints, { activeSeries });

      expect(data.chartDates.length).toBeGreaterThanOrEqual(7);
      expect(data.fsAllPoints.length).toBe(7);
    });

    it('slices cleanly to 28 days without data corruption', () => {
      const last28 = fixtureFsPoints.slice(-28);
      expect(last28.length).toBe(28);

      const activeSeries = new Set<ChartSeriesKey>(['forSale']);
      const data = prepareAdoptionChartData(last28, fixtureDmPoints, { activeSeries });

      expect(data.fsAllPoints.length).toBe(28);
    });

    it('preserves natural timeline when one series terminates earlier without carry-forward or fake 0', () => {
      const data = prepareAdoptionChartData(fixtureFsPoints, fixtureDmPoints);
      expect(data.fsAllPoints.length).toBe(fixtureFsPoints.length);
      expect(data.dmOverlayPoints.length).toBe(fixtureDmPoints.length);
      expect(data.isDmExtendingPastForSale).toBe(true);

      data.fsAllPoints.forEach((pt) => {
        expect(pt.activeListings).toBeGreaterThan(0);
      });
      data.dmOverlayPoints.forEach((pt) => {
        expect(pt.value).toBeGreaterThan(0);
      });
    });
  });

  describe('Real Monitoring Dataset Structural & Scaling Integrity', () => {
    const liveFsPoints = ADOPTION_HISTORY_FORSALEDNS;
    const liveDmPoints = ADOPTION_HISTORY.filter((p) => p.date >= '2026-10-03');

    it('enforces structural invariants across all live ForSaleDNS and Domains Monitor observations', () => {
      expect(liveFsPoints.length).toBeGreaterThan(0);
      expect(liveDmPoints.length).toBeGreaterThan(0);

      for (const pt of liveFsPoints) {
        expect(pt.activeListings).toBeGreaterThan(0);
        expect(pt.conformant).toBeGreaterThanOrEqual(0);
        expect(pt.priced).toBeGreaterThanOrEqual(0);
        expect(pt.conformant).toBeLessThanOrEqual(pt.activeListings);
        expect(pt.priced).toBeLessThanOrEqual(pt.activeListings);
      }

      for (const pt of liveDmPoints) {
        expect(pt.value).toBeGreaterThan(0);
      }
    });

    it('computes exact isolated dynamic Y-scales for live ForSaleDNS and priced series without cross-series leakage', () => {
      const fsOnly = prepareAdoptionChartData(liveFsPoints, liveDmPoints, {
        activeSeries: new Set<ChartSeriesKey>(['forSale']),
      });
      const expectedFsScale = computeDynamicYScale(
        liveFsPoints.map((p) => p.activeListings),
        { minPaddingRatio: 0.02, rangePaddingRatio: 0.15, gridLineCount: 3 }
      );
      expect(fsOnly.scale).toEqual(expectedFsScale);
      expect(fsOnly.fsCompletePointsString).not.toBe('');

      const pricedOnly = prepareAdoptionChartData(liveFsPoints, liveDmPoints, {
        activeSeries: new Set<ChartSeriesKey>(['priced']),
      });
      const detailedLiveFs = liveFsPoints.filter((p) => p.sourceEndpoint !== 'stats');
      const expectedPricedScale = computeDynamicYScale(
        detailedLiveFs.map((p) => p.priced),
        { minPaddingRatio: 0.02, rangePaddingRatio: 0.15, gridLineCount: 3 }
      );
      expect(pricedOnly.scale).toEqual(expectedPricedScale);
      expect(pricedOnly.scale.maxObserved).toBeLessThanOrEqual(fsOnly.scale.maxObserved);
      expect(pricedOnly.fsPricedPointsString).not.toBe('');
    });

    it('preserves natural timeline on live monitoring series without synthetic carry-forward or fake zeros', () => {
      const data = prepareAdoptionChartData(liveFsPoints, liveDmPoints);
      expect(data.fsAllPoints.length).toBe(liveFsPoints.length);
      expect(data.dmOverlayPoints.length).toBe(liveDmPoints.length);
      expect(data.scale.maxY).toBeGreaterThanOrEqual(
        Math.max(
          ...liveFsPoints.map((p) => p.activeListings),
          ...liveDmPoints.map((p) => p.value)
        )
      );
    });
  });

  describe('Calendar Window Filtering, X-Axis Ticks & Stagnation Detection', () => {
    it('anchors 7d window on the latest active series date even when ForSaleDNS stagnates earlier', () => {
      const fs = [
        { date: '2026-11-15', activeListings: 1371413 },
        { date: '2026-11-21', activeListings: 1405713 },
      ];
      const dm = [
        { date: '2026-11-21', source: 'domainsMonitor', value: 1850000 },
        { date: '2026-12-10', source: 'domainsMonitor', value: 1921030 },
        { date: '2026-12-11', source: 'domainsMonitor', value: 1921386 },
        { date: '2026-12-17', source: 'domainsMonitor', value: 1927913 },
      ];

      // Both active -> anchored on 2026-12-17, cutoff 2026-12-11
      const both7d = filterSeriesByTimeRange(fs, dm, '7d', ['forSale', 'domainsMonitor']);
      expect(both7d.dmPoints.map((p) => p.date)).toEqual(['2026-12-11', '2026-12-17']);
      expect(both7d.forSalePoints).toEqual([]);

      // Only ForSaleDNS active -> anchored on 2026-11-21, cutoff 2026-11-15
      const fsOnly7d = filterSeriesByTimeRange(fs, dm, '7d', ['forSale']);
      expect(fsOnly7d.forSalePoints.map((p) => p.date)).toEqual(['2026-11-15', '2026-11-21']);
    });

    it('computes non-overlapping X-axis tick indices that always include first and last', () => {
      const ticks = getVisibleXAxisTickIndices(100, 6);
      expect(ticks.has(0)).toBe(true);
      expect(ticks.has(99)).toBe(true);
      expect(ticks.size).toBeLessThanOrEqual(6);
      // No tick immediately adjacent to the last index
      expect(ticks.has(98)).toBe(false);
      expect(ticks.has(97)).toBe(false);
    });

    it('computes exact calendar day gaps for upstream stagnation detection', () => {
      expect(computeDaysBetween('2026-11-21', '2026-12-17')).toBe(26);
      expect(computeDaysBetween('2026-12-17', '2026-12-17')).toBe(0);
    });
  });
});
