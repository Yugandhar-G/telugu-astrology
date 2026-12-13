'use client';

import React, { useId, useMemo, useState } from 'react';
import {
  computeVimshottari,
  findCurrentDasha,
  type DashaPeriodBase,
  type DashaYearLength,
  type VimshottariResult,
} from '@/lib/dasha';
import { TELUGU_LABELS } from '@/lib/constants/telugu-labels';
import {
  DASHA_YEAR_LENGTH_ENGLISH,
  DASHA_YEAR_LENGTH_ORDER,
  balanceYmdEnglish,
  balanceYmdText,
  dashaLordLabel,
  formatDashaDate,
  yearLengthDaysText,
} from '@/lib/dasha-display';

interface DashaTimelineProps {
  dasha: VimshottariResult;
  timezone: string;
  /** Instant used for the "current" highlight. Defaults to the time of mount (tests pass a fixed value). */
  now?: Date;
}

const L = TELUGU_LABELS.dasha;

// Stacked, wrapping rows at 360px; a 4-column grid from `sm:` up.
const ROW_LAYOUT =
  'w-full min-h-[44px] px-2 sm:px-3 py-2 text-left rounded-r ' +
  'flex flex-wrap items-center gap-x-3 gap-y-1 sm:grid sm:grid-cols-[1.25rem_minmax(0,14rem)_minmax(0,1fr)_auto] sm:gap-x-4';
const ROW_BUTTON = `${ROW_LAYOUT} focus:outline-none focus:ring-2 focus:ring-primary-500`;
const ROW_CURRENT = 'bg-primary-50 border-l-4 border-primary-600';
const ROW_IDLE = 'border-l-4 border-transparent hover:bg-gray-50';
// Pre-birth rows: muted but still AA (gray-500 #6b7280 on white is 4.83:1; gray-400 was 2.54:1).
const MUTED = 'text-gray-500';

function CurrentBadge() {
  return (
    // gap-1 spaces the two flex items: under inline-flex a leading space in the
    // text run would collapse (round-2 UI N1).
    <span className="inline-flex items-center gap-1 rounded-full bg-primary-600 text-white text-xs leading-5 font-semibold px-2 py-0.5">
      <span className="font-telugu">{L.current}</span>· Current
    </span>
  );
}

function BeforeBirthNote() {
  return (
    <span className="text-xs">
      <span className="font-telugu">{L.beforeBirth}</span> / before birth
    </span>
  );
}

interface RowContentProps {
  period: DashaPeriodBase;
  timezone: string;
  birthUtc: string;
  isCurrent: boolean;
  /** Only the mahadasha running at birth shows the birth date as its start. */
  startAtBirth: boolean;
  expandable: boolean;
  expanded: boolean;
  extra?: string;
}

function RowContent({ period, timezone, birthUtc, isCurrent, startAtBirth, expandable, expanded, extra }: RowContentProps) {
  const start = formatDashaDate(startAtBirth ? birthUtc : period.start, timezone);
  const end = formatDashaDate(period.end, timezone);
  return (
    <>
      <span aria-hidden="true" className="w-4 text-gray-500">
        {expandable ? (expanded ? '▾' : '▸') : ''}
      </span>
      <span className="font-semibold">
        <span className="font-telugu">{dashaLordLabel(period.lord)}</span>
        {extra && <span className="ml-1 text-xs font-normal text-gray-600">{extra}</span>}
      </span>
      <span className="text-sm tabular-nums">
        {start} – {end}
        {startAtBirth && (
          <span className="ml-1 text-xs">
            (<span className="font-telugu">{L.fromBirth}</span> / from birth)
          </span>
        )}
      </span>
      <span className="flex flex-wrap gap-2">
        {isCurrent && <CurrentBadge />}
        {period.beforeBirth && <BeforeBirthNote />}
      </span>
    </>
  );
}

function LevelHeading({ te, en }: { te: string; en: string }) {
  return (
    <li className="px-2 pt-2 text-xs uppercase tracking-wide text-gray-500" aria-hidden="true">
      <span className="font-telugu">{te}</span> · {en}
    </li>
  );
}

