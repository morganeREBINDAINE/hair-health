import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Rect, Polyline, Circle, Line, Defs, LinearGradient, Stop, Polygon } from 'react-native-svg';
import { Palette } from '../constants/theme';
import { daysBetween, shiftIso } from '../lib/dates';
import { formatDecimal } from '../lib/numbers';
import { AppText } from './ui';

// Graphiques légers en SVG (react-native-gifted-charts plante sur le web).

export type DayPoint = { date: string; value: number; menstrual?: boolean };

/**
 * Courbe unique reliant les jours notés, abscisse proportionnelle aux dates.
 * Toucher ou glisser horizontalement sélectionne le jour noté le plus proche.
 */
export function TouchLineChart({
  points,
  fromIso,
  toIso,
  labelEvery,
  selected,
  onSelect,
  describe,
  height = 160,
}: {
  /** Au moins un point, triés par date croissante. */
  points: DayPoint[];
  fromIso: string;
  toIso: string;
  /** Un repère de date tous les N jours, en partant du plus récent. */
  labelEvery: number;
  selected: DayPoint;
  onSelect: (date: string) => void;
  /** Texte lu par le lecteur d'écran pour le point sélectionné. */
  describe: (p: DayPoint) => string;
  height?: number;
}) {
  const [width, setWidth] = useState(0);
  const padX = 18;
  const padY = 10;
  const span = Math.max(daysBetween(fromIso, toIso), 1);
  const max = Math.max(...points.map((p) => p.value), 1);
  const x = (iso: string) => padX + (daysBetween(fromIso, iso) / span) * (width - padX * 2);
  const y = (v: number) => height - padY - (v / max) * (height - padY * 2);

  const selectAt = (touchX: number) => {
    const nearest = points.reduce((best, p) => (Math.abs(x(p.date) - touchX) < Math.abs(x(best.date) - touchX) ? p : best));
    if (nearest.date !== selected.date) onSelect(nearest.date);
  };
  const step = (delta: number) => {
    const next = points[points.findIndex((p) => p.date === selected.date) + delta];
    if (next) onSelect(next.date);
  };

  const labels = Array.from({ length: Math.floor(span / labelEvery) + 1 }, (_, i) => shiftIso(toIso, -i * labelEvery));
  // Sur une période courte, chaque jour noté a sa pastille ; sinon seuls les jours de règles et les points isolés
  const showAllDots = span < 10 || points.length === 1;

  return (
    <View style={{ gap: 12 }}>
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ height: height + 16 }}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => selectAt(e.nativeEvent.locationX)}
        onResponderMove={(e) => selectAt(e.nativeEvent.locationX)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Courbe par jour"
        accessibilityValue={{ text: describe(selected) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}>
        {width > 0 && (
          // Sans interaction propre : la position du toucher reste relative au graphique
          <View style={styles.noTouch}>
            <Svg width={width} height={height}>
              <Line x1={padX} x2={width - padX} y1={y(0)} y2={y(0)} stroke={Palette.container} />
              <Line
                x1={x(selected.date)}
                x2={x(selected.date)}
                y1={0}
                y2={y(0)}
                stroke={Palette.outlineVariant}
                strokeDasharray="4 4"
              />
              {points.length > 1 && (
                <Polyline
                  points={points.map((p) => `${x(p.date)},${y(p.value)}`).join(' ')}
                  fill="none"
                  stroke={Palette.primary}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}
              {points
                .filter((p) => showAllDots || p.menstrual)
                .map((p) => (
                  <Circle
                    key={p.date}
                    cx={x(p.date)}
                    cy={y(p.value)}
                    r={3.5}
                    fill={p.menstrual ? Palette.menstrual : Palette.primary}
                  />
                ))}
              <Circle
                cx={x(selected.date)}
                cy={y(selected.value)}
                r={6}
                fill={selected.menstrual ? Palette.menstrual : Palette.obsidian}
                stroke="#FFFFFF"
                strokeWidth={2}
              />
            </Svg>
            {labels.map((iso) => (
              <AppText
                key={iso}
                variant="labelSm"
                color={Palette.textMuted}
                numberOfLines={1}
                style={[styles.dateLabel, { top: height, left: x(iso) - 18 }]}>
                {`${iso.slice(8)}/${iso.slice(5, 7)}`}
              </AppText>
            ))}
          </View>
        )}
      </View>
      {points.some((p) => p.menstrual) && (
        <View style={styles.legend}>
          <LegendItem color={Palette.menstrual} label="Jour de règles" />
        </View>
      )}
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <AppText variant="labelSm" color={Palette.textVariant}>
        {label}
      </AppText>
    </View>
  );
}

/** Courbe avec bande de zone cible (min–max). */
export function TargetLineChart({
  data,
  width,
  height = 150,
  min,
  max,
  maxValue,
}: {
  data: { value: number; label: string }[];
  width: number;
  height?: number;
  min: number;
  max: number;
  maxValue: number;
}) {
  const top = Math.max(maxValue, ...data.map((d) => d.value)) * 1.05;
  const padX = 14;
  const innerW = Math.max(width - padX * 2, 1);
  const y = (v: number) => height - (v / top) * height;
  const x = (i: number) => padX + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
  const pts = data.map((d, i) => `${x(i)},${y(d.value)}`).join(' ');
  const area = data.length > 1 ? `${x(0)},${height} ${pts} ${x(data.length - 1)},${height}` : '';

  return (
    <View style={{ gap: 6 }}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="area" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={Palette.lime} stopOpacity={0.35} />
            <Stop offset="1" stopColor={Palette.lime} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={y(max)} width={width} height={y(min) - y(max)} fill={Palette.limeSoft} rx={8} />
        <Line x1={0} x2={width} y1={y(min)} y2={y(min)} stroke={Palette.limeDim} strokeDasharray="4 4" />
        <Line x1={0} x2={width} y1={y(max)} y2={y(max)} stroke={Palette.limeDim} strokeDasharray="4 4" />
        {area ? <Polygon points={area} fill="url(#area)" /> : null}
        {data.length > 1 && (
          <Polyline points={pts} fill="none" stroke={Palette.primary} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        )}
        {data.map((d, i) => {
          const ok = d.value >= min && d.value <= max;
          return (
            <Circle
              key={i}
              cx={x(i)}
              cy={y(d.value)}
              r={5}
              fill={ok ? Palette.obsidian : Palette.coral}
              stroke="#FFFFFF"
              strokeWidth={2}
            />
          );
        })}
      </Svg>
      <View style={[styles.axis, { width }]}>
        {data.map((d, i) => (
          <AppText key={i} variant="labelSm" color={Palette.textMuted} style={{ fontSize: 9 }}>
            {d.label}
          </AppText>
        ))}
      </View>
    </View>
  );
}

/**
 * Évolution dans le temps : abscisse proportionnelle aux dates (et non à l'index),
 * bande de zone cible, graduations Y et repères de dates sur l'axe X.
 */
export function TimeSeriesChart({
  points,
  estimatedStart,
  width,
  height = 200,
  min,
  max,
  fromIso,
  toIso,
}: {
  points: { date: string; value: number }[];
  /** Point estimé au début de la période : relié en pointillés à la première mesure, sans pastille. */
  estimatedStart?: { date: string; value: number } | null;
  width: number;
  height?: number;
  min: number;
  max: number;
  fromIso: string;
  toIso: string;
}) {
  const t = (iso: string) => new Date(`${iso}T00:00:00Z`).getTime();
  const values = [...points, ...(estimatedStart ? [estimatedStart] : [])].map((p) => p.value);
  const rawLo = Math.min(min, ...values);
  const rawHi = Math.max(max, ...values);
  const pad = Math.max((rawHi - rawLo) * 0.15, 0.5);
  const lo = Math.max(0, rawLo - pad);
  const hi = rawHi + pad;

  const axisW = 34;
  const padR = 10;
  const padY = 10;
  const innerW = Math.max(width - axisW - padR, 1);
  const innerH = height - padY * 2;
  const t0 = t(fromIso);
  const t1 = Math.max(t(toIso), t0 + 1);
  const x = (iso: string) => axisW + ((t(iso) - t0) / (t1 - t0)) * innerW;
  const y = (v: number) => padY + innerH - ((v - lo) / (hi - lo)) * innerH;

  const fmt = (v: number) => formatDecimal(Math.round(v * 10) / 10);
  const ticks = [lo, lo + (hi - lo) / 2, hi];
  const pts = points.map((p) => `${x(p.date)},${y(p.value)}`).join(' ');
  const area =
    points.length > 1
      ? `${x(points[0].date)},${padY + innerH} ${pts} ${x(points[points.length - 1].date)},${padY + innerH}`
      : '';

  // 4 repères de dates répartis sur la période
  const dateTicks = [0, 1 / 3, 2 / 3, 1].map((f) => new Date(t0 + (t1 - t0) * f).toISOString().slice(0, 10));
  const tickLabel = (iso: string) => `${iso.slice(5, 7)}/${iso.slice(2, 4)}`;

  return (
    <View style={{ gap: 6 }}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="tsArea" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={Palette.lime} stopOpacity={0.35} />
            <Stop offset="1" stopColor={Palette.lime} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>
        {ticks.map((v, i) => (
          <Line key={i} x1={axisW} x2={width - padR} y1={y(v)} y2={y(v)} stroke={Palette.container} />
        ))}
        <Rect x={axisW} y={y(max)} width={innerW} height={Math.max(y(min) - y(max), 1)} fill={Palette.limeSoft} rx={6} />
        <Line x1={axisW} x2={width - padR} y1={y(min)} y2={y(min)} stroke={Palette.limeDim} strokeDasharray="4 4" />
        <Line x1={axisW} x2={width - padR} y1={y(max)} y2={y(max)} stroke={Palette.limeDim} strokeDasharray="4 4" />
        {area ? <Polygon points={area} fill="url(#tsArea)" /> : null}
        {estimatedStart && points.length > 0 && (
          <Line
            x1={x(estimatedStart.date)}
            y1={y(estimatedStart.value)}
            x2={x(points[0].date)}
            y2={y(points[0].value)}
            stroke={Palette.primary}
            strokeWidth={2.5}
            strokeDasharray="5 5"
            strokeLinecap="round"
          />
        )}
        {points.length > 1 && (
          <Polyline points={pts} fill="none" stroke={Palette.primary} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        )}
        {points.map((p, i) => {
          const ok = p.value >= min && p.value <= max;
          return (
            <Circle
              key={i}
              cx={x(p.date)}
              cy={y(p.value)}
              r={5.5}
              fill={ok ? Palette.obsidian : Palette.coral}
              stroke="#FFFFFF"
              strokeWidth={2}
            />
          );
        })}
      </Svg>
      {ticks.map((v, i) => (
        <AppText
          key={i}
          variant="labelSm"
          color={Palette.textMuted}
          style={[styles.yTick, { top: y(v) - 7, width: axisW - 6 }]}>
          {fmt(v)}
        </AppText>
      ))}
      <View style={[styles.axis, { width, paddingLeft: axisW - 20, paddingRight: Math.max(padR - 20, 0) }]}>
        {dateTicks.map((iso, i) => (
          <AppText key={i} variant="labelSm" color={Palette.textMuted} style={{ fontSize: 10, width: 40, textAlign: 'center' }}>
            {tickLabel(iso)}
          </AppText>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  yTick: { position: 'absolute', left: 0, fontSize: 10, textAlign: 'right' },
  noTouch: { pointerEvents: 'none' },
  dateLabel: { position: 'absolute', width: 36, fontSize: 9, textAlign: 'center' },
  axis: { flexDirection: 'row', justifyContent: 'space-between' },
  legend: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
});
