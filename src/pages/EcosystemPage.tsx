import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Globe,
  Layers,
  Search,
  ExternalLink,
  ShieldCheck,
  Cpu,
  Code2,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Info,
  Sparkles,
  ArrowRight,
  TrendingUp,
  FileText,
  Mail,
  Filter,
  Server,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import CitationBox from '../components/CitationBox';
import {
  ECOSYSTEM_DATA,
  ADOPTION_HISTORY,
  ADOPTION_HISTORY_FORSALEDNS,
  FORSALEDNS_META,
  ForSaleDnsHistoryEntry,
  TIMELINE_DATA,
  FORSALEDNS_STATE_2026,
  getMetaAdoptionTier,
  getTierBadgeInfo,
  getStatusBadgeInfo,
  getCategoryLabel,
  computeEcosystemStats,
} from '../data/ecosystem';
import {
  computeDynamicYScale,
  calculateSvgY,
  computePointDetails,
  prepareAdoptionChartData,
  formatYAxisCompact,
  computeDaysBetween,
  filterSeriesByTimeRange,
  getVisibleXAxisTickIndices,
  ChartSeriesKey,
  ChartTimeRange,
} from '../utils/chartScaling';

function formatDisplayDate(dateStr: string, isEn: boolean): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 2) {
    const [year, month] = parts;
    const monthsEn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const monthsDe = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
    const mIdx = parseInt(month, 10) - 1;
    return isEn ? `${monthsEn[mIdx] || month} ${year}` : `${monthsDe[mIdx] || month} ${year}`;
  }
  if (parts.length === 3) {
    const [year, month, day] = parts;
    const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const mIdx = parseInt(month, 10) - 1;
    return isEn ? `${parseInt(day, 10)} ${monthsEn[mIdx] || month} ${year}` : `${day}.${month}.${year}`;
  }
  return dateStr;
}

function formatChartAxisDate(dateStr: string, isEn: boolean): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [, month, day] = parts;
  if (!isEn) {
    // German date format on chart axis: DD.MM. (e.g. 15.08., 24.09.)
    return `${day}.${month}.`;
  }
  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mIdx = parseInt(month, 10) - 1;
  const monthName = monthsEn[mIdx] || month;
  return `${monthName} ${parseInt(day, 10)}`;
}

function formatFullDate(dateStr: string, isEn: boolean): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [year, month, day] = parts;
  if (!isEn) {
    return `${day}.${month}.${year}`;
  }
  const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const mIdx = parseInt(month, 10) - 1;
  const monthName = monthsEn[mIdx] || month;
  return `${parseInt(day, 10)} ${monthName} ${year}`;
}

function formatLongDate(dateStr: string, isEn: boolean): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const [year, month, day] = parts;
  const d = parseInt(day, 10);
  const mIdx = parseInt(month, 10) - 1;
  const monthsDe = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const monthsEn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  if (!isEn) {
    return `${d}. ${monthsDe[mIdx] || month} ${year}`;
  }
  return `${d} ${monthsEn[mIdx] || month} ${year}`;
}

function formatFetchTimestamp(isoString: string, isEn: boolean): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (isNaN(date.getTime())) return isoString;

  if (!isEn) {
    return new Intl.DateTimeFormat('de-DE', {
      timeZone: 'Europe/Berlin',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(date);
  }

  const formatted = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Berlin',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZoneName: 'short',
  }).format(date);

  return formatted.replace('Sept', 'Sep');
}

function getCompactTooltipTransform(x: number, y: number, totalWidth: number): string {
  let tx = '-50%';
  if (x > totalWidth - 95) {
    tx = 'calc(-100% + 8px)';
  } else if (x < 95) {
    tx = '-8px';
  }
  let ty = 'calc(-100% - 10px)';
  if (y < 55) {
    ty = '10px';
  }
  return `translate(${tx}, ${ty})`;
}

function getEventTooltipTransform(x: number, totalWidth: number): string {
  if (x > totalWidth - 160) {
    return 'translateX(calc(-100% + 16px))';
  } else if (x < 160) {
    return 'translateX(-16px)';
  }
  return 'translateX(-50%)';
}