export function DashaTimeline({ dasha, timezone, now: nowProp }: DashaTimelineProps) {
  const idBase = useId();
  const [yearLength, setYearLength] = useState<DashaYearLength>(dasha.input.yearLength);
  const [mountTime] = useState(() => new Date());
  const now = nowProp ?? mountTime;

  // Single render path: always recompute locally at levels 3. Boundaries do not
  // depend on levels, so the MD/AD dates match the server's levels-2 result.
  const result = useMemo(
    () =>
      computeVimshottari(
        { moonLongitude: dasha.input.moonLongitude, birth: new Date(dasha.input.birthUtc) },
        { yearLength, levels: 3 }
      ),
    [dasha.input.moonLongitude, dasha.input.birthUtc, yearLength]
  );
  const current = useMemo(() => findCurrentDasha(result, now), [result, now]);

  // null = default expansion (only the running MD); reset whenever the year length changes.
  const [expandedMd, setExpandedMd] = useState<Set<number> | null>(null);
  const [expandedAd, setExpandedAd] = useState<Set<string>>(() => new Set());
  const openMd = expandedMd ?? new Set(current ? [current.mahadasha.index] : []);

  const toggleMd = (k: number) => {
    const next = new Set(openMd);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    setExpandedMd(next);
  };
  const toggleAd = (key: string) => {
    const next = new Set(expandedAd);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setExpandedAd(next);
  };
  const onYearLength = (value: DashaYearLength) => {
    setYearLength(value);
    setExpandedMd(null);
    setExpandedAd(new Set());
  };

  const birthUtc = result.input.birthUtc;
  const balance = result.balanceAtBirth;
  const selectId = `${idBase}-year-length`;
  const titleId = `${idBase}-title`;

  return (
    <section aria-labelledby={titleId} className="bg-white rounded-lg shadow-md p-3 sm:p-6">
      <h2 id={titleId} className="text-xl sm:text-2xl font-bold mb-3 text-primary-600">
        <span className="font-telugu">{L.title}</span>{' '}
        <span className="text-base font-semibold text-gray-600">(Vimshottari Dasha)</span>
      </h2>

      <p className="mb-1" data-testid="dasha-balance">
        <span className="font-telugu text-gray-700">{L.balanceAtBirth}</span>{' '}
        <span className="text-gray-600">(Balance at birth)</span>:{' '}
        <span className="font-semibold">
          <span className="font-telugu">{dashaLordLabel(balance.lord)}</span>{' '}
          <span className="font-telugu">{balanceYmdText(balance.ymd)}</span>
        </span>{' '}
        <span className="text-sm text-gray-500">({balanceYmdEnglish(balance.ymd)})</span>
      </p>

      <p className="mb-3 text-sm text-gray-700" data-testid="dasha-year-length">
        <span className="font-telugu">{L.yearLength}</span> (Year length):{' '}
        <span className="font-semibold">
          {yearLengthDaysText(result.yearLengthDays)} <span className="font-telugu">{L.days}</span> (days)
        </span>
      </p>

      <div className="mb-4 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3" data-html2canvas-ignore="true">
        <label htmlFor={selectId} className="text-sm text-gray-700">
          <span className="font-telugu">{L.yearLength}</span> / Year length
        </label>
        <select
          id={selectId}
          value={yearLength}
          onChange={(e) => onYearLength(e.target.value as DashaYearLength)}
          className="w-full sm:w-auto min-h-[44px] rounded border border-gray-300 bg-white px-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
        >
          {DASHA_YEAR_LENGTH_ORDER.map((key) => (
            <option key={key} value={key}>
              {L.yearLengths[key]} – {DASHA_YEAR_LENGTH_ENGLISH[key]}
            </option>
          ))}
        </select>
      </div>

      <ul className="space-y-1">
        <LevelHeading te={L.mahadasha} en="Mahadasha" />
        {result.mahadashas.map((md, k) => {
          const mdOpen = openMd.has(k);
          const mdCurrent = current?.mahadasha.index === k;
          const adListId = `${idBase}-md-${k}`;
          return (
            <li key={md.start} className="border-b border-gray-100 last:border-b-0">
              <button
                type="button"
                aria-expanded={mdOpen}
                aria-controls={adListId}
                onClick={() => toggleMd(k)}
                className={`${ROW_BUTTON} ${mdCurrent ? ROW_CURRENT : ROW_IDLE}`}
                data-current={mdCurrent || undefined}
              >
                <RowContent
                  period={md}
                  timezone={timezone}
                  birthUtc={birthUtc}
                  isCurrent={mdCurrent}
                  startAtBirth={md.containsBirth}
                  expandable
                  expanded={mdOpen}
                  extra={`${md.years} y`}
                />
              </button>
              <ul id={adListId} hidden={!mdOpen} className="ml-3 sm:ml-8 border-l border-gray-200 mb-2">
                {mdOpen && <LevelHeading te={L.antardasha} en="Antardasha" />}
                {mdOpen &&
                  md.antardashas?.map((ad, j) => {
                    const adKey = `${k}-${j}`;
                    const adOpen = expandedAd.has(adKey);
                    const adCurrent = mdCurrent && current?.antardasha?.index === j;
                    const pdListId = `${idBase}-ad-${adKey}`;
                    return (
                      <li key={ad.start} className={ad.beforeBirth ? MUTED : ''}>
                        <button
                          type="button"
                          aria-expanded={adOpen}
                          aria-controls={pdListId}
                          onClick={() => toggleAd(adKey)}
                          className={`${ROW_BUTTON} ${adCurrent ? ROW_CURRENT : ROW_IDLE}`}
                          data-current={adCurrent || undefined}
                        >
                          <RowContent
                            period={ad}
                            timezone={timezone}
                            birthUtc={birthUtc}
                            isCurrent={adCurrent}
                            startAtBirth={false}
                            expandable
                            expanded={adOpen}
                          />
                        </button>
                        <ul id={pdListId} hidden={!adOpen} className="ml-3 sm:ml-8 border-l border-gray-200">
                          {adOpen && <LevelHeading te={L.pratyantardasha} en="Pratyantardasha" />}
                          {adOpen &&
                            ad.pratyantardashas?.map((pd, q) => {
                              const pdCurrent = adCurrent && current?.pratyantardasha?.index === q;
                              return (
                                <li
                                  key={pd.start}
                                  className={`${ROW_LAYOUT} ${
                                    pdCurrent ? ROW_CURRENT : 'border-l-4 border-transparent'
                                  } ${pd.beforeBirth ? MUTED : ''}`}
                                  data-current={pdCurrent || undefined}
                                >
                                  <RowContent
                                    period={pd}
                                    timezone={timezone}
                                    birthUtc={birthUtc}
                                    isCurrent={pdCurrent}
                                    startAtBirth={false}
                                    expandable={false}
                                    expanded={false}
                                  />
                                </li>
                              );
                            })}
                        </ul>
                      </li>
                    );
                  })}
              </ul>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
