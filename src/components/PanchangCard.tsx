'use client';

import React from 'react';
import { PanchangData, PanchangSegment } from '@/types/astrology';
import { TELUGU_LABELS, translatePanchangName, type PanchangNameKind } from '@/lib/constants/telugu-labels';
import { TeluguText } from './shared/TeluguText';
import { formatTeluguDate } from '@/lib/utils/formatters';

interface PanchangCardProps {
  data: PanchangData;
}

const L = TELUGU_LABELS.panchang;

/** "శుక్ల పాడ్యమి (Shukla Pratipada)"; just the name when there is no Telugu translation. */
function bilingual(kind: PanchangNameKind, english: string): string {
  const telugu = translatePanchangName(kind, english);
  return telugu === english ? english : `${telugu} (${english})`;
}

interface ElementRowProps {
  label: string;
  kind: PanchangNameKind;
  value: string;
  segments: PanchangSegment[];
}

/**
 * An element valid at sunrise with its end time, then the element(s) that follow before the next
 * sunrise: "<name> <time> వరకు" / "తర్వాత <name> <time> వరకు".
 */
function ElementRow({ label, kind, value, segments }: ElementRowProps) {
  return (
    <div className="flex flex-col gap-1 py-2 border-b sm:flex-row sm:justify-between sm:gap-4">
      <span className="font-medium text-gray-700 shrink-0">
        <TeluguText>{label}</TeluguText>
      </span>
      {segments.length === 0 ? (
        <span className="text-gray-900 font-semibold sm:text-right">
          <TeluguText>{bilingual(kind, value)}</TeluguText>
        </span>
      ) : (
        <ul className="sm:text-right">
          {segments.map((segment, i) => (
            <li
              key={segment.endsAt}
              className={i === 0 ? 'text-gray-900 font-semibold' : 'text-sm text-gray-600'}
            >
              <TeluguText>
                {i > 0 && `${L.next} `}
                {bilingual(kind, segment.name)}{' '}
                <span className="whitespace-nowrap">
                  {segment.endsAtLocal} {L.until}
                </span>
              </TeluguText>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SimpleRow({ label, value, badge }: { label: string; value: string; badge?: string }) {
  return (
    <div className="flex justify-between items-center gap-4 py-2 border-b">
      <span className="font-medium text-gray-700">
        <TeluguText>{label}</TeluguText>
      </span>
      <span className="text-gray-900 font-semibold text-right">
        <TeluguText>{value}</TeluguText>
        {badge && (
          <span className="ml-2 inline-block rounded bg-yellow-100 px-2 py-0.5 text-xs font-medium text-yellow-800">
            <TeluguText>{badge}</TeluguText>
          </span>
        )}
      </span>
    </div>
  );
}

export function PanchangCard({ data }: PanchangCardProps) {
  const masaBadge = data.kshayaMasa ? L.kshayaMasa : data.isAdhika ? L.adhikaMasa : undefined;

  const timings = [
    { label: L.sunrise, value: data.sunrise },
    { label: L.sunset, value: data.sunset },
    { label: L.rahuKalam, value: `${data.rahuKalam.start} - ${data.rahuKalam.end}` },
    { label: L.yamagandam, value: `${data.yamagandam.start} - ${data.yamagandam.end}` },
    { label: L.gulikaKalam, value: `${data.gulikaKalam.start} - ${data.gulikaKalam.end}` },
    { label: L.abhijitMuhurtham, value: `${data.abhijitMuhurtham.start} - ${data.abhijitMuhurtham.end}` },
  ];

  return (
    <div className="bg-white rounded-lg shadow-md p-4 sm:p-6">
      <h2 className="text-2xl font-bold mb-4 text-primary-600">
        <TeluguText>{L.title}</TeluguText>
      </h2>
      <p className="text-gray-600 mb-1">{formatTeluguDate(data.date)}</p>
      <p className="text-sm text-gray-500 mb-6">
        <TeluguText>{L.sunriseNote}</TeluguText> ({L.sunriseNoteEn}
        {data.timezone ? `, ${data.timezone}` : ''})
      </p>

      {data.sunriseFallback && (
        <div role="note" className="mb-4 rounded border border-yellow-200 bg-yellow-50 px-4 py-3 text-yellow-800">
          <TeluguText>{L.noSunrise}</TeluguText> ({L.noSunriseEn})
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <h3 className="text-lg font-semibold mb-3 text-gray-800">
            <TeluguText>{L.details}</TeluguText>
          </h3>
          <div className="space-y-3">
            <SimpleRow label={L.samvatsara} value={data.samvatsara} />
            <SimpleRow label={L.masa} value={data.masa} badge={masaBadge} />
            <SimpleRow label={L.solarMasa} value={data.teluguMasa} />
            {data.vara && <SimpleRow label={L.vara} value={bilingual('vara', data.vara)} />}
            <SimpleRow label={L.paksha} value={bilingual('paksha', data.paksha)} />
            <ElementRow label={L.tithi} kind="tithi" value={data.tithi} segments={data.tithiSegments ?? []} />
            <ElementRow label={L.nakshatra} kind="nakshatra" value={data.nakshatra} segments={data.nakshatraSegments ?? []} />
            <ElementRow label={L.yoga} kind="yoga" value={data.yoga} segments={data.yogaSegments ?? []} />
            <ElementRow label={L.karana} kind="karana" value={data.karana} segments={data.karanaSegments ?? []} />
          </div>
        </div>

        <div>
          <h3 className="text-lg font-semibold mb-3 text-gray-800">
            <TeluguText>{L.timings}</TeluguText>
          </h3>
          <div className="space-y-3">
            {timings.map((timing) => (
              <div key={timing.label} className="flex justify-between items-center gap-4 py-2 border-b">
                <span className="font-medium text-gray-700">
                  <TeluguText>{timing.label}</TeluguText>
                </span>
                <span className="text-gray-900 font-semibold whitespace-nowrap">{timing.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