export default function EcosystemPage() {
  const location = useLocation();
  const { language } = useLanguage();
  const isEn = location.pathname === '/en' || location.pathname.startsWith('/en/') || language === 'en';
  const langPrefix = isEn ? '/en' : '';
  const pagePath = isEn ? '/en/ecosystem' : '/oekosystem';
  const canonicalUrl = `https://www.rfc10023.de${pagePath}`;

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedTier, setSelectedTier] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const stats = useMemo(() => computeEcosystemStats(), []);

  // Filter integrations
  const filteredIntegrations = useMemo(() => {
    return ECOSYSTEM_DATA.integrations.filter((item) => {
      // Category filter
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }

      // Meta Tier filter
      if (selectedTier !== 'all') {
        const tier = getMetaAdoptionTier(item.supportType);
        if (tier !== selectedTier) return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const desc = (isEn && item.descriptionEn ? item.descriptionEn : item.description).toLowerCase();
        const name = item.name.toLowerCase();
        const cat = item.category.toLowerCase();
        const support = item.supportType.toLowerCase();
        if (!name.includes(q) && !desc.includes(q) && !cat.includes(q) && !support.includes(q)) {
          return false;
        }
      }

      return true;
    });
  }, [selectedCategory, selectedTier, searchQuery, isEn]);

  // Categories list for filter pills
  const categories: { id: string; labelDe: string; labelEn: string }[] = [
    { id: 'all', labelDe: 'Alle', labelEn: 'All' },
    { id: 'registry', labelDe: 'Registry', labelEn: 'Registry' },
    { id: 'registrar', labelDe: 'Registrar', labelEn: 'Registrar' },
    { id: 'domain-intelligence', labelDe: 'Domain Intelligence', labelEn: 'Domain Intelligence' },
    { id: 'aftermarket-search', labelDe: 'Aftermarket & Suche', labelEn: 'Aftermarket & Search' },
    { id: 'developer-ai', labelDe: 'Entwickler & KI / MCP', labelEn: 'Developer & AI / MCP' },
    { id: 'dataset-monitoring', labelDe: 'Datensätze & Telemetrie', labelEn: 'Datasets & Telemetry' },
    { id: 'browser-utility', labelDe: 'Browser & Utilities', labelEn: 'Browser & Utilities' },
    { id: 'dns-management', labelDe: 'DNS-Verwaltung', labelEn: 'DNS Management' },
    { id: 'developer-tool', labelDe: 'Entwickler-Tools', labelEn: 'Developer Tools' },
    { id: 'badge-service', labelDe: 'Badge-Service', labelEn: 'Badge Service' },
  ];

  // Schema.org JSON-LD
  const schemaData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${canonicalUrl}#webpage`,
        url: canonicalUrl,
        name: isEn
          ? 'RFC 10023 Adoption & Ecosystem – Tools, Integrations and Statistics'
          : 'RFC 10023 Adoption & Ökosystem – Tools, Integrationen und Statistiken',
        description: isEn
          ? 'Comprehensive overview of RFC 10023 and _for-sale DNS record adoption: implementations, tools, registrars, datasets and verified telemetry.'
          : 'Aktuelle Übersicht zur Verbreitung von RFC 10023 und dem _for-sale DNS Record: Implementierungen, Tools, Registrare, Datensätze und Adoption.',
        inLanguage: isEn ? 'en-US' : 'de-DE',
        isPartOf: {
          '@type': 'WebSite',
          '@id': 'https://www.rfc10023.de/#website',
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: isEn ? 'Home' : 'Startseite',
            item: `https://www.rfc10023.de${langPrefix}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: isEn ? 'Ecosystem & Adoption' : 'Ökosystem & Adoption',
            item: canonicalUrl,
          },
        ],
      },
      {
        '@type': 'ItemList',
        name: isEn ? 'Documented RFC 10023 Integrations' : 'Dokumentierte RFC 10023 Integrationen',
        numberOfItems: ECOSYSTEM_DATA.integrations.length,
        itemListElement: ECOSYSTEM_DATA.integrations.map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: item.name,
          url: item.sourceUrl,
          description: isEn && item.descriptionEn ? item.descriptionEn : item.description,
        })),
      },
    ],
  };

  // Telemetry time series: Domains Monitor (Own baseline started 2026-09-24)
  const historyPoints = ADOPTION_HISTORY;
  // Domains Monitor "full dataset" metric (domains-monitor.com/for-sale-domains/) is available from
  // 2026-10-03. The 2026-09-24 baseline stems from a different, since removed research page and is
  // therefore listed in the table but not connected in the same trend line.
  const DM_FULL_DATASET_START = '2026-10-03';
  const dmFullPoints = useMemo(
    () => historyPoints.filter((p) => p.date >= DM_FULL_DATASET_START),
    [historyPoints]
  );
  const dmSvgWidth = 600;
  const dmSvgHeight = 120;
  const dmPaddingX = 40;
  const dmPaddingY = 20;

  // Dynamic Y-scale calculation for Domains Monitor
  const dmScale = useMemo(() => {
    const values = dmFullPoints.map((p) => p.value);
    return computeDynamicYScale(values, {
      minPaddingRatio: 0.02,
      rangePaddingRatio: 0.15,
      gridLineCount: 2,
    });
  }, [dmFullPoints]);

  const dmPointsString = useMemo(() => {
    if (dmFullPoints.length < 2) return '';
    return dmFullPoints
      .map((pt, idx) => {
        const x = dmPaddingX + (idx / (dmFullPoints.length - 1)) * (dmSvgWidth - dmPaddingX * 2);
        const y = calculateSvgY(pt.value, dmScale, dmSvgHeight, dmPaddingY);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [dmFullPoints, dmScale]);

  // Telemetry time series: ForSaleDNS (Verified public API: 42 daily observations)
  const forSalePoints = ADOPTION_HISTORY_FORSALEDNS;
  const completeSweepPoints = useMemo(
    () => forSalePoints.filter((p) => p.sweepComplete),
    [forSalePoints]
  );
  const latestForSale = forSalePoints[forSalePoints.length - 1] || null;
  const latestDetailedForSale = useMemo(() => {
    for (let i = forSalePoints.length - 1; i >= 0; i--) {
      if (forSalePoints[i].sourceEndpoint !== 'stats') return forSalePoints[i];
    }
    return latestForSale;
  }, [forSalePoints, latestForSale]);
  const isUsingStatsFallback = latestForSale?.sourceEndpoint === 'stats';
  const fullSweepDays = completeSweepPoints.length;
  const forSaleSnapshotDate = latestForSale?.date || FORSALEDNS_META?.latestSnapshotDate || '2026-09-25';
  const forSaleFetchTimestamp = FORSALEDNS_META?.lastSuccessfulFetch || '2026-09-25T05:24:31Z';

  // All ForSaleDNS facts below are derived from the fetched history – nothing hard-coded.
  const fsInventoryTotal = latestForSale?.inventoryTotal ?? 0;
  const fsInventoryLabel = (en: boolean) =>
    en
      ? `${(fsInventoryTotal / 1e6).toFixed(1)}M`
      : `${(fsInventoryTotal / 1e6).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Mio.`;
  const fsPartialPoints = forSalePoints.filter((p) => !p.sweepComplete);
  const fsFirstCompleteIdx = forSalePoints.findIndex((p) => p.sweepComplete);
  const fsFirstCompleteDate = fsFirstCompleteIdx >= 0 ? forSalePoints[fsFirstCompleteIdx].date : null;
  const fsAllCompleteSinceFirst =
    fsFirstCompleteIdx >= 0 && forSalePoints.slice(fsFirstCompleteIdx).every((p) => p.sweepComplete);
  const fsBaselineComplete = !!latestForSale?.baselineComplete;
  const fsLatestSweepPct =
    latestForSale && latestForSale.inventoryTotal > 0
      ? (latestForSale.inventoryCompleted / latestForSale.inventoryTotal) * 100
      : 0;
  const fsPartialDatesLabel = (en: boolean) =>
    fsPartialPoints.map((p) => formatChartAxisDate(p.date, en)).join(' & ');
  const ecosystemLastUpdatedDate = [latestForSale?.date, stats.dmSourceDate, stats.lastUpdated, forSaleSnapshotDate]
    .filter((d): d is string => Boolean(d))
    .sort()
    .pop() as string;
  const dmStartDate = historyPoints[0]?.date || '2026-09-24';
  const latestDm = historyPoints[historyPoints.length - 1] || null;
  const latestDmDate = stats.dmSourceDate || latestDm?.date || dmStartDate;
  const latestDmCount = stats.detectedDomains || latestDm?.value || 0;
  const latestDmFetchTimestamp = stats.dmFetchedAt || null;

  // Growth within the complete-sweep ForSaleDNS observation dataset
  const forSaleGrowth = useMemo(() => {
    if (completeSweepPoints.length < 2) return null;
    const first = completeSweepPoints[0].activeListings;
    const last = completeSweepPoints[completeSweepPoints.length - 1].activeListings;
    const diff = last - first;
    const pct = ((diff / first) * 100).toFixed(1);
    return {
      firstDate: completeSweepPoints[0].date,
      lastDate: completeSweepPoints[completeSweepPoints.length - 1].date,
      firstVal: first,
      lastVal: last,
      diff,
      pct,
    };
  }, [completeSweepPoints]);

  // Chart Interactive Controls State (GSC-inspired)
  const [timeRange, setTimeRange] = useState<ChartTimeRange>('all');
  const [activeSeries, setActiveSeries] = useState<Set<ChartSeriesKey>>(
    new Set<ChartSeriesKey>(['forSale', 'domainsMonitor'])
  );

  const toggleSeries = (key: ChartSeriesKey) => {
    setActiveSeries((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        // Enforce that at least one series remains selected so the chart is never completely empty
        if (next.size > 1) {
          next.delete(key);
        }
      } else {
        next.add(key);
      }
      return next;
    });
  };

  // Filter observation points to a true calendar window anchored on the latest active series date
  const { forSalePoints: filteredForSalePoints, dmPoints: filteredDmFullPoints } = useMemo(
    () => filterSeriesByTimeRange(forSalePoints, dmFullPoints, timeRange, activeSeries),
    [forSalePoints, dmFullPoints, timeRange, activeSeries]
  );

  // Detect upstream ForSaleDNS snapshot stagnation (successful fetch, but no new daily snapshot published)
  const fsFetchDate = forSaleFetchTimestamp ? forSaleFetchTimestamp.slice(0, 10) : '';
  const fsReferenceDate = [fsFetchDate, latestDmDate].filter(Boolean).sort().pop() || '';
  const fsStagnationDays = computeDaysBetween(forSaleSnapshotDate, fsReferenceDate);
  const isForSaleStagnating = fsStagnationDays > 3;

  // ForSaleDNS SVG Chart coordinates
  const fsSvgWidth = 720;
  const fsSvgHeight = 220;
  const fsPaddingX = 55;
  const fsPaddingY = 25;

  const chartData = useMemo(
    () =>
      prepareAdoptionChartData(filteredForSalePoints, filteredDmFullPoints, {
        svgWidth: fsSvgWidth,
        svgHeight: fsSvgHeight,
        paddingX: fsPaddingX,
        paddingY: fsPaddingY,
        timelineEvents: TIMELINE_DATA,
        activeSeries,
      }),
    [filteredForSalePoints, filteredDmFullPoints, activeSeries]
  );

  const {
    chartDates,
    chartDateIndex,
    fsAllPoints,
    dmOverlayPoints,
    chartEvents,
    scale: fsScale,
    fsCompletePointsString,
    fsPartialPointsString,
    fsConformantPointsString,
    fsPricedPointsString,
    dmOverlayLine,
  } = chartData;

  const fsPointByDate = useMemo(
    () => new Map(fsAllPoints.map((p) => [p.date, p] as const)),
    [fsAllPoints]
  );
  const dmPointByDate = useMemo(
    () => new Map(dmOverlayPoints.map((p) => [p.date, p] as const)),
    [dmOverlayPoints]
  );
  const fsFullIndexByDate = useMemo(
    () => new Map(forSalePoints.map((p, i) => [p.date, i] as const)),
    [forSalePoints]
  );
  const visibleXAxisTicks = useMemo(
    () => getVisibleXAxisTickIndices(chartDates.length, timeRange === '7d' ? 7 : 6),
    [chartDates.length, timeRange]
  );
  const dmStandaloneTicks = useMemo(
    () => getVisibleXAxisTickIndices(dmFullPoints.length, 6),
    [dmFullPoints.length]
  );

  const getDmDetails = (date: string) => {
    const idx = dmFullPoints.findIndex((p) => p.date === date);
    if (idx < 0) return null;
    const value = dmFullPoints[idx].value;
    const prev = idx > 0 ? dmFullPoints[idx - 1].value : null;
    const delta = prev !== null ? value - prev : null;
    const loc = isEn ? 'en-US' : 'de-DE';
    const deltaLabel =
      delta === null
        ? (isEn ? 'First observation' : 'Erster Messpunkt')
        : `${delta > 0 ? '+' : ''}${delta.toLocaleString(loc)} ${isEn ? 'vs previous' : 'zum Vortag'}`;
    return { value, formatted: value.toLocaleString(loc), delta, deltaLabel };
  };

  // Interactive point state (hover & selection) indexed across the unified chartDates timeline
  const [hoveredDateIndex, setHoveredDateIndex] = useState<number | null>(null);
  const [selectedDateIndex, setSelectedDateIndex] = useState<number | null>(null);
  const [hoveredDm, setHoveredDm] = useState(false);
  const [hoveredDmDate, setHoveredDmDate] = useState<string | null>(null);

  // Reset pinned/hovered date when timeRange changes so indices never go out of bounds
  useEffect(() => {
    setSelectedDateIndex(null);
    setHoveredDateIndex(null);
    setHoveredDm(false);
    setHoveredDmDate(null);
  }, [timeRange]);

  // Interactive event marker state (hover & selection)
  const [hoveredEventDate, setHoveredEventDate] = useState<string | null>(null);
  const [selectedEventDate, setSelectedEventDate] = useState<string | null>(null);
  const eventLeaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleEventMarkerMouseEnter = (date: string) => {
    if (eventLeaveTimeoutRef.current) {
      clearTimeout(eventLeaveTimeoutRef.current);
      eventLeaveTimeoutRef.current = null;
    }
    setHoveredEventDate(date);
  };

  const handleEventMarkerMouseLeave = () => {
    eventLeaveTimeoutRef.current = setTimeout(() => {
      setHoveredEventDate(null);
    }, 280);
  };

  const handleTooltipMouseEnter = () => {
    if (eventLeaveTimeoutRef.current) {
      clearTimeout(eventLeaveTimeoutRef.current);
      eventLeaveTimeoutRef.current = null;
    }
  };

  const handleTooltipMouseLeave = () => {
    eventLeaveTimeoutRef.current = setTimeout(() => {
      setHoveredEventDate(null);
    }, 200);
  };

  useEffect(() => {
    return () => {
      if (eventLeaveTimeoutRef.current) {
        clearTimeout(eventLeaveTimeoutRef.current);
      }
    };
  }, []);

  const activeEventDate = selectedEventDate !== null ? selectedEventDate : hoveredEventDate;
  const activeEvent = useMemo(
    () => (activeEventDate ? chartEvents.find((e) => e.date === activeEventDate) || null : null),
    [chartEvents, activeEventDate]
  );

  const activeDateIndex =
    selectedDateIndex !== null && selectedDateIndex < chartDates.length
      ? selectedDateIndex
      : hoveredDateIndex !== null && hoveredDateIndex < chartDates.length
      ? hoveredDateIndex
      : null;
  const activeDate = activeDateIndex !== null ? chartDates[activeDateIndex] : null;
  const activePoint = activeDate ? fsPointByDate.get(activeDate) ?? null : null;
  const activeDmPoint = activeDate ? dmPointByDate.get(activeDate) ?? null : null;
  const activeDateX = useMemo(() => {
    if (activeDateIndex === null || chartDates.length === 0) return null;
    const totalSpan = Math.max(1, chartDates.length - 1);
    return Number((fsPaddingX + (activeDateIndex / totalSpan) * (fsSvgWidth - fsPaddingX * 2)).toFixed(1));
  }, [activeDateIndex, chartDates.length]);

  const inspectedDateIndex =
    activeDateIndex !== null
      ? activeDateIndex
      : chartDates.length > 0
      ? chartDates.length - 1
      : null;
  const inspectedDate = inspectedDateIndex !== null ? chartDates[inspectedDateIndex] : null;

  const activePointDetails = useMemo(() => {
    if (!activePoint) return null;
    const fullIdx = fsFullIndexByDate.get(activePoint.date);
    const prev = fullIdx !== undefined && fullIdx > 0 ? forSalePoints[fullIdx - 1] : null;
    return computePointDetails(activePoint, prev, isEn);
  }, [activePoint, fsFullIndexByDate, forSalePoints, isEn]);

  const displayDetails = useMemo(() => {
    if (!inspectedDate) return null;
    const fsPt = fsPointByDate.get(inspectedDate) ?? null;
    if (!fsPt) return null;
    const fullIdx = fsFullIndexByDate.get(fsPt.date);
    const prev = fullIdx !== undefined && fullIdx > 0 ? forSalePoints[fullIdx - 1] : null;
    return computePointDetails(fsPt, prev, isEn);
  }, [inspectedDate, fsPointByDate, fsFullIndexByDate, forSalePoints, isEn]);

  return (
    <div className="space-y-16 pb-16">
      {/* Inject Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaData) }}
      />

      {/* Hero Section */}
      <section className="pt-10 sm:pt-14 pb-12 border-b border-slate-200 bg-white relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-4">
            <ol className="flex items-center gap-2 text-xs font-mono text-slate-500">
              <li>
                <Link to={langPrefix || '/'} className="hover:text-slate-900 transition-colors">
                  {isEn ? 'Home' : 'Start'}
                </Link>
              </li>
              <li>/</li>
              <li className="text-slate-900 font-bold">{isEn ? 'Ecosystem & Adoption' : 'Ökosystem & Adoption'}</li>
            </ol>
          </nav>

          <div className="space-y-4 max-w-4xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-slate-100 border border-slate-200 font-mono text-xs font-semibold text-slate-800">
              <Globe className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                {isEn
                  ? 'IETF RFC 10023 Telemetry & Ecosystem'
                  : 'IETF RFC 10023 Telemetrie & Ökosystem'}
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-950">
              {isEn ? 'RFC 10023 Ecosystem & Adoption' : 'RFC 10023 Ökosystem & Adoption'}
            </h1>

            <p className="text-base sm:text-lg text-slate-700 leading-relaxed font-normal">
              {isEn
                ? 'RFC 10023 is a recent mechanism for publishing a domain’s availability for sale directly within the DNS. Nevertheless, registries, domain tools, scanners, developer services, and other applications already support the _for-sale record. This page transparently documents the evolution of the ecosystem based on verified sources.'
                : 'RFC 10023 ist ein noch junger Mechanismus zur Veröffentlichung der Verkaufsbereitschaft einer Domain direkt im DNS. Dennoch unterstützen bereits Registries, Domain-Tools, Scanner, Entwicklerdienste und weitere Anwendungen den _for-sale Record. Diese Seite dokumentiert die Entwicklung des Ökosystems transparent und quellenbasiert.'}
            </p>

            <div className="pt-2 text-xs font-mono text-slate-500 flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>
                {isEn
                  ? `Last updated: ${formatLongDate(ecosystemLastUpdatedDate, true)}`
                  : `Letzte Aktualisierung: ${formatLongDate(ecosystemLastUpdatedDate, false)}`}
              </span>
            </div>
          </div>

          {/* Adoption Stats / Snapshot Cards */}
          <div className="mt-10 pt-8 border-t border-slate-100">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-mono font-bold uppercase tracking-widest text-emerald-800">
                {isEn ? 'RFC 10023 Adoption Snapshot' : 'RFC 10023 Adoption Kennzahlen'}
              </h2>
              <span className="text-[11px] font-mono text-slate-500">
                {isEn ? `Status: ${formatFullDate(ecosystemLastUpdatedDate, true)}` : `Stand: ${formatFullDate(ecosystemLastUpdatedDate, false)}`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              
              {/* Card 1: Detected Domains – both independent sources side by side */}
              <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-50 border border-slate-200/90 shadow-2xs flex flex-col">
                <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 block mb-3">
                  {isEn ? 'Detected _for-sale Records' : 'Erkannte _for-sale Records'}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:divide-x divide-slate-200/70">
                  <div>
                    <div className="flex items-center gap-2 text-3xl font-extrabold text-slate-950 font-mono tracking-tight">
                      <span className="w-2.5 h-2.5 shrink-0 border-2 border-indigo-600 bg-white" aria-hidden="true"></span>
                      {latestDmCount.toLocaleString(isEn ? 'en-US' : 'de-DE')}
                    </div>
                    <span className="block mt-1 text-[11px] font-mono text-slate-500">
                      {isEn ? 'Domains Monitor · full dataset' : 'Domains Monitor · Gesamtdatensatz'}
                    </span>
                    <span className="block text-[11px] font-mono text-slate-400">{formatFullDate(latestDmDate, isEn)}</span>
                  </div>
                  {latestForSale && (
                    <div className="sm:pl-4">
                      <div className="flex items-center gap-2 text-3xl font-extrabold text-slate-950 font-mono tracking-tight">
                        <span className="w-2.5 h-2.5 shrink-0 rounded-full border-2 border-emerald-700 bg-white" aria-hidden="true"></span>
                        {latestForSale.activeListings.toLocaleString(isEn ? 'en-US' : 'de-DE')}
                      </div>
                      <span className="block mt-1 text-[11px] font-mono text-slate-500">
                        {isEn ? 'ForSaleDNS · active listings' : 'ForSaleDNS · aktive Listings'}
                      </span>
                      <span className="block text-[11px] font-mono text-slate-400">{formatFullDate(latestForSale.date, isEn)}</span>
                    </div>
                  )}
                </div>
                <div className="mt-auto pt-3 border-t border-slate-200/60 flex items-center justify-between text-[11px] font-mono text-slate-500 gap-2 mt-4">
                  <span>{isEn ? 'Different methods – not directly comparable' : 'Unterschiedliche Methodik – nicht direkt vergleichbar'}</span>
                  <span className="flex items-center gap-2">
                    <a
                      href="https://domains-monitor.com/for-sale-domains/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-700 hover:underline flex items-center gap-0.5"
                    >
                      <span>DM</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href="https://forsaledns.net/developers"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-700 hover:underline flex items-center gap-0.5"
                    >
                      <span>ForSaleDNS</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </span>
                </div>
              </div>

              {/* Card 2: Documented entries with breakdown by adoption tier */}
              {(() => {
                const total = stats.totalIntegrations || 1;
                const tiers = [
                  { key: 'native', n: stats.nativeCount, bar: 'bg-emerald-600', dot: 'bg-emerald-600', label: isEn ? 'Native integration / discovery' : 'Native Integration / Discovery' },
                  { key: 'tool', n: stats.toolCount, bar: 'bg-sky-600', dot: 'bg-sky-600', label: isEn ? 'Tools, parsers & scanners' : 'Tools, Parser & Scanner' },
                  { key: 'doc', n: stats.docCount, bar: 'bg-slate-400', dot: 'bg-slate-400', label: isEn ? 'Guides & documentation' : 'Anleitungen & Dokumentation' },
                ];
                const newest = [...ECOSYSTEM_DATA.integrations]
                  .sort((a, b) => (b.firstObserved || '').localeCompare(a.firstObserved || ''))
                  .slice(0, 3)
                  .map((i) => i.name);
                return (
                  <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-50 border border-slate-200/90 shadow-2xs flex flex-col">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500 block mb-3">
                      {isEn ? 'Documented Integrations' : 'Dokumentierte Einträge'}
                    </span>
                    <div className="flex flex-col lg:flex-row lg:items-start gap-3 lg:gap-5">
                      <div className="shrink-0 flex items-baseline gap-2 lg:block">
                        <div className="text-3xl font-extrabold text-slate-950 font-mono tracking-tight">{stats.totalIntegrations}</div>
                        <span className="block lg:mt-1 text-[11px] font-mono text-slate-500">
                          {isEn ? 'verified, with source' : 'verifiziert, mit Quelle'}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0 lg:pt-1">
                        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200" role="img"
                          aria-label={tiers.map((t) => `${t.label}: ${t.n}`).join(', ')}>
                          {tiers.map((t) => (
                            <div key={t.key} className={t.bar} style={{ width: `${(t.n / total) * 100}%` }} />
                          ))}
                        </div>
                        <ul className="mt-2.5 space-y-1 text-xs font-mono">
                          {tiers.map((t) => (
                            <li key={t.key} className="flex items-center justify-between gap-2">
                              <span className="flex items-center gap-1.5 text-slate-600 min-w-0">
                                <span className={`w-2 h-2 rounded-sm shrink-0 ${t.dot}`} aria-hidden="true"></span>
                                <span className="truncate">{t.label}</span>
                              </span>
                              <span className="font-bold text-slate-900">{t.n}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <div className="mt-auto pt-3 border-t border-slate-200/60 text-[11px] font-mono text-slate-500 mt-4">
                      {isEn ? 'Recently added: ' : 'Zuletzt aufgenommen: '}
                      <span className="text-slate-700">{newest.join(', ')}</span>
                    </div>
                  </div>
                );
              })()}

            </div>

            {/* Permanent Mandatory Notice (Requirement 10) */}
            <div className="mt-4 p-3.5 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-600 leading-relaxed font-sans flex items-start gap-2.5">
              <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <span>
                {isEn
                  ? 'Different providers use distinct data sources, scanning methodologies, and classification criteria. Telemetry metrics are therefore not directly comparable across vendors. All figures are based on publicly verifiable sources.'
                  : 'Unterschiedliche Anbieter verwenden unterschiedliche Datenquellen, Scanmethoden und Definitionen. Die Werte sind daher nicht direkt miteinander vergleichbar. Alle Angaben basieren auf öffentlich nachprüfbaren Quellen.'}
              </span>
            </div>
          </div>

        </div>
      </section>

      {/* Historical Adoption Trajectory (Requirement 8, 9, 10, 11, 12) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Main Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-emerald-800">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>{isEn ? 'Independent Telemetry & Time Series' : 'Unabhängige Telemetrie & Zeitreihen'}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight">
              {isEn ? 'RFC 10023 Adoption over time' : 'RFC 10023 Adoption im Zeitverlauf'}
            </h2>
            <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
              {isEn
                ? 'Independent telemetry networks continuously monitor the DNS deployment of RFC 10023 and _for-sale records. To maintain scientific and methodological rigor, data sources with differing scanning methodologies are always presented separately.'
                : 'Unabhängige Messsysteme erfassen fortlaufend die Verteilung von RFC 10023 und _for-sale-Records im weltweiten DNS. Zur Wahrung wissenschaftlicher und methodischer Exaktheit werden Datenquellen mit unterschiedlichen Scan-Verfahren stets getrennt ausgewiesen.'}
            </p>
          </div>
          <div className="text-xs font-mono text-slate-500 shrink-0">
            <span className="inline-block px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 font-semibold text-slate-700">
              {isEn ? '2 Independent Data Sources' : '2 unabhängige Datenreihen'}
            </span>
          </div>
        </div>

        {/* DATA SERIES 1: ForSaleDNS Historical Trend (Requirements 3, 4, 8, 11, 12) */}
        <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold uppercase tracking-wider bg-emerald-100 text-emerald-950 border border-emerald-300">
                  {isEn ? 'ForSaleDNS – Active Listings' : 'ForSaleDNS – Aktive Listings'}
                </span>
                <span className="text-xs font-mono text-slate-500">
                  {forSalePoints.length} {isEn ? 'daily observations' : 'tägliche Messpunkte'}
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-950">
                {isEn ? 'Observation History: Active RFC 10023 Listings' : 'Beobachtungs-Historie: Aktive RFC-10023-Listings'}
              </h3>
              <p className="mt-1 text-xs text-slate-500 max-w-2xl">
                {isEn
                  ? `Two independent sources, both fetched daily: ForSaleDNS counts active listings within its ${fsInventoryLabel(true)}-domain inventory; Domains Monitor counts all domains with a _for-sale record in its full dataset. Different methods – the values are not directly comparable.`
                  : `Zwei unabhängige Quellen, beide täglich abgerufen: ForSaleDNS zählt aktive Listings im eigenen Inventar (${fsInventoryLabel(false)} Domains), Domains Monitor alle Domains mit _for-sale Record im Gesamtdatensatz. Unterschiedliche Methodik – die Werte sind nicht direkt vergleichbar.`}
              </p>
            </div>
            <div className="text-left sm:text-right font-mono text-xs text-slate-500">
              <span className="font-bold text-slate-900 text-sm">
                {latestForSale ? latestForSale.activeListings.toLocaleString(isEn ? 'en-US' : 'de-DE') : '–'}
              </span>
              <span className="block text-[11px] text-slate-400">
                {isEn
                  ? `Observed active listings (${latestForSale ? formatFullDate(latestForSale.date, true) : '25 Sep 2026'})`
                  : `Beobachtete aktive Listings (${latestForSale ? formatFullDate(latestForSale.date, false) : '25.09.2026'})`}
              </span>
            </div>
          </div>

          {/* GSC-Style Interactive Metric Cards (Series Toggles) */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-[11px] font-mono uppercase tracking-wider text-slate-500">
                {isEn ? 'Metric Series (Click to toggle)' : 'Messreihen (Klick zum Ein-/Ausblenden)'}
              </span>

              {/* Time Range Selector */}
              <div
                className="inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200 self-start sm:self-auto"
                role="group"
                aria-label={isEn ? 'Select time range' : 'Zeitraum auswählen'}
              >
                {(
                  [
                    { id: '7d', label: isEn ? '7 days' : '7 Tage' },
                    { id: '28d', label: isEn ? '28 days' : '28 Tage' },
                    { id: 'all', label: isEn ? 'All' : 'Gesamt' },
                  ] as const
                ).map((range) => {
                  const isSelected = timeRange === range.id;
                  return (
                    <button
                      key={range.id}
                      type="button"
                      onClick={() => setTimeRange(range.id)}
                      aria-pressed={isSelected}
                      className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all focus:outline-none focus:ring-2 focus:ring-slate-900 ${
                        isSelected
                          ? 'bg-white text-slate-950 shadow-xs border border-slate-200'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {range.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4 Interactive Metric Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Card 1: ForSaleDNS */}
              {(() => {
                const isActive = activeSeries.has('forSale');
                return (
                  <button
                    type="button"
                    role="button"
                    aria-pressed={isActive}
                    onClick={() => toggleSeries('forSale')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleSeries('forSale');
                      }
                    }}
                    className={`p-4 rounded-xl border text-left transition-all focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
                      isActive
                        ? 'bg-white border-emerald-500 shadow-sm border-t-4 border-t-emerald-600'
                        : 'bg-slate-50/80 border-slate-200 opacity-60 hover:opacity-85'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 mb-1">
                      <span className="font-semibold uppercase tracking-wider text-emerald-800">
                        ForSaleDNS
                      </span>
                      <span className="w-2.5 h-2.5 rounded-full border-2 border-emerald-700 bg-emerald-600" aria-hidden="true" />
                    </div>
                    <div className="text-2xl font-extrabold font-mono text-slate-950 tracking-tight">
                      {latestForSale ? latestForSale.activeListings.toLocaleString(isEn ? 'en-US' : 'de-DE') : '–'}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-1">
                      {isEn ? 'Active Listings' : 'Aktive Listings'}
                    </div>
                  </button>
                );
              })()}

              {/* Card 2: RFC-10023-konform */}
              {(() => {
                const isActive = activeSeries.has('conformant');
                const conformantCount = latestDetailedForSale?.conformant ?? 0;
                const totalListings = latestDetailedForSale?.activeListings ?? 1;
                const conformantPct = ((conformantCount / totalListings) * 100).toFixed(1);
                return (
                  <button
                    type="button"
                    role="button"
                    aria-pressed={isActive}
                    onClick={() => toggleSeries('conformant')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleSeries('conformant');
                      }
                    }}
                    className={`p-4 rounded-xl border text-left transition-all focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                      isActive
                        ? 'bg-white border-teal-500 shadow-sm border-t-4 border-t-teal-600'
                        : 'bg-slate-50/80 border-slate-200 opacity-60 hover:opacity-85'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 mb-1">
                      <span className="font-semibold uppercase tracking-wider text-teal-800">
                        {isEn ? 'RFC 10023 conformant' : 'RFC-10023-konform'}
                      </span>
                      <span className="w-2.5 h-2.5 rounded-xs border-2 border-teal-700 bg-teal-600" aria-hidden="true" />
                    </div>
                    <div className="text-2xl font-extrabold font-mono text-slate-950 tracking-tight">
                      {conformantCount.toLocaleString(isEn ? 'en-US' : 'de-DE')}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-1">
                      {isEn ? `${conformantPct}% valid` : `${conformantPct.replace('.', ',')} % valide`}
                      {isUsingStatsFallback && latestDetailedForSale
                        ? ` · ${formatChartAxisDate(latestDetailedForSale.date, isEn)}`
                        : ''}
                    </div>
                  </button>
                );
              })()}

              {/* Card 3: Mit Preisangabe */}
              {(() => {
                const isActive = activeSeries.has('priced');
                const pricedCount = latestDetailedForSale?.priced ?? 0;
                const totalListings = latestDetailedForSale?.activeListings ?? 1;
                const pricedPct = ((pricedCount / totalListings) * 100).toFixed(1);
                return (
                  <button
                    type="button"
                    role="button"
                    aria-pressed={isActive}
                    onClick={() => toggleSeries('priced')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleSeries('priced');
                      }
                    }}
                    className={`p-4 rounded-xl border text-left transition-all focus:outline-none focus:ring-2 focus:ring-amber-600 ${
                      isActive
                        ? 'bg-white border-amber-500 shadow-sm border-t-4 border-t-amber-600'
                        : 'bg-slate-50/80 border-slate-200 opacity-60 hover:opacity-85'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 mb-1">
                      <span className="font-semibold uppercase tracking-wider text-amber-900">
                        {isEn ? 'With price' : 'Mit Preisangabe'}
                      </span>
                      <span className="w-2.5 h-2.5 rounded-xs border-2 border-amber-700 bg-amber-600" aria-hidden="true" />
                    </div>
                    <div className="text-2xl font-extrabold font-mono text-slate-950 tracking-tight">
                      {pricedCount.toLocaleString(isEn ? 'en-US' : 'de-DE')}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-1">
                      {isEn ? `${pricedPct}% with fixed price` : `${pricedPct.replace('.', ',')} % mit Festpreis`}
                      {isUsingStatsFallback && latestDetailedForSale
                        ? ` · ${formatChartAxisDate(latestDetailedForSale.date, isEn)}`
                        : ''}
                    </div>
                  </button>
                );
              })()}

              {/* Card 4: Domains Monitor */}
              {(() => {
                const isActive = activeSeries.has('domainsMonitor');
                return (
                  <button
                    type="button"
                    role="button"
                    aria-pressed={isActive}
                    onClick={() => toggleSeries('domainsMonitor')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        toggleSeries('domainsMonitor');
                      }
                    }}
                    className={`p-4 rounded-xl border text-left transition-all focus:outline-none focus:ring-2 focus:ring-indigo-600 ${
                      isActive
                        ? 'bg-white border-indigo-500 shadow-sm border-t-4 border-t-indigo-600'
                        : 'bg-slate-50/80 border-slate-200 opacity-60 hover:opacity-85'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 mb-1">
                      <span className="font-semibold uppercase tracking-wider text-indigo-900">
                        Domains Monitor
                      </span>
                      <span className="w-2.5 h-2.5 border-2 border-indigo-600 bg-indigo-600" aria-hidden="true" />
                    </div>
                    <div className="text-2xl font-extrabold font-mono text-slate-950 tracking-tight">
                      {latestDmCount.toLocaleString(isEn ? 'en-US' : 'de-DE')}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-1">
                      {isEn ? 'Detected Domains' : 'Erkannte Domains'}
                    </div>
                  </button>
                );
              })()}
            </div>
          </div>

          {/* Transparent note when ForSaleDNS live /api/v1/stats supplements a lagging /api/v1/adoption-history */}
          {isUsingStatsFallback && latestDetailedForSale && latestForSale && (
            <div className="p-3.5 rounded-xl bg-slate-100/90 border border-slate-200 text-xs text-slate-700 leading-relaxed flex items-start gap-2.5">
              <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <p>
                {isEn
                  ? `ForSaleDNS live continuation: The /api/v1/adoption-history endpoint published its last detailed breakdown on ${formatFullDate(latestDetailedForSale.date, true)}. Subsequent active-listing totals (latest: ${latestForSale.activeListings.toLocaleString('en-US')} on ${formatFullDate(latestForSale.date, true)}) are recorded daily from the official GET /api/v1/stats endpoint.`
                  : `ForSaleDNS Live-Fortführung: Der Endpunkt /api/v1/adoption-history hat seinen letzten Detail-Snapshot am ${formatFullDate(latestDetailedForSale.date, false)} veröffentlicht. Aktuelle Gesamtwerte aktiver Listings (zuletzt ${latestForSale.activeListings.toLocaleString('de-DE')} am ${formatFullDate(latestForSale.date, false)}) werden täglich aus dem offiziellen Endpunkt GET /api/v1/stats fortgeschrieben.`}
              </p>
            </div>
          )}

          {/* Upstream stagnation transparency notice when ForSaleDNS has not published a new daily snapshot */}
          {isForSaleStagnating && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-300/80 text-xs text-amber-950 leading-relaxed flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-amber-950">
                  {isEn
                    ? `ForSaleDNS adoption-history snapshot unchanged since ${formatFullDate(forSaleSnapshotDate, true)}`
                    : `ForSaleDNS Adoption-History-Datenstand unverändert seit dem ${formatFullDate(forSaleSnapshotDate, false)}`}
                </p>
                <p className="text-amber-900">
                  {isEn
                    ? `Our automated pipeline last checked the public ForSaleDNS API (/api/v1/adoption-history) successfully on ${formatFetchTimestamp(forSaleFetchTimestamp, true)}, but the upstream provider has not published any new daily observation since ${formatFullDate(forSaleSnapshotDate, true)} (${fsStagnationDays} days ago). To preserve data integrity, the green ForSaleDNS curve intentionally stops at its last verified snapshot and is never extrapolated. Domains Monitor continues updating daily (latest: ${formatFullDate(latestDmDate, true)}).`
                    : `Unsere automatisierte Pipeline hat die öffentliche ForSaleDNS-API (/api/v1/adoption-history) zuletzt am ${formatFetchTimestamp(forSaleFetchTimestamp, false)} erfolgreich geprüft; die Quelle hat jedoch seit dem ${formatFullDate(forSaleSnapshotDate, false)} (vor ${fsStagnationDays} Tagen) keinen neuen Tagessnapshot veröffentlicht. Aus Gründen der Datenintegrität endet die grüne ForSaleDNS-Kurve bewusst am letzten verifizierten Messpunkt und wird nicht künstlich fortgeschrieben. Domains Monitor wird unabhängig davon täglich aktualisiert (Stand: ${formatFullDate(latestDmDate, false)}).`}
                </p>
              </div>
            </div>
          )}

          {/* SVG Chart for ForSaleDNS with Interactive Observation Points */}
          <div
            className="w-full bg-slate-50/70 p-4 sm:p-6 rounded-xl border border-slate-200"
            onClick={() => {
              if (selectedDateIndex !== null) setSelectedDateIndex(null);
              if (selectedEventDate !== null) setSelectedEventDate(null);
            }}
          >
            {/* Interactive Telemetry Inspector Banner (Permanent, unclipped, 100% stable, zero layout shift) */}
            {inspectedDate && (
              <div className="mb-4 p-3.5 sm:p-4 rounded-xl bg-slate-900 text-white border border-slate-800 shadow-sm select-none min-h-[112px]">
                <div className="flex flex-col gap-1.5 pb-2.5 border-b border-slate-800">
                  <div className="flex items-center gap-2 flex-wrap">
                    {/* Stepper buttons for day-by-day telemetry navigation across the unified timeline */}
                    <div className="flex items-center gap-1 bg-slate-800 p-0.5 rounded-lg border border-slate-700">
                      <button
                        type="button"
                        disabled={inspectedDateIndex === null || inspectedDateIndex <= 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (inspectedDateIndex !== null && inspectedDateIndex > 0) {
                            setSelectedDateIndex(inspectedDateIndex - 1);
                          }
                        }}
                        className="p-1 rounded hover:bg-slate-700 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                        title={isEn ? 'Previous observation' : 'Vorheriger Messpunkt'}
                        aria-label={isEn ? 'Previous observation' : 'Vorheriger Messpunkt'}
                      >
                        <ChevronLeft className="w-3.5 h-3.5 text-slate-300" />
                      </button>
                      <button
                        type="button"
                        disabled={inspectedDateIndex === null || inspectedDateIndex >= chartDates.length - 1}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (inspectedDateIndex !== null && inspectedDateIndex < chartDates.length - 1) {
                            setSelectedDateIndex(inspectedDateIndex + 1);
                          }
                        }}
                        className="p-1 rounded hover:bg-slate-700 disabled:opacity-30 disabled:pointer-events-none transition-colors"
                        title={isEn ? 'Next observation' : 'Nächster Messpunkt'}
                        aria-label={isEn ? 'Next observation' : 'Nächster Messpunkt'}
                      >
                        <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                      </button>
                    </div>

                    <span className="font-mono font-bold text-sm text-white">
                      {formatFullDate(inspectedDate, isEn)}
                    </span>

                    {displayDetails ? (
                      inspectedDate && fsPointByDate.get(inspectedDate)?.sourceEndpoint === 'stats' ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-sky-950 text-sky-300 border border-sky-800">
                          {isEn ? 'Live Stats (/api/v1/stats)' : 'Live-Stats (/api/v1/stats)'}
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                            displayDetails.sweepComplete
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                              : 'bg-amber-950 text-amber-300 border border-amber-800'
                          }`}
                        >
                          {displayDetails.sweepBadge}
                        </span>
                      )
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-indigo-950 text-indigo-300 border border-indigo-800">
                        {isEn ? 'Domains Monitor only' : 'Nur Domains Monitor'}
                      </span>
                    )}

                    {selectedDateIndex !== null ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-800">
                        <span>{isEn ? 'Pinned' : 'Fixiert'}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDateIndex(null);
                          }}
                          className="hover:text-white ml-0.5"
                          aria-label={isEn ? 'Unpin' : 'Lösen'}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ) : activeDateIndex !== null ? (
                      <span className="text-[11px] font-mono text-slate-400">
                        {isEn ? '(Click to pin)' : '(Klick zum Fixieren)'}
                      </span>
                    ) : (
                      <span className="text-[11px] font-mono text-slate-400">
                        {isEn ? 'Latest snapshot · Hover points to inspect' : 'Jüngster Messpunkt · Hover über Datenpunkte für Details'}
                      </span>
                    )}
                  </div>

                  {displayDetails ? (
                    <div className="flex items-baseline gap-2 font-mono flex-wrap">
                      <span className="text-xs text-slate-400">{isEn ? 'ForSaleDNS Active Listings:' : 'ForSaleDNS Aktive Listings:'}</span>
                      <span className="text-lg font-extrabold text-white">
                        {displayDetails.formattedActiveListings}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          displayDetails.delta === null
                            ? 'text-slate-400'
                            : displayDetails.delta > 0
                            ? 'text-emerald-400'
                            : displayDetails.delta < 0
                            ? 'text-rose-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {displayDetails.deltaVsPreviousLabel}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-baseline gap-2 font-mono flex-wrap">
                      <span className="text-xs text-slate-500">{isEn ? 'ForSaleDNS Active Listings:' : 'ForSaleDNS Aktive Listings:'}</span>
                      <span className="text-lg font-extrabold text-slate-600">–</span>
                      <span className="text-xs text-slate-500">
                        {isEn
                          ? `no ForSaleDNS snapshot on this date (last: ${formatFullDate(forSaleSnapshotDate, true)})`
                          : `kein ForSaleDNS-Snapshot an diesem Datum (zuletzt: ${formatFullDate(forSaleSnapshotDate, false)})`}
                      </span>
                    </div>
                  )}
                  {(() => {
                    const dm = getDmDetails(inspectedDate);
                    // Always render this row (placeholder when no DM value) so the inspector keeps a
                    // constant height – otherwise the chart below shifts while hovering and flickers.
                    if (!dm) {
                      return (
                        <div className="flex items-baseline gap-2 font-mono flex-wrap px-1 -mx-1">
                          <span className="text-xs text-slate-500">
                            {isEn ? 'Domains Monitor (full dataset):' : 'Domains Monitor (Gesamtdatensatz):'}
                          </span>
                          <span className="text-lg font-extrabold text-slate-600">–</span>
                          <span className="text-xs text-slate-500">
                            {inspectedDate < DM_FULL_DATASET_START
                              ? (isEn
                                  ? `series starts ${formatFullDate(DM_FULL_DATASET_START, true)}`
                                  : `Messreihe ab ${formatFullDate(DM_FULL_DATASET_START, false)}`)
                              : (isEn ? 'no observation on this date' : 'kein Messpunkt an diesem Datum')}
                          </span>
                        </div>
                      );
                    }
                    return (
                      <div
                        className={`flex items-baseline gap-2 font-mono flex-wrap rounded px-1 -mx-1 ${
                          hoveredDm || !displayDetails ? 'bg-indigo-950/80 ring-1 ring-indigo-700' : ''
                        }`}
                      >
                        <span className="text-xs text-indigo-300">
                          {isEn ? 'Domains Monitor (full dataset):' : 'Domains Monitor (Gesamtdatensatz):'}
                        </span>
                        <span className="text-lg font-extrabold text-indigo-100">{dm.formatted}</span>
                        <span
                          className={`text-xs font-semibold ${
                            dm.delta === null ? 'text-slate-400' : dm.delta > 0 ? 'text-emerald-400' : dm.delta < 0 ? 'text-rose-400' : 'text-slate-400'
                          }`}
                        >
                          {dm.deltaLabel}
                        </span>
                      </div>
                    );
                  })()}
                </div>

                {/* Secondary Metrics 4-column grid */}
                {(() => {
                  const hasDetailedMetrics =
                    Boolean(displayDetails) &&
                    !(inspectedDate && fsPointByDate.get(inspectedDate)?.sourceEndpoint === 'stats');
                  return (
                <div className="pt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
                  <div className="flex flex-col">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider">
                      {isEn ? 'RFC-10023 Conformant' : 'RFC-10023-konform'}
                    </span>
                    <span className="text-slate-200 font-bold mt-0.5">
                      {hasDetailedMetrics && displayDetails ? (
                        <>
                          {displayDetails.conformantFormatted}{' '}
                          <span className="text-emerald-400 text-[10px] font-semibold">({displayDetails.conformantPct})</span>
                        </>
                      ) : (
                        <span className="text-slate-500">–</span>
                      )}
                    </span>
                  </div>

                  <div className="flex flex-col">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider">DNSSEC</span>
                    <span className="text-slate-200 font-bold mt-0.5">
                      {hasDetailedMetrics && displayDetails ? (
                        <>
                          {displayDetails.dnssecFormatted}{' '}
                          <span className="text-slate-400 text-[10px]">({displayDetails.dnssecPct})</span>
                        </>
                      ) : (
                        <span className="text-slate-500">–</span>
                      )}
                    </span>
                  </div>

                  <div className="flex flex-col">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider">
                      {isEn ? 'With Price' : 'Mit Festpreis'}
                    </span>
                    <span className="text-slate-200 font-bold mt-0.5">
                      {hasDetailedMetrics && displayDetails ? (
                        <>
                          {displayDetails.pricedFormatted}{' '}
                          <span className="text-slate-400 text-[10px]">({displayDetails.pricedPct})</span>
                        </>
                      ) : (
                        <span className="text-slate-500">–</span>
                      )}
                    </span>
                  </div>

                  <div className="flex flex-col">
                    <span className="text-[10px] text-slate-400 uppercase tracking-wider">
                      {isEn ? 'Observation Scope' : 'Messumfang'}
                    </span>
                    <span className="text-slate-200 font-bold mt-0.5">
                      {displayDetails ? (
                        <>
                          {displayDetails.sweepPct}{' '}
                          <span className="text-slate-400 text-[10px]">
                            ({displayDetails.sweepComplete ? (isEn ? 'Full sweep' : 'Vollständig') : (isEn ? 'Partial' : 'Teilscan')})
                          </span>
                        </>
                      ) : (
                        <span className="text-slate-500">–</span>
                      )}
                    </span>
                  </div>
                </div>
                  );
                })()}
              </div>
            )}

            <div className="overflow-x-auto sm:overflow-visible relative">
              <div className="min-w-[640px] relative">
                <svg
                  viewBox={`0 0 ${fsSvgWidth} ${fsSvgHeight}`}
                  className="w-full h-44 sm:h-52 overflow-visible"
                  onMouseLeave={() => {
                    setHoveredDateIndex(null);
                    setHoveredDm(false);
                    setHoveredDmDate(null);
                  }}
                >
                  {/* Dynamic horizontal grid lines & compact Y-axis labels */}
                  {fsScale.gridLines.map((val) => {
                    const y = calculateSvgY(val, fsScale, fsSvgHeight, fsPaddingY);
                    return (
                      <g key={val}>
                        <line
                          x1={fsPaddingX}
                          y1={y}
                          x2={fsSvgWidth - fsPaddingX}
                          y2={y}
                          stroke="#e2e8f0"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={fsPaddingX - 10}
                          y={y + 3}
                          textAnchor="end"
                          className="text-[10px] font-mono fill-slate-500 font-medium"
                        >
                          {formatYAxisCompact(val, isEn)}
                        </text>
                      </g>
                    );
                  })}

                  {/* Base axis line */}
                  <line
                    x1={fsPaddingX}
                    y1={fsSvgHeight - fsPaddingY}
                    x2={fsSvgWidth - fsPaddingX}
                    y2={fsSvgHeight - fsPaddingY}
                    stroke="#cbd5e1"
                  />

                  {/* ForSaleDNS: Partial sweep segment */}
                  {activeSeries.has('forSale') && fsPartialPointsString && (
                    <polyline
                      fill="none"
                      stroke="#d97706"
                      strokeWidth="2"
                      strokeDasharray="4 4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={fsPartialPointsString}
                    />
                  )}

                  {/* ForSaleDNS: Complete sweep segment */}
                  {activeSeries.has('forSale') && fsCompletePointsString && (
                    <polyline
                      fill="none"
                      stroke="#059669"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={fsCompletePointsString}
                    />
                  )}

                  {/* ForSaleDNS secondary series: Conformant */}
                  {activeSeries.has('conformant') && fsConformantPointsString && (
                    <polyline
                      fill="none"
                      stroke="#0d9488"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={fsConformantPointsString}
                    />
                  )}

                  {/* ForSaleDNS secondary series: Priced */}
                  {activeSeries.has('priced') && fsPricedPointsString && (
                    <polyline
                      fill="none"
                      stroke="#d97706"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={fsPricedPointsString}
                    />
                  )}

                  {/* Domains Monitor overlay (full dataset) */}
                  {activeSeries.has('domainsMonitor') && dmOverlayLine && (
                    <polyline
                      fill="none"
                      stroke="#4f46e5"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={dmOverlayLine}
                      className="pointer-events-none"
                    />
                  )}
                  {activeSeries.has('domainsMonitor') &&
                    dmOverlayPoints.map((pt, i) => {
                      const isLast = i === dmOverlayPoints.length - 1;
                      const isDateActive = activeDate === pt.date;
                      return (
                        <g key={`dm-${pt.date}`} className="pointer-events-none">
                          {isDateActive && (
                            <rect
                              x={pt.x - 7}
                              y={pt.y - 7}
                              width={14}
                              height={14}
                              className="fill-none stroke-indigo-400/60 stroke-[3px]"
                            />
                          )}
                          <rect
                            x={pt.x - 3.5}
                            y={pt.y - 3.5}
                            width={7}
                            height={7}
                            className={
                              isDateActive
                                ? 'fill-indigo-600 stroke-white stroke-2'
                                : 'fill-white stroke-indigo-600 stroke-2'
                            }
                          />
                          {isLast && (
                            <text
                              x={pt.x}
                              y={pt.y - 9}
                              textAnchor="middle"
                              className="text-[9px] font-mono font-bold fill-indigo-800"
                            >
                              {formatYAxisCompact(pt.value, isEn)}
                            </text>
                          )}
                        </g>
                      );
                    })}

                  {/* Curated event / milestone vertical guidelines */}
                  {chartEvents.map((evt) => {
                    const isEvtActive = activeEventDate === evt.date;
                    return (
                      <line
                        key={`evt-line-${evt.date}`}
                        x1={evt.x}
                        y1={16}
                        x2={evt.x}
                        y2={fsSvgHeight - fsPaddingY}
                        stroke={isEvtActive ? '#f59e0b' : '#94a3b8'}
                        strokeWidth={isEvtActive ? 1.5 : 1}
                        strokeDasharray="2 3"
                        className="pointer-events-none transition-colors opacity-70"
                      />
                    );
                  })}

                  {/* Curated event / milestone top marker icons */}
                  {chartEvents.map((evt) => {
                    const isEvtActive = activeEventDate === evt.date;
                    return (
                      <g key={`evt-marker-${evt.date}`} className="pointer-events-none">
                        {isEvtActive && (
                          <circle
                            cx={evt.x}
                            cy={10}
                            r={7.5}
                            className="fill-none stroke-amber-500/40 stroke-[2.5px]"
                          />
                        )}
                        <path
                          d={`M ${evt.x} 5.5 L ${evt.x + 4.5} 10 L ${evt.x} 14.5 L ${evt.x - 4.5} 10 Z`}
                          className={
                            isEvtActive
                              ? 'fill-amber-500 stroke-slate-950 stroke-[1.5px]'
                              : 'fill-slate-700 stroke-white stroke-1'
                          }
                        />
                      </g>
                    );
                  })}

                  {/* Active Date Vertical Guide Line to X-Axis (works for both ForSaleDNS & Domains-Monitor-only dates) */}
                  {activeDateX !== null && (
                    <line
                      x1={activeDateX}
                      y1={fsPaddingY}
                      x2={activeDateX}
                      y2={fsSvgHeight - fsPaddingY}
                      stroke="#94a3b8"
                      strokeWidth="1.5"
                      strokeDasharray="3 3"
                      className="pointer-events-none"
                    />
                  )}

                  {/* Active ForSaleDNS Point Halo / Ring */}
                  {activePoint && activeSeries.has('forSale') && (
                    <g className="pointer-events-none">
                      <circle
                        cx={activePoint.x}
                        cy={activePoint.y}
                        r={7.5}
                        className={
                          !activePoint.sweepComplete
                            ? 'fill-none stroke-amber-500/50 stroke-[3px]'
                            : 'fill-none stroke-emerald-500/50 stroke-[3px]'
                        }
                      />
                      <circle
                        cx={activePoint.x}
                        cy={activePoint.y}
                        r={4.5}
                        className={
                          !activePoint.sweepComplete
                            ? 'fill-amber-500 stroke-white stroke-2'
                            : 'fill-emerald-600 stroke-white stroke-2'
                        }
                      />
                    </g>
                  )}

                  {/* Individual ForSaleDNS observation points */}
                  {activeSeries.has('forSale') &&
                    fsAllPoints.map((pt) => {
                      const isPartial = !pt.sweepComplete;
                      const isLastPoint = pt.idx === fsAllPoints.length - 1;
                      const isActive = activeDate === pt.date;

                      return (
                        <g key={`pt-${pt.date}`} className="pointer-events-none">
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isActive ? 5 : isLastPoint ? 4 : 2}
                            className={
                              isActive
                                ? (isPartial ? 'fill-amber-500 stroke-white stroke-2' : 'fill-emerald-600 stroke-white stroke-2')
                                : (isPartial
                                    ? 'fill-white stroke-amber-600 stroke-1.5'
                                    : 'fill-white stroke-emerald-700 stroke-1.5')
                            }
                          />

                          {/* Value callout on final ForSaleDNS point */}
                          {isLastPoint && !isActive && (
                            <text
                              x={pt.x}
                              y={pt.y - 8}
                              textAnchor="middle"
                              className="text-[9px] font-mono font-bold fill-slate-800"
                            >
                              {formatYAxisCompact(pt.activeListings, isEn)}
                            </text>
                          )}
                        </g>
                      );
                    })}

                  {/* De-cluttered, non-overlapping X-axis date labels across the unified timeline */}
                  {chartDates.map((date, dateIdx) => {
                    if (!visibleXAxisTicks.has(dateIdx)) return null;
                    const totalSpan = Math.max(1, chartDates.length - 1);
                    const x = fsPaddingX + (dateIdx / totalSpan) * (fsSvgWidth - fsPaddingX * 2);
                    const isDateActive = activeDate === date;
                    const isDmOnlyEnd =
                      dateIdx === chartDates.length - 1 &&
                      !fsPointByDate.has(date) &&
                      dmPointByDate.has(date);
                    return (
                      <text
                        key={`xaxis-${date}`}
                        x={x}
                        y={fsSvgHeight - fsPaddingY + 14}
                        textAnchor="middle"
                        className={`text-[9px] font-mono ${
                          isDateActive
                            ? 'fill-slate-900 font-bold'
                            : isDmOnlyEnd
                            ? 'fill-indigo-700 font-bold'
                            : 'fill-slate-500 font-medium'
                        }`}
                      >
                        {formatChartAxisDate(date, isEn)}
                      </text>
                    );
                  })}

                  {/* Full-height contiguous vertical slices across ALL chartDates (including Domains-Monitor-only dates) */}
                  {chartDates.map((date, dIdx) => {
                    const totalSpan = Math.max(1, chartDates.length - 1);
                    const centerX = fsPaddingX + (dIdx / totalSpan) * (fsSvgWidth - fsPaddingX * 2);
                    const sliceWidth = (fsSvgWidth - fsPaddingX * 2) / totalSpan;
                    const isFirst = dIdx === 0;
                    const isLast = dIdx === chartDates.length - 1;
                    const x = isFirst ? fsPaddingX - 10 : centerX - sliceWidth / 2;
                    const width = isFirst || isLast ? sliceWidth / 2 + 10 : sliceWidth;
                    const isSelected = selectedDateIndex === dIdx;
                    const fsPt = fsPointByDate.get(date);
                    const dmPt = dmPointByDate.get(date);
                    const ariaParts: string[] = [formatFullDate(date, isEn)];
                    if (fsPt) {
                      ariaParts.push(
                        `ForSaleDNS: ${fsPt.activeListings.toLocaleString(isEn ? 'en-US' : 'de-DE')}`
                      );
                    }
                    if (dmPt) {
                      ariaParts.push(
                        `Domains Monitor: ${dmPt.value.toLocaleString(isEn ? 'en-US' : 'de-DE')}`
                      );
                    }

                    return (
                      <rect
                        key={`hitbox-${date}`}
                        x={x}
                        y={22}
                        width={width}
                        height={fsSvgHeight - 22}
                        fill="transparent"
                        className="cursor-pointer focus:outline-none"
                        tabIndex={0}
                        role="button"
                        aria-pressed={isSelected}
                        aria-label={ariaParts.join(', ')}
                        onMouseEnter={() => {
                          setHoveredDateIndex(dIdx);
                          if (!fsPt && dmPt) {
                            setHoveredDm(true);
                            setHoveredDmDate(date);
                          } else {
                            setHoveredDm(false);
                            setHoveredDmDate(null);
                          }
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedDateIndex((prev) => (prev === dIdx ? null : dIdx));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedDateIndex((prev) => (prev === dIdx ? null : dIdx));
                          } else if (e.key === 'ArrowRight' && dIdx < chartDates.length - 1) {
                            e.preventDefault();
                            setSelectedDateIndex(dIdx + 1);
                          } else if (e.key === 'ArrowLeft' && dIdx > 0) {
                            e.preventDefault();
                            setSelectedDateIndex(dIdx - 1);
                          } else if (e.key === 'Escape') {
                            setSelectedDateIndex(null);
                            setHoveredDateIndex(null);
                          }
                        }}
                      />
                    );
                  })}

                  {/* Hover targets for Domains Monitor points (on top of the slices) */}
                  {activeSeries.has('domainsMonitor') &&
                    dmOverlayPoints.map((pt) => {
                      const dIdx = chartDateIndex.get(pt.date);
                      return (
                        <rect
                          key={`dm-hit-${pt.date}`}
                          x={pt.x - 12}
                          y={pt.y - 12}
                          width={24}
                          height={24}
                          fill="transparent"
                          className="cursor-pointer"
                          aria-label={`Domains Monitor ${pt.date}: ${pt.value}`}
                          onMouseEnter={() => {
                            if (dIdx !== undefined) setHoveredDateIndex(dIdx);
                            setHoveredDm(true);
                            setHoveredDmDate(pt.date);
                          }}
                          onMouseLeave={() => {
                            setHoveredDm(false);
                            setHoveredDmDate(null);
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (dIdx !== undefined) {
                              setSelectedDateIndex((prev) => (prev === dIdx ? null : dIdx));
                            }
                          }}
                        />
                      );
                    })}

                  {/* Interactive hit areas for event markers along top edge (y=0..22) */}
                  {chartEvents.map((evt) => {
                    const isEvtSelected = selectedEventDate === evt.date;
                    const isEvtActive = activeEventDate === evt.date;
                    const evtLabel = `${formatFullDate(evt.date, isEn)}: ${isEn ? evt.titleEn : evt.title}`;

                    return (
                      <rect
                        key={`evt-hit-${evt.date}`}
                        x={evt.x - 12}
                        y={0}
                        width={24}
                        height={22}
                        fill="transparent"
                        className="cursor-pointer focus:outline-none"
                        tabIndex={0}
                        role="button"
                        aria-pressed={isEvtSelected}
                        aria-expanded={isEvtActive}
                        aria-haspopup="dialog"
                        aria-label={evtLabel}
                        onMouseEnter={() => handleEventMarkerMouseEnter(evt.date)}
                        onMouseLeave={handleEventMarkerMouseLeave}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedEventDate((prev) => (prev === evt.date ? null : evt.date));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedEventDate((prev) => (prev === evt.date ? null : evt.date));
                          } else if (e.key === 'Escape') {
                            setSelectedEventDate(null);
                            setHoveredEventDate(null);
                          }
                        }}
                      />
                    );
                  })}
                </svg>

                {/* Floating Event / Milestone Tooltip (Desktop hover/click & Mobile tap) */}
                {activeEvent && (
                  <div
                    className="absolute z-30 transition-all duration-75 pt-2 -mt-2"
                    style={{
                      left: `${(activeEvent.x / fsSvgWidth) * 100}%`,
                      top: '20px',
                      transform: getEventTooltipTransform(activeEvent.x, fsSvgWidth),
                    }}
                    onMouseEnter={handleTooltipMouseEnter}
                    onMouseLeave={handleTooltipMouseLeave}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Invisible hover bridge connecting marker to tooltip card so cursor never loses hover */}
                    <div className="absolute -top-3 left-0 right-0 h-4 pointer-events-auto" aria-hidden="true" />
                    <div className="bg-slate-900/98 text-white rounded-xl shadow-2xl border border-slate-700/80 p-3.5 w-72 max-w-[calc(100vw-3rem)] text-xs backdrop-blur-md relative pointer-events-auto">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800 text-[11px] font-mono">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="w-2 h-2 rotate-45 bg-amber-500 rounded-xs shrink-0" aria-hidden="true" />
                          <span className="font-bold text-slate-200">
                            {formatFullDate(activeEvent.date, isEn)}
                          </span>
                          <span className="text-slate-500">·</span>
                          <span className="text-amber-400 font-semibold uppercase text-[10px] tracking-wider">
                            {activeEvent.category}
                          </span>
                        </div>
                        {selectedEventDate !== null && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEventDate(null);
                            }}
                            className="text-slate-400 hover:text-white p-0.5 rounded transition-colors"
                            title={isEn ? 'Close' : 'Schließen'}
                            aria-label={isEn ? 'Close' : 'Schließen'}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="mt-2 font-bold text-slate-100 text-xs leading-snug">
                        {isEn ? activeEvent.titleEn : activeEvent.title}
                      </div>

                      <p className="mt-1.5 text-[11px] text-slate-300 leading-relaxed font-sans">
                        {isEn ? activeEvent.descriptionEn : activeEvent.description}
                      </p>

                      {activeEvent.sourceUrl && (
                        <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between">
                          <span className="text-[10px] font-mono text-slate-400">
                            {isEn ? 'Source:' : 'Quelle:'}
                          </span>
                          <a
                            href={activeEvent.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] font-mono font-medium text-emerald-400 hover:text-emerald-300 hover:underline"
                          >
                            <span>{isEn ? 'Verified source' : 'Verifizierte Quelle'}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Floating indicator for a hovered or pinned Domains Monitor point */}
                {(hoveredDmDate || (!activePoint && activeDmPoint?.date)) && (() => {
                  const targetDate = hoveredDmDate || activeDmPoint?.date;
                  const dmPt = targetDate ? dmOverlayPoints.find((p) => p.date === targetDate) : null;
                  const dm = dmPt ? getDmDetails(dmPt.date) : null;
                  if (!dmPt || !dm) return null;
                  return (
                    <div
                      className="hidden md:block absolute z-20 pointer-events-none select-none"
                      style={{
                        left: `${(dmPt.x / fsSvgWidth) * 100}%`,
                        top: `${(dmPt.y / fsSvgHeight) * 100}%`,
                        transform: getCompactTooltipTransform(dmPt.x, dmPt.y, fsSvgWidth),
                      }}
                    >
                      <div className="bg-indigo-950/95 text-white rounded-lg shadow-xl border border-indigo-700/80 px-2.5 py-1 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <span className="font-mono font-bold text-xs text-indigo-100">
                            {formatFullDate(dmPt.date, isEn)}
                          </span>
                          <span className="text-indigo-400 font-mono text-[10px]">·</span>
                          <span className="font-mono font-extrabold text-xs text-white">{dm.formatted}</span>
                        </div>
                        <div className="text-[10px] font-mono mt-0.5 leading-none text-indigo-300">
                          Domains Monitor · {dm.deltaLabel}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Compact Floating Indicator directly at the point (pointer-events-none, never crashes, never clips) */}
                {!hoveredDm && activePoint && activePointDetails && (
                  <div
                    className="hidden md:block absolute z-20 pointer-events-none select-none transition-all duration-75 ease-out"
                    style={{
                      left: `${(activePoint.x / fsSvgWidth) * 100}%`,
                      top: `${(activePoint.y / fsSvgHeight) * 100}%`,
                      transform: getCompactTooltipTransform(activePoint.x, activePoint.y, fsSvgWidth),
                    }}
                  >
                    <div className="bg-slate-950/95 text-white rounded-lg shadow-xl border border-slate-700/80 px-2.5 py-1 text-center whitespace-nowrap backdrop-blur-xs">
                      <div className="flex items-center justify-center gap-1.5">
                        <span className="font-mono font-bold text-xs text-slate-100">
                          {activePointDetails.formattedDate}
                        </span>
                        <span className="text-slate-500 font-mono text-[10px]">·</span>
                        <span className="font-mono font-extrabold text-xs text-white">
                          {activePointDetails.formattedActiveListings}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono mt-0.5 leading-none">
                        <span
                          className={
                            activePointDetails.delta === null
                              ? 'text-slate-400'
                              : activePointDetails.delta > 0
                              ? 'text-emerald-400 font-semibold'
                              : activePointDetails.delta < 0
                              ? 'text-rose-400 font-semibold'
                              : 'text-slate-400'
                          }
                        >
                          {activePointDetails.deltaFormatted}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* KPI Summary – identical structure for both sources:
              value · change vs previous day · measurement series · last fetch (+ source-specific details) */}
          {(() => {
            const loc = isEn ? 'en-US' : 'de-DE';
            const pct = (v: number, digits = 1) =>
              `${v.toLocaleString(loc, { minimumFractionDigits: digits, maximumFractionDigits: digits })} %`;
            const signed = (v: number) => `${v > 0 ? '+' : ''}${v.toLocaleString(loc)}`;
            const signedPct = (v: number) => `${v > 0 ? '+' : ''}${pct(v, 2)}`;
            const deltaColor = (d: number | null) =>
              d === null ? 'text-slate-400' : d > 0 ? 'text-emerald-800' : d < 0 ? 'text-rose-700' : 'text-slate-950';

            type Tile = { label: string; value: string; sub: string; valueClass?: string; subClass?: string };
            const TileView = ({ t, accent }: { t: Tile; accent: 'fs' | 'dm' }) => (
              <div
                className={`p-3.5 rounded-xl border ${
                  accent === 'dm' ? 'bg-indigo-50/60 border-indigo-200' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block mb-0.5">{t.label}</span>
                <div className={`text-lg font-bold font-mono ${t.valueClass || 'text-slate-950'}`}>{t.value}</div>
                <span className={`text-[10px] font-mono ${t.subClass || 'text-slate-500'}`}>{t.sub}</span>
              </div>
            );

            const coreTiles = (o: {
              valueLabel: string;
              value: number;
              date: string;
              prev: number | null;
              days: number;
              since: string;
              fetchedAt: string | null;
            }): Tile[] => {
              const delta = o.prev !== null ? o.value - o.prev : null;
              return [
                { label: o.valueLabel, value: o.value.toLocaleString(loc), sub: `${isEn ? 'as of' : 'Stand'} ${formatFullDate(o.date, isEn)}` },
                {
                  label: isEn ? 'Change vs previous day' : 'Veränderung zum Vortag',
                  value: delta === null ? '–' : signed(delta),
                  valueClass: deltaColor(delta),
                  sub: delta === null || !o.prev ? (isEn ? 'First observation' : 'Erster Messpunkt') : signedPct((delta / o.prev) * 100),
                },
                {
                  label: isEn ? 'Measurement series' : 'Messreihe',
                  value: `${o.days} ${isEn ? (o.days === 1 ? 'day' : 'days') : o.days === 1 ? 'Tag' : 'Tage'}`,
                  sub: `${isEn ? 'since' : 'seit'} ${formatFullDate(o.since, isEn)}`,
                },
                {
                  label: isEn ? 'Last fetch' : 'Letzter Abruf',
                  value: o.fetchedAt ? formatFetchTimestamp(o.fetchedAt, isEn).split(',')[0] : '–',
                  sub: o.fetchedAt ? (formatFetchTimestamp(o.fetchedAt, isEn).split(',').slice(1).join(',').trim() || '') : '',
                },
              ];
            };

            const fsLast = forSalePoints[forSalePoints.length - 1];
            const fsPrev = forSalePoints.length > 1 ? forSalePoints[forSalePoints.length - 2] : null;
            const fsCore = fsLast
              ? coreTiles({
                  valueLabel: isEn ? 'Active listings' : 'Aktive Listings',
                  value: fsLast.activeListings,
                  date: fsLast.date,
                  prev: fsPrev ? fsPrev.activeListings : null,
                  days: forSalePoints.length,
                  since: forSalePoints[0].date,
                  fetchedAt: forSaleFetchTimestamp,
                })
              : [];
            const fsDetails: Tile[] = latestDetailedForSale
              ? [
                  {
                    label: isEn ? 'RFC 10023 conformant' : 'RFC-10023-konform',
                    value: latestDetailedForSale.conformant.toLocaleString(loc),
                    valueClass: 'text-emerald-800',
                    sub: `${pct((latestDetailedForSale.conformant / latestDetailedForSale.activeListings) * 100)} ${isEn ? 'valid' : 'valide'}${isUsingStatsFallback ? ` · ${formatChartAxisDate(latestDetailedForSale.date, isEn)}` : ''}`,
                  },
                  {
                    label: isEn ? 'DNSSEC signed' : 'Mit DNSSEC',
                    value: latestDetailedForSale.dnssec.toLocaleString(loc),
                    sub: `${pct((latestDetailedForSale.dnssec / latestDetailedForSale.activeListings) * 100)} ${isEn ? 'signed' : 'signiert'}${isUsingStatsFallback ? ` · ${formatChartAxisDate(latestDetailedForSale.date, isEn)}` : ''}`,
                  },
                  {
                    label: isEn ? 'With price' : 'Mit Preisangabe',
                    value: latestDetailedForSale.priced.toLocaleString(loc),
                    sub: `${pct((latestDetailedForSale.priced / latestDetailedForSale.activeListings) * 100)} ${isEn ? 'with fixed price' : 'mit Festpreis'}${isUsingStatsFallback ? ` · ${formatChartAxisDate(latestDetailedForSale.date, isEn)}` : ''}`,
                  },
                  {
                    label: isEn ? 'Scan scope' : 'Scan-Umfang',
                    value: fsInventoryLabel(isEn),
                    sub: `${pct(fsLatestSweepPct)} ${
                      fsLast.sweepComplete ? (isEn ? 'complete' : 'vollständig') : (isEn ? 'partial sweep' : 'Teil-Scan')
                    } · ${
                      fsBaselineComplete
                        ? (isEn ? 'baseline audit complete' : 'Baseline-Audit abgeschlossen')
                        : (isEn ? 'baseline audit pending' : 'Baseline-Audit offen')
                    }`,
                  },
                ]
              : [];

            const dmLast = dmFullPoints[dmFullPoints.length - 1];
            const dmPrev = dmFullPoints.length > 1 ? dmFullPoints[dmFullPoints.length - 2] : null;
            const dmCore = dmLast
              ? coreTiles({
                  valueLabel: isEn ? 'Detected domains' : 'Erkannte Domains',
                  value: dmLast.value,
                  date: dmLast.date,
                  prev: dmPrev ? dmPrev.value : null,
                  days: dmFullPoints.length,
                  since: DM_FULL_DATASET_START,
                  fetchedAt: latestDmFetchTimestamp,
                })
              : [];

            const Header = ({ accent, name, desc }: { accent: 'fs' | 'dm'; name: string; desc: string }) => (
              <div
                className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono font-bold uppercase tracking-wider ${
                  accent === 'dm' ? 'text-indigo-900' : 'text-emerald-900'
                }`}
              >
                <span
                  className={`w-2.5 h-2.5 shrink-0 border-2 bg-white ${
                    accent === 'dm' ? 'border-indigo-600' : 'rounded-full border-emerald-700'
                  }`}
                  aria-hidden="true"
                ></span>
                <span className="whitespace-nowrap">{name}</span>
                <span className="font-normal normal-case tracking-normal text-slate-500">· {desc}</span>
              </div>
            );

            return (
              <div className="space-y-2">
                <Header
                  accent="fs"
                  name="ForSaleDNS"
                  desc={
                    isEn
                      ? `active listings within ${fsInventoryLabel(true)}-domain inventory`
                      : `aktive Listings im Inventar von ${fsInventoryLabel(false)} Domains`
                  }
                />
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {[...fsCore, ...fsDetails].map((t) => (
                    <TileView key={`fs-${t.label}`} t={t} accent="fs" />
                  ))}
                </div>
                {dmCore.length > 0 && (
                  <>
                    <div className="pt-3">
                      <Header
                        accent="dm"
                        name="Domains Monitor"
                        desc={isEn ? 'all domains with a _for-sale record (full dataset)' : 'alle Domains mit _for-sale Record (Gesamtdatensatz)'}
                      />
                    </div>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      {dmCore.map((t) => (
                        <TileView key={`dm-${t.label}`} t={t} accent="dm" />
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          })()}

          {/* Historical Transparency & Baseline Explanation (Requirements 4, 11, 12) */}
          <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950 leading-relaxed font-sans space-y-2">
            <div className="flex items-center gap-1.5 font-bold font-mono text-amber-900 uppercase tracking-wider">
              <Info className="w-4 h-4 text-amber-700 shrink-0" />
              <span>{isEn ? 'Methodological Note: ForSaleDNS Sweep Completeness & Baseline' : 'Methodischer Hinweis: ForSaleDNS Scan-Vollständigkeit & Baseline'}</span>
            </div>
            <p>
              {isEn
                ? [
                    fsPartialPoints.length > 0
                      ? `The first ${fsPartialPoints.length === 1 ? 'measurement day' : `${fsPartialPoints.length} measurement days`} (${fsPartialPoints
                          .map((p) => formatFullDate(p.date, true))
                          .join(' & ')}) were preliminary partial sweeps with ${fsPartialPoints
                          .map((p) => ((p.inventoryCompleted / p.inventoryTotal) * 100).toFixed(1) + '%')
                          .join(' and ')} inventory coverage (dashed).`
                      : '',
                    fsFirstCompleteDate
                      ? `Since ${formatFullDate(fsFirstCompleteDate, true)}, daily sweep completeness (sweepComplete) has ${
                          fsAllCompleteSinceFirst ? 'remained continuously at 100.0%' : 'not always been 100%'
                        } (latest: ${latestForSale?.inventoryCompleted.toLocaleString('en-US')} of ${fsInventoryTotal.toLocaleString('en-US')} domains).`
                      : '',
                    `The multi-month baseline audit cycle (baselineComplete) is ${
                      fsBaselineComplete ? 'complete according to the API (true)' : 'documented as in progress (false)'
                    }.`,
                    `The calculated change (${forSaleGrowth ? (forSaleGrowth.diff > 0 ? '+' : '') + forSaleGrowth.pct + '%' : '–'}) refers strictly to the observed ForSaleDNS dataset across complete sweeps and does not represent global adoption growth.`,
                  ]
                    .filter(Boolean)
                    .join(' ')
                : [
                    fsPartialPoints.length > 0
                      ? `Die ersten ${fsPartialPoints.length} Messtage (${fsPartialPoints
                          .map((p) => formatFullDate(p.date, false))
                          .join(' & ')}) waren vorläufige Teil-Scans mit ${fsPartialPoints
                          .map((p) => ((p.inventoryCompleted / p.inventoryTotal) * 100).toFixed(1).replace('.', ',') + ' %')
                          .join(' bzw. ')} Inventarabdeckung (gestrichelt dargestellt).`
                      : '',
                    fsFirstCompleteDate
                      ? `Seit dem ${formatFullDate(fsFirstCompleteDate, false)} beträgt die tägliche Scan-Vollständigkeit (sweepComplete) ${
                          fsAllCompleteSinceFirst ? 'durchgehend 100,0 %' : 'nicht durchgehend 100 %'
                        } (zuletzt ${latestForSale?.inventoryCompleted.toLocaleString('de-DE')} von ${fsInventoryTotal.toLocaleString('de-DE')} Domains).`
                      : '',
                    `Der multi-monatliche Baseline-Audit-Zyklus (baselineComplete) ist laut API ${
                      fsBaselineComplete ? 'abgeschlossen (true)' : 'noch in Bearbeitung (false)'
                    }.`,
                    `Die berechnete Veränderung (${forSaleGrowth ? (forSaleGrowth.diff > 0 ? '+' : '') + forSaleGrowth.pct.replace('.', ',') + ' %' : '–'}) bezieht sich streng auf den beobachteten ForSaleDNS-Datenbestand bei vollständigen Scans und stellt kein globales Adoptionswachstum dar.`,
                  ]
                    .filter(Boolean)
                    .join(' ')}
            </p>
            <div className="pt-2 border-t border-amber-200/70 flex flex-wrap items-center gap-2 text-[11px] font-mono text-amber-900">
              <span className="font-semibold">
                {isEn ? 'Technical API Endpoint:' : 'Technischer API-Endpoint:'}
              </span>
              <code className="px-1.5 py-0.5 rounded bg-amber-100/90 border border-amber-300 text-amber-950 font-bold">
                GET /api/v1/adoption-history
              </code>
              <span className="text-amber-800">
                ({isEn ? 'Documented at' : 'Dokumentiert unter'}{' '}
                <a
                  href="https://forsaledns.net/developers"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:text-amber-950 font-semibold"
                >
                  forsaledns.net/developers
                </a>
                )
              </span>
            </div>
            <p className="text-[11px] text-amber-900/90 pt-1 leading-normal">
              {isEn
                ? 'The data snapshot refers to the latest measurement published by the source. The last successful fetch indicates when rfc10023.de last retrieved the source successfully.'
                : 'Der Datenstand bezeichnet den jüngsten von der Quelle veröffentlichten Messpunkt. Der letzte erfolgreiche Abruf zeigt, wann rfc10023.de die Quelle zuletzt erfolgreich geprüft hat.'}
            </p>
          </div>

          {/* Source Citation for ForSaleDNS */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-500 font-mono gap-3">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700">
                {isEn ? 'Source: ' : 'Quelle: '}
              </span>
              <a
                href="https://forsaledns.net/developers"
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-700 hover:text-emerald-800 hover:underline flex items-center gap-1 font-semibold"
                title={isEn ? 'Open ForSaleDNS source and methodology' : 'ForSaleDNS-Quelle und Methodik öffnen'}
                aria-label={isEn ? 'Open ForSaleDNS source and methodology' : 'ForSaleDNS-Quelle und Methodik öffnen'}
              >
                <span>{isEn ? 'ForSaleDNS · historical adoption data' : 'ForSaleDNS · historische Adoptionsdaten'}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="flex flex-col sm:items-end text-slate-600 gap-0.5">
              <span className="font-semibold text-slate-800">
                {isEn
                  ? `Data snapshot: ${formatFullDate(forSaleSnapshotDate, true)}`
                  : `Datenstand: ${formatFullDate(forSaleSnapshotDate, false)}`}
              </span>
              <span className="text-[11px] text-slate-500 font-mono">
                {isEn
                  ? `Last successful fetch: ${formatFetchTimestamp(forSaleFetchTimestamp, true)}`
                  : `Letzter erfolgreicher Abruf: ${formatFetchTimestamp(forSaleFetchTimestamp, false)}`}
              </span>
            </div>
          </div>
        </div>

        {/* METHODOLOGY NOTICE DIRECTLY BENEATH THE CHART (Requirement 9) */}
        <div className="p-5 rounded-2xl bg-slate-100/90 border border-slate-200 text-xs text-slate-700 leading-relaxed font-sans space-y-2">
          <p className="font-bold text-slate-900 text-sm">
            {isEn
              ? 'The series shown originate from different independent scan and discovery systems. Values from different providers are not directly comparable due to differing data sources and scanning methodologies.'
              : 'Die dargestellten Reihen stammen aus unterschiedlichen unabhängigen Scan- und Discovery-Systemen. Werte verschiedener Anbieter sind aufgrund unterschiedlicher Datenquellen und Scanmethoden nicht unmittelbar miteinander vergleichbar.'}
          </p>
          <p className="text-slate-600">
            {isEn
              ? `Historical ForSaleDNS values are retrieved directly from the documented Adoption History API. Our own Domains Monitor measurements on rfc10023.de are continuously recorded since ${formatLongDate(dmStartDate, true)}.`
              : `Historische ForSaleDNS-Werte werden direkt aus der dokumentierten Adoption-History-API übernommen. Eigene Domains-Monitor-Messungen von rfc10023.de werden seit dem ${formatFullDate(dmStartDate, false)} fortlaufend gespeichert.`}
          </p>
        </div>

        {/* DATA SERIES 2: Domains Monitor Baseline (Requirements 2, 8, 10, 13) */}
        <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold uppercase tracking-wider bg-slate-100 text-slate-900 border border-slate-300">
                  {isEn ? 'Domains Monitor – Detected Domains' : 'Domains Monitor – Erkannte Domains'}
                </span>
                <span className="text-xs font-mono text-slate-500">
                  {isEn ? `Own measurement series started ${formatFullDate(dmStartDate, true)}` : `Eigene Messreihe ab ${formatFullDate(dmStartDate, false)}`}
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-950">
                {isEn ? 'Longitudinal Zone Scan Recording' : 'Telemetrische Erfassung aus Zonen-Scans'}
              </h3>
            </div>
            <div className="text-left sm:text-right font-mono text-xs text-slate-500">
              <span className="font-bold text-slate-900 text-sm">
                {latestDmCount.toLocaleString(isEn ? 'en-US' : 'de-DE')}
              </span>
              <span className="block text-[11px] text-slate-400">
                {historyPoints.length > 1
                  ? (isEn ? `Latest snapshot (${formatFullDate(latestDmDate, true)})` : `Aktueller Stand (${formatFullDate(latestDmDate, false)})`)
                  : (isEn ? `Baseline snapshot (${formatFullDate(dmStartDate, true)})` : `Basiswert (${formatFullDate(dmStartDate, false)})`)}
              </span>
            </div>
          </div>

          {dmFullPoints.length >= 3 ? (
            <div className="w-full overflow-x-auto">
              <div className="min-w-[500px]">
                <svg viewBox={`0 0 ${dmSvgWidth} ${dmSvgHeight}`} className="w-full h-32 overflow-visible">
                  {dmScale.gridLines.map((val) => {
                    const gy = calculateSvgY(val, dmScale, dmSvgHeight, dmPaddingY);
                    return (
                      <g key={`dm-grid-${val}`}>
                        <line
                          x1={dmPaddingX}
                          y1={gy}
                          x2={dmSvgWidth - dmPaddingX}
                          y2={gy}
                          stroke="#e2e8f0"
                          strokeDasharray="3 3"
                        />
                        <text
                          x={dmPaddingX - 8}
                          y={gy + 3}
                          textAnchor="end"
                          className="text-[9px] font-mono fill-slate-500"
                        >
                          {formatYAxisCompact(val, isEn)}
                        </text>
                      </g>
                    );
                  })}
                  <line
                    x1={dmPaddingX}
                    y1={dmSvgHeight - dmPaddingY}
                    x2={dmSvgWidth - dmPaddingX}
                    y2={dmSvgHeight - dmPaddingY}
                    stroke="#cbd5e1"
                  />
                  <polyline
                    fill="none"
                    stroke="#4f46e5"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={dmPointsString}
                  />
                  {dmFullPoints.map((pt, idx) => {
                    const x = dmPaddingX + (idx / (dmFullPoints.length - 1)) * (dmSvgWidth - dmPaddingX * 2);
                    const y = calculateSvgY(pt.value, dmScale, dmSvgHeight, dmPaddingY);
                    const isFirst = idx === 0;
                    const isLast = idx === dmFullPoints.length - 1;
                    const showTick = dmStandaloneTicks.has(idx);
                    return (
                      <g key={pt.date} className="group">
                        <circle
                          cx={x}
                          cy={y}
                          r={isFirst || isLast ? 4 : 2}
                          className="fill-white stroke-indigo-600 stroke-2 transition-all"
                        />
                        {(isFirst || isLast) && (
                          <text
                            x={x}
                            y={y - 9}
                            textAnchor="middle"
                            className="text-[9px] font-mono font-bold fill-indigo-900"
                          >
                            {formatYAxisCompact(pt.value, isEn)}
                          </text>
                        )}
                        {showTick && (
                          <text
                            x={x}
                            y={dmSvgHeight - dmPaddingY + 14}
                            textAnchor="middle"
                            className="text-[9px] font-mono fill-slate-500"
                          >
                            {formatChartAxisDate(pt.date, isEn)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed font-sans space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-slate-900 font-mono text-xs uppercase tracking-wider">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>{isEn ? 'Methodological Integrity Note' : 'Hinweis zur methodischen Integrität'}</span>
                </div>
                <p>
                  {isEn
                    ? `The historical time series is recorded continuously and strictly on a daily schedule starting on the launch date (${formatLongDate(dmStartDate, true)}). To maintain academic credibility and prevent synthetic bias, we intentionally do not publish retroactively interpolated or estimated figures.`
                    : `Die historische Zeitreihe wird ab dem Launch-Datum (${formatFullDate(dmStartDate, false)}) kontinuierlich und täglich per GitHub Action fortgeschrieben. Um maximale wissenschaftliche und redaktionelle Glaubwürdigkeit zu wahren, verzichten wir bewusst auf rückwirkend interpolierte oder geschätzte Pseudomesswerte.`}
                </p>
                <p className="text-[11px] text-slate-500 font-mono">
                  {isEn
                    ? 'A dedicated trend curve for Domains Monitor will dynamically render once multiple verified daily measurement snapshots are captured.'
                    : 'Eine grafische Trendlinie für Domains Monitor wird dynamisch visualisiert, sobald mehrere tagesaktuelle Messpunkte vorliegen.'}
                </p>
              </div>

              {/* Verified baseline table */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono border border-slate-200 rounded-xl overflow-hidden">
                  <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4 text-left">{isEn ? 'Date' : 'Datum'}</th>
                      <th className="py-2.5 px-4 text-left">{isEn ? 'Source' : 'Quelle'}</th>
                      <th className="py-2.5 px-4 text-left">{isEn ? 'Observed Records' : 'Erfasste Records'}</th>
                      <th className="py-2.5 px-4 text-left">{isEn ? 'Collection Mode' : 'Erfassungsmodus'}</th>
                      <th className="py-2.5 px-4 text-left">{isEn ? 'Verification' : 'Verifikation'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {historyPoints.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-4 font-bold text-slate-900">{item.date}</td>
                        <td className="py-2.5 px-4 text-slate-600">{item.source}</td>
                        <td className="py-2.5 px-4 font-bold text-emerald-800">{item.value.toLocaleString(isEn ? 'en-US' : 'de-DE')}</td>
                        <td className="py-2.5 px-4 text-slate-500">
                          {item.date < DM_FULL_DATASET_START
                            ? (isEn ? 'Baseline (earlier research page, different metric)' : 'Basiswert (frühere Research-Seite, andere Metrik)')
                            : (isEn ? 'Full dataset (daily)' : 'Gesamtdatensatz (täglich)')}
                        </td>
                        <td className="py-2.5 px-4 text-emerald-700 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isEn ? 'Verified' : 'Verifiziert'}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Source Citation for Domains Monitor (Requirement 10) */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-500 font-mono gap-3">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700">{isEn ? 'Source: ' : 'Quelle: '}</span>
              <a
                href="https://domains-monitor.com/for-sale-domains/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-700 hover:text-emerald-800 hover:underline flex items-center gap-1 font-semibold"
                title={isEn ? 'Open Domains Monitor dataset' : 'Domains Monitor Datensatz öffnen'}
                aria-label={isEn ? 'Open Domains Monitor dataset' : 'Domains Monitor Datensatz öffnen'}
              >
                <span>domains-monitor.com/for-sale-domains/</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="flex flex-col sm:items-end text-slate-600 gap-0.5">
              <span className="font-semibold text-slate-800">
                {isEn
                  ? `Data snapshot: ${formatFullDate(latestDmDate, true)}`
                  : `Datenstand: ${formatFullDate(latestDmDate, false)}`}
              </span>
              {latestDmFetchTimestamp && (
                <span className="text-[11px] text-slate-500 font-mono">
                  {isEn
                    ? `Last successful fetch: ${formatFetchTimestamp(latestDmFetchTimestamp, true)}`
                    : `Letzter erfolgreicher Abruf: ${formatFetchTimestamp(latestDmFetchTimestamp, false)}`}
                </span>
              )}
              {latestDmFetchTimestamp && ((Date.now() - new Date(latestDmDate).getTime()) / 86400000 > 2 || (new Date(latestDmFetchTimestamp.slice(0, 10)).getTime() - new Date(latestDmDate).getTime()) / 86400000 > 2) && (
                <span className="text-[11px] font-mono font-bold text-amber-900 bg-amber-100 border border-amber-300 rounded px-1.5 py-0.5" data-stale-warning="true">
                  {isEn ? 'Source data older than 2 days – value not current' : 'Quelldaten älter als 2 Tage – Wert nicht aktuell'}
                </span>
              )}
            </div>
          </div>
        </div>

      </section>

      {/* Research snapshot: ForSaleDNS "State of For-Sale DNS 2026" (static, dated) */}
      {FORSALEDNS_STATE_2026 && (() => {
        const st = FORSALEDNS_STATE_2026;
        const loc = isEn ? 'en-US' : 'de-DE';
        const pctOf = (n: number) => (n / st.totalDomains) * 100;
        const fmtPct = (v: number) =>
          `${v.toLocaleString(loc, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
        const fmtPct2 = (v: number) =>
          `${v.toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`;
        const dach = ['de', 'at', 'ch'];
        const dachTotal = st.tldDistribution.filter((t) => dach.includes(t.tld)).reduce((a, t) => a + t.domains, 0);
        const maxTld = Math.max(...st.tldDistribution.map((t) => t.domains));
        const tagOrder = ['fcod', 'furi', 'fval', 'ftxt'];
        const tagLabel: Record<string, string> = isEn
          ? { fcod: 'fcod · registry code', furi: 'furi · contact / listing URI', fval: 'fval · price', ftxt: 'ftxt · free text' }
          : { fcod: 'fcod · Registry-Code', furi: 'furi · Kontakt-/Listing-URI', fval: 'fval · Preis', ftxt: 'ftxt · Freitext' };
        return (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <span className="inline-block px-2 py-0.5 rounded text-[11px] font-mono font-bold uppercase tracking-wider bg-amber-50 text-amber-900 border border-amber-300 mb-2">
                    {isEn ? 'Snapshot · not updated daily' : 'Momentaufnahme · keine Tageswerte'}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-950">
                    {isEn ? 'Where _for-sale records are published' : 'Wo _for-sale Records veröffentlicht werden'}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 max-w-3xl">
                    {isEn
                      ? `Baseline study "${st.title}" by ${st.publisher}: ${st.totalDomains.toLocaleString(loc)} domains with a valid RFC 10023 signal, analysed by TLD and tag usage.`
                      : `Basisstudie „${st.title}“ von ${st.publisher}: ${st.totalDomains.toLocaleString(loc)} Domains mit gültigem RFC-10023-Signal, ausgewertet nach TLD und Tag-Nutzung.`}
                  </p>
                </div>
                <div className="text-left sm:text-right font-mono text-xs text-slate-500 shrink-0">
                  <span className="block font-bold text-slate-900">{isEn ? 'Published' : 'Veröffentlicht'}: {formatFullDate(st.publishedAt, isEn)}</span>
                  <a href={st.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-semibold mt-1">
                    <span>{isEn ? 'Source: ForSaleDNS study' : 'Quelle: ForSaleDNS-Studie'}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* TLD distribution */}
                <div>
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 mb-3">
                    {isEn ? 'Top 10 TLDs' : 'Top-10-Endungen'}
                  </h3>
                  <ul className="space-y-1.5">
                    {st.tldDistribution.map((t) => {
                      const isDach = dach.includes(t.tld);
                      return (
                        <li key={t.tld} className="grid grid-cols-[3rem_1fr_9.5rem] items-center gap-3 text-xs font-mono">
                          <span className={`font-bold ${isDach ? 'text-emerald-800' : 'text-slate-700'}`}>.{t.tld}</span>
                          <span className="h-2.5 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
                            <span
                              className={`block h-full rounded-full ${isDach ? 'bg-emerald-600' : 'bg-slate-400'}`}
                              style={{ width: `${(t.domains / maxTld) * 100}%` }}
                            />
                          </span>
                          <span className="text-slate-600 whitespace-nowrap text-right">
                            {t.domains.toLocaleString(loc)} <span className="text-slate-400">({fmtPct(pctOf(t.domains))})</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-3 text-xs text-slate-600">
                    <span className="inline-block w-2 h-2 rounded-full bg-emerald-600 mr-1.5 align-middle" aria-hidden="true"></span>
                    {isEn
                      ? `DACH (.de, .at, .ch): ${dachTotal.toLocaleString(loc)} domains = ${fmtPct(pctOf(dachTotal))}. .de ranks second behind the pilot TLD .nl.`
                      : `DACH (.de, .at, .ch): ${dachTotal.toLocaleString(loc)} Domains = ${fmtPct(pctOf(dachTotal))}. .de liegt auf Platz 2 hinter der Pilot-Endung .nl.`}
                  </p>
                </div>

                {/* Tag usage & operational facts */}
                <div>
                  <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 mb-3">
                    {isEn ? 'Tag usage' : 'Nutzung der Tags'}
                  </h3>
                  <ul className="space-y-1.5">
                    {tagOrder.filter((k) => k in st.tagUsagePct).map((k) => (
                      <li key={k} className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 items-center text-xs font-mono">
                        <span className="text-slate-700">{tagLabel[k]}</span>
                        <span className="font-bold text-slate-900">{fmtPct2(st.tagUsagePct[k])}</span>
                        <span className="col-span-2 h-2 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
                          <span className="block h-full rounded-full bg-sky-600" style={{ width: `${st.tagUsagePct[k]}%` }} />
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">{isEn ? 'DNSSEC signed' : 'Mit DNSSEC'}</span>
                      <span className="text-lg font-bold font-mono text-slate-950">{fmtPct(st.dnssecPct)}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 block">{isEn ? 'TTL above 3600 s' : 'TTL über 3600 s'}</span>
                      <span className="text-lg font-bold font-mono text-amber-900">{fmtPct(st.ttlAbove3600Pct)}</span>
                      <span className="block text-[10px] font-mono text-slate-500">{isEn ? 'RFC 10023 § 3.4 recommends ≤ 3600 s' : 'RFC 10023 § 3.4 empfiehlt ≤ 3600 s'}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        );
      })()}

      {/* 3 Adoption Tiers Explanation (Requirement 6) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <span className="text-[11px] font-mono uppercase font-bold tracking-wider text-slate-500">
            {isEn ? 'Classification Criteria' : 'Klassifizierungs-Kriterien'}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight mt-1">
            {isEn ? 'Three Levels of RFC 10023 Adoption' : 'Drei Arten der RFC-10023-Adoption'}
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            {isEn
              ? 'To prevent marketing exaggeration, we strictly distinguish between real technical execution and mere informational articles.'
              : 'Zur Vermeidung von Marketing-Übertreibungen trennen wir strikt zwischen tatsächlicher technischer Verarbeitung und reiner Berichterstattung.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Tier 1: Native Integration */}
          <div className="p-6 rounded-2xl bg-white border border-emerald-200 shadow-2xs space-y-3">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-emerald-100 text-emerald-900 border border-emerald-300">
                {isEn ? 'Native Integration' : 'Native Integration'}
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-950">
              {isEn ? 'Automated Ingestion & Processing' : 'Automatisierte Verarbeitung'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isEn
                ? 'A service or marketplace actively and automatically queries the _for-sale TXT record, extracts tags (fval, furi), and surfaces the sale intent directly in search results or checkout flows.'
                : 'Ein Dienst oder Marktplatz liest oder verarbeitet den _for-sale TXT-Record tatsächlich automatisiert im Regelbetrieb, wertet Tags wie fval und furi aus und zeigt die Verkaufsbereitschaft an.'}
            </p>
            <div className="pt-2 text-[11px] font-mono text-emerald-700 font-semibold">
              {isEn ? 'Example: ForSaleDNS' : 'Beispiel: ForSaleDNS'}
            </div>
          </div>

          {/* Tier 2: Tool Support */}
          <div className="p-6 rounded-2xl bg-white border border-blue-200 shadow-2xs space-y-3">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-blue-100 text-blue-900 border border-blue-300">
                {isEn ? 'Tool Support' : 'Tool Support'}
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-950">
              {isEn ? 'Scanners, APIs, MCP & Parsers' : 'Scanner, APIs, MCP & Parser'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isEn
                ? 'Software, libraries, or developer tools providing scanners, syntax parsers, DoH validators, Model Context Protocol (MCP) servers, or browser extensions for RFC 10023 inspection.'
                : 'Ein Tool bietet eigenständige Scanner, Parser, Syntax-Validatoren, REST-APIs, MCP-Server für KI-Agenten, Browser-Erweiterungen oder telemetrische Datensätze.'}
            </p>
            <div className="pt-2 text-[11px] font-mono text-blue-700 font-semibold">
              {isEn ? 'Examples: SIDN Labs, IPWhois, MCP' : 'Beispiele: SIDN Labs, IPWhois, MCP'}
            </div>
          </div>

          {/* Tier 3: Awareness / Documentation */}
          <div className="p-6 rounded-2xl bg-white border border-amber-200 shadow-2xs space-y-3">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase bg-amber-100 text-amber-950 border border-amber-300">
                {isEn ? 'Documentation' : 'Dokumentation'}
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-950">
              {isEn ? 'Awareness & Setup Guides' : 'Anleitungen & Wissensdatenbank'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isEn
                ? 'A registrar or DNS provider explains the standard in knowledge bases or tutorial articles and documents how customers can configure the _for-sale record without actively evaluating signals itself.'
                : 'Ein Anbieter informiert über RFC 10023, erklärt die ABNF-Syntax oder dokumentiert im Hilfebereich, wie der Record im Nameserver-Panel angelegt wird, ohne dass eine native Auswertung erfolgt.'}
            </p>
            <div className="pt-2 text-[11px] font-mono text-amber-800 font-semibold">
              {isEn ? 'Example: INWX Knowledge Base' : 'Beispiel: INWX Wissensdatenbank'}
            </div>
          </div>

        </div>
      </section>

      {/* How Adoption Works Flowchart (Requirement 14) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-6">
          <div className="max-w-3xl">
            <span className="text-[11px] font-mono uppercase font-bold tracking-wider text-emerald-800 block mb-1">
              {isEn ? 'DNS Architecture' : 'DNS-Architektur'}
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-950 tracking-tight">
              {isEn ? 'From DNS Signal to Domain Discovery' : 'Vom DNS-Signal zur Domain-Suche'}
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {isEn
                ? 'RFC 10023 separates the sale signal from proprietary landing pages and closed broker marketplaces. Domain owners publish availability directly in the global DNS hierarchy. Third-party tools and registrars evaluate this signal automatically.'
                : 'RFC 10023 trennt das Verkaufssignal von Landingpages und einzelnen Marktplätzen. Domaininhaber veröffentlichen die Information direkt im DNS. Drittanbieter können dieses Signal anschließend automatisiert auswerten.'}
            </p>
          </div>

          {/* Pure HTML/CSS Flowchart (No heavy diagram libraries) */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3 pt-2 font-mono text-xs">
            
            {/* Step 1 */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase">{isEn ? 'Step 1' : 'Schritt 1'}</span>
              <div className="font-bold text-slate-900">
                {isEn ? 'Domain Owner' : 'Domaininhaber'}
              </div>
              <p className="text-[11px] text-slate-500 font-sans leading-normal">
                {isEn ? 'Decides to offer domain for sale' : 'Entscheidet über Verkaufsbereitschaft'}
              </p>
            </div>

            {/* Step 2 */}
            <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 flex flex-col justify-between space-y-2">
              <span className="text-[10px] font-bold text-emerald-700 uppercase">{isEn ? 'Step 2' : 'Schritt 2'}</span>
              <div className="font-bold text-emerald-950 break-all">
                _for-sale TXT
              </div>
              <p className="text-[11px] text-slate-600 font-sans leading-normal">
                v=FORSALE1;fval=EUR...
              </p>
            </div>

            {/* Step 3 */}
            <div className="p-4 rounded-xl bg-slate-900 text-white border border-slate-800 flex flex-col justify-between space-y-2">
              <span className="text-[10px] font-bold text-emerald-400 uppercase">{isEn ? 'Step 3' : 'Schritt 3'}</span>
              <div className="font-bold text-white">
                Global DNS
              </div>
              <p className="text-[11px] text-slate-300 font-sans leading-normal">
                Port 53 / DoH / DNSSEC
              </p>
            </div>

            {/* Step 4 */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-2">
              <span className="text-[10px] font-bold text-slate-400 uppercase">{isEn ? 'Step 4' : 'Schritt 4'}</span>
              <div className="font-bold text-slate-900">
                {isEn ? 'Scanner / AI / Broker' : 'Scanner / KI / Broker'}
              </div>
              <p className="text-[11px] text-slate-500 font-sans leading-normal">
                {isEn ? 'Automated resolution & parsing' : 'Automatische Abfrage & Tag-Parsing'}
              </p>
            </div>

            {/* Step 5 */}
            <div className="p-4 rounded-xl bg-emerald-100/70 border border-emerald-300 flex flex-col justify-between space-y-2">
              <span className="text-[10px] font-bold text-emerald-800 uppercase">{isEn ? 'Step 5' : 'Schritt 5'}</span>
              <div className="font-bold text-emerald-950">
                {isEn ? 'Offer Visible' : 'Verkauf sichtbar'}
              </div>
              <p className="text-[11px] text-emerald-900 font-sans leading-normal">
                {isEn ? 'Buyer discovers domain in search' : 'Käufer findet Domain in Whois/Suche'}
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* Main Ecosystem Matrix & Filter (Requirements 11 & 12) */}
      <section id="matrix" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-20">
        <div className="space-y-6">
          
          <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <span className="text-[11px] font-mono uppercase font-bold tracking-wider text-slate-500">
                  {isEn ? 'Directory' : 'Verzeichnis'}
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-950 tracking-tight mt-1">
                  {isEn ? 'Who Already Supports RFC 10023?' : 'Wer unterstützt RFC 10023 bereits?'}
                </h2>
              </div>
              <div className="text-xs font-mono text-slate-500">
                {isEn
                  ? `Showing ${filteredIntegrations.length} of ${ECOSYSTEM_DATA.integrations.length} entries`
                  : `Zeige ${filteredIntegrations.length} von ${ECOSYSTEM_DATA.integrations.length} Integrationen`}
              </div>
            </div>
          </div>

          {/* Filter Bar & Search */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-4">
            
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isEn ? 'Search integration, service, or feature...' : 'Integration, Dienst oder Begriff suchen …'}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent font-sans"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Category Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-xs font-mono text-slate-400 mr-2 flex items-center gap-1">
                <Filter className="w-3 h-3" />
                {isEn ? 'Category:' : 'Kategorie:'}
              </span>
              {categories.map((cat) => {
                const isActive = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-colors ${
                      isActive
                        ? 'bg-slate-900 text-white font-bold'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {isEn ? cat.labelEn : cat.labelDe}
                  </button>
                );
              })}
            </div>

            {/* Tier Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-100">
              <span className="text-xs font-mono text-slate-400 mr-2 flex items-center gap-1">
                <Layers className="w-3 h-3" />
                {isEn ? 'Support Tier:' : 'Unterstützung:'}
              </span>
              {[
                { id: 'all', labelDe: 'Alle Stufen', labelEn: 'All Tiers' },
                { id: 'native', labelDe: 'Native Integration', labelEn: 'Native Integration' },
                { id: 'tool', labelDe: 'Tool Support', labelEn: 'Tool Support' },
                { id: 'documentation', labelDe: 'Dokumentation', labelEn: 'Documentation' },
              ].map((tier) => {
                const isActive = selectedTier === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setSelectedTier(tier.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-medium transition-colors ${
                      isActive
                        ? 'bg-emerald-700 text-white font-bold'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {isEn ? tier.labelEn : tier.labelDe}
                  </button>
                );
              })}
            </div>

          </div>

          {/* Results List / Grid */}
          {filteredIntegrations.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-white border border-slate-200">
              <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-800">
                {isEn ? 'No integrations match your filters' : 'Keine passenden Integrationen gefunden'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('all');
                  setSelectedTier('all');
                  setSearchQuery('');
                }}
                className="mt-3 text-xs font-mono text-emerald-700 underline font-semibold"
              >
                {isEn ? 'Reset all filters' : 'Filter zurücksetzen'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredIntegrations.map((item) => {
                const tier = getMetaAdoptionTier(item.supportType);
                const tierBadge = getTierBadgeInfo(tier, isEn);
                const statusBadge = getStatusBadgeInfo(item.status, isEn);
                const categoryLabel = getCategoryLabel(item.category, isEn);
                const desc = isEn && item.descriptionEn ? item.descriptionEn : item.description;

                return (
                  <div
                    key={item.id}
                    className="p-6 rounded-2xl bg-white border border-slate-200 hover:border-slate-300 shadow-2xs hover:shadow-sm transition-all duration-200 flex flex-col justify-between space-y-4"
                  >
                    <div>
                      {/* Badges strip */}
                      <div className="flex flex-wrap items-center gap-2 mb-3">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                          {categoryLabel}
                        </span>
                        <span
                          className={`text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${tierBadge.classes}`}
                        >
                          {tierBadge.label}
                        </span>
                        <span
                          className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded border ${statusBadge.classes}`}
                        >
                          {statusBadge.label}
                        </span>
                      </div>

                      {/* Title */}
                      <h3 className="text-lg font-bold text-slate-950 mb-2">{item.name}</h3>

                      {/* Description */}
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{desc}</p>
                    </div>

                    <div className="pt-4 border-t border-slate-100 space-y-3">
                      <div className="grid grid-cols-2 gap-2 text-[11px] font-mono text-slate-500">
                        <div>
                          <span className="text-slate-400 block">{isEn ? 'Support Type' : 'Support-Typ'}</span>
                          <span className="text-slate-800 font-semibold">{item.supportType}</span>
                        </div>
                        <div>
                          <span className="text-slate-400 block">{isEn ? 'Last Verified' : 'Zuletzt geprüft'}</span>
                          <span className="text-slate-800 font-semibold">{formatDisplayDate(item.lastVerified, isEn)}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[10px] font-mono text-slate-400">
                          {isEn ? 'Observed since:' : 'Beobachtet seit:'} {formatDisplayDate(item.firstObserved, isEn)}
                        </span>
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 font-mono text-xs font-bold transition-colors flex items-center gap-1.5"
                        >
                          <span>{isEn ? 'Open Source' : 'Quelle öffnen'}</span>
                          <ExternalLink className="w-3 h-3 text-slate-500" />
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        </div>
      </section>

      {/* Adoption Timeline (Requirement 13) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-8">
          <div>
            <span className="text-[11px] font-mono uppercase font-bold tracking-wider text-slate-500">
              {isEn ? 'Chronology' : 'Chronologie'}
            </span>
            <h2 className="text-2xl font-extrabold text-slate-950 tracking-tight mt-1">
              {isEn ? 'RFC 10023 Adoption Timeline' : 'RFC 10023 Adoption Timeline'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {isEn
                ? 'Verified technical milestones since the publication of IETF RFC 10023.'
                : 'Verifizierte technische Meilensteine seit der Veröffentlichung von IETF RFC 10023.'}
            </p>
          </div>

          <div className="relative pl-6 border-l-2 border-slate-200 space-y-8">
            {TIMELINE_DATA.map((event, idx) => (
              <div key={idx} className="relative group">
                {/* Dot */}
                <div className="absolute -left-[31px] top-1 w-3.5 h-3.5 rounded-full bg-white border-2 border-emerald-600 group-hover:scale-125 transition-transform" />

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      {formatDisplayDate(event.date, isEn)}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">
                      {event.category}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-950">
                    {isEn ? event.titleEn : event.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-3xl">
                    {isEn ? event.descriptionEn : event.description}
                  </p>

                  <div className="pt-1">
                    <a
                      href={event.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-mono text-emerald-700 hover:underline inline-flex items-center gap-1 font-semibold"
                    >
                      <span>{isEn ? 'Source link' : 'Quellenlink'}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Own Tools on rfc10023.de (Separated as required by Rule 7 & 15) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-6 sm:p-8 rounded-2xl bg-slate-900 text-white border border-slate-800 shadow-md space-y-6">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-emerald-400 text-xs font-mono font-semibold mb-2">
              <Server className="w-3.5 h-3.5" />
              <span>{isEn ? 'Toolkit & Diagnostics' : 'Toolkit & Diagnostik'}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              {isEn ? 'RFC 10023 Developer & Validator Tools' : 'RFC 10023 Tools auf rfc10023.de'}
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
              {isEn
                ? 'We provide open reference utilities for generating, inspecting, and testing _for-sale records. In accordance with strict neutrality rules, our own tools are categorized separately from third-party ecosystem integrations.'
                : 'Zur Unterstützung des Ökosystems stellen wir freie Referenz-Tools zur Generierung, Validierung und Prüfung bereit. Eigene Werkzeuge werden transparent getrennt von externen Integrationen aufgeführt.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
            
            {/* Tool 1 */}
            <Link
              to={`${langPrefix}/validator`}
              className="p-4 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 hover:border-emerald-500 transition-colors group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 mb-2 text-emerald-400">
                  <ShieldCheck className="w-4 h-4" />
                  <span className="font-bold text-sm text-white">Live DNS Validator</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isEn
                    ? 'Inspect _for-sale TXT records live via DNS-over-HTTPS with DNSSEC validation.'
                    : 'Prüft _for-sale TXT-Records live über DoH mit genauer Fehlerdifferenzierung und DNSSEC.'}
                </p>
              </div>
              <div className="mt-3 text-xs font-mono text-emerald-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                <span>{isEn ? 'Open validator' : 'Validator öffnen'}</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </Link>

            {/* Tool 2 */}
            <Link
              to={`${langPrefix}/generator`}
              className="p-4 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 hover:border-emerald-500 transition-colors group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 mb-2 text-emerald-400">
                  <Cpu className="w-4 h-4" />
                  <span className="font-bold text-sm text-white">Record Generator</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isEn
                    ? 'Generate standard-compliant multi-record RRsets for Cloudflare, Hetzner, INWX, and BIND.'
                    : 'Erzeugt normkonforme Multi-Record RRsets für Hetzner, Cloudflare, INWX, BIND & Terraform.'}
                </p>
              </div>
              <div className="mt-3 text-xs font-mono text-emerald-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                <span>{isEn ? 'Open generator' : 'Generator öffnen'}</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </Link>

            {/* Tool 3 */}
            <Link
              to={`${langPrefix}/bulk-scan`}
              className="p-4 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 hover:border-emerald-500 transition-colors group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 mb-2 text-emerald-400">
                  <Layers className="w-4 h-4" />
                  <span className="font-bold text-sm text-white">Portfolio Bulk Scanner</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isEn
                    ? 'Audit up to 50 domains simultaneously for RFC 10023 signals with rate limiting.'
                    : 'Prüfe ganze Portfolios mit bis zu 50 Domains parallel auf Verkaufssignale und CSV-Export.'}
                </p>
              </div>
              <div className="mt-3 text-xs font-mono text-emerald-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                <span>{isEn ? 'Open bulk scanner' : 'Bulk-Scan öffnen'}</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </Link>

            {/* Tool 4 */}
            <Link
              to={`${langPrefix}/api-docs`}
              className="p-4 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 hover:border-emerald-500 transition-colors group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 mb-2 text-emerald-400">
                  <Code2 className="w-4 h-4" />
                  <span className="font-bold text-sm text-white">REST API v1</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isEn
                    ? 'Free public JSON endpoint for automated validation scripts and developer bots.'
                    : 'Kostenfreie JSON DoH REST-API für Entwickler, Monitoring-Skripte und Bots.'}
                </p>
              </div>
              <div className="mt-3 text-xs font-mono text-emerald-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                <span>{isEn ? 'API documentation' : 'API-Doku ansehen'}</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </Link>

            {/* Tool 5 */}
            <Link
              to={`${langPrefix}/hoster-matrix`}
              className="p-4 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 hover:border-emerald-500 transition-colors group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 mb-2 text-emerald-400">
                  <Server className="w-4 h-4" />
                  <span className="font-bold text-sm text-white">Provider Guides</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isEn
                    ? 'Step-by-step guides for DNS setup across Hetzner, Cloudflare, Netcup, and INWX.'
                    : 'Schritt-für-Schritt-Anleitungen zur Einrichtung bei Hetzner, Cloudflare, Netcup & Co.'}
                </p>
              </div>
              <div className="mt-3 text-xs font-mono text-emerald-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                <span>{isEn ? 'View guides' : 'Anleitungen ansehen'}</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </Link>

            {/* Tool 6 */}
            <Link
              to={`${langPrefix}/badge-generator`}
              className="p-4 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 hover:border-emerald-500 transition-colors group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 mb-2 text-emerald-400">
                  <Sparkles className="w-4 h-4" />
                  <span className="font-bold text-sm text-white">Trust Badge Generator</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {isEn
                    ? '100% privacy-compliant HTML/CSS badges for domain sales landing pages.'
                    : 'Erstelle neutrale, datenschutzkonforme Verifikations-Badges für Landingpages.'}
                </p>
              </div>
              <div className="mt-3 text-xs font-mono text-emerald-400 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                <span>{isEn ? 'Generate badges' : 'Badges erstellen'}</span>
                <ArrowRight className="w-3 h-3" />
              </div>
            </Link>

          </div>
        </div>
      </section>

      {/* Methodology Section (Requirement 27) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-6 sm:p-8 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 text-slate-900">
            <FileText className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-bold">
              {isEn ? 'Methodology & Data Governance' : 'Methodik & Transparenz'}
            </h2>
          </div>
          
          <div className="text-xs sm:text-sm text-slate-700 leading-relaxed space-y-3 font-sans">
            <p>
              {isEn
                ? 'This directory is based exclusively on publicly verifiable information. An entry does not automatically imply a full native RFC 10023 integration; we rigorously distinguish between native automated processing, developer tools/scanners, and pure documentation.'
                : 'Diese Übersicht basiert ausschließlich auf öffentlich nachprüfbaren Informationen. Ein Eintrag bedeutet nicht automatisch eine vollständige native RFC-10023-Integration; wir unterscheiden strikt zwischen nativer automatisierter Verarbeitung, Entwickler-Tools/Scannern und reiner Dokumentation.'}
            </p>
            <p>
              {isEn
                ? 'Published telemetry figures originate from independent third-party monitoring projects. Different scanners apply distinct data sources, discovery zones, and measurement methodologies, meaning figures cannot be directly cross-compared. Exact calendar dates are only published when backed by definitive source records; otherwise, month-level resolution is applied.'
                : 'Die dargestellten Adoptionszahlen stammen von unabhängigen Monitoring-Projekten. Unterschiedliche Scanner verwenden verschiedene Datengrundlagen, Zonenabfragen und Scanmethoden; Kennzahlen sind daher nicht unmittelbar miteinander vergleichbar. Exakte Tagesdaten werden nur bei eindeutig belegten Quellen ausgewiesen, andernfalls erfolgt die Angabe auf Monatsebene.'}
            </p>
            <p>
              {isEn
                ? 'Historical adoption telemetry is recorded prospectively on a daily schedule without retroactive estimation or synthetic data interpolation.'
                : 'Historische Telemetriedaten werden prospektiv und tagesaktuell fortgeschrieben; auf rückwirkende Schätzungen oder synthetische Interpolationen wird vollständig verzichtet.'}
            </p>
            <p className="text-xs text-slate-500 font-mono">
              {isEn
                ? 'Verification policy: Every integration requires a verifiable public source URL. Entries without documented evidence will not be published.'
                : 'Prüfungsstandard: Jeder Eintrag erfordert eine überprüfbare öffentliche Quellenangabe. Einträge ohne belegte Nachweise werden nicht veröffentlicht.'}
            </p>
          </div>
        </div>
      </section>

      {/* Report / Submit Integration (Requirement 28) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="p-6 sm:p-8 rounded-2xl bg-emerald-50/70 border border-emerald-200 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1 max-w-2xl">
            <h2 className="text-lg font-bold text-emerald-950">
              {isEn ? 'Missing an Implementation or Tool?' : 'Fehlt eine Implementierung oder ein Tool?'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
              {isEn
                ? 'Do you operate a scanner, registrar guide, DNS utility, or AI tool that supports RFC 10023? Submit your integration with a verifiable public URL for editorial review.'
                : 'Betreibst du einen Scanner, Registrar-Leitfaden, DNS-Tool oder ein KI-Werkzeug, das RFC 10023 unterstützt? Reiche deine Integration mit einer verifizierbaren Quellen-URL zur Prüfung ein.'}
            </p>
          </div>

          <a
            href={isEn ? "mailto:info@rfc10023.de?subject=Submit%20RFC%2010023%20Integration" : "mailto:info@rfc10023.de?subject=RFC%2010023%20Integration%20melden"}
            className="shrink-0 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-mono text-xs font-bold transition-colors flex items-center gap-2 shadow-sm"
          >
            <Mail className="w-4 h-4 text-emerald-400" />
            <span>{isEn ? 'Submit Integration' : 'Integration melden'}</span>
          </a>
        </div>
      </section>

      {/* Citation Box */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <CitationBox
          title={isEn ? 'RFC 10023 Ecosystem & Adoption Tracker' : 'RFC 10023 Ökosystem & Adoption Tracker'}
          url={canonicalUrl}
          date={ecosystemLastUpdatedDate}
        />
      </section>
    </div>
  );
}
