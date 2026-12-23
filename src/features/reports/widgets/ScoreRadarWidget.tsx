import React from 'react';
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer
} from 'recharts';
import type { PillarScores } from '../repositories/ReportsRepository';

/** Pillar display labels — the five ChildProfile pillars, each scored 0–20. */
export const PILLAR_LABELS: Record<keyof PillarScores, string> = {
  study: 'Study',
  cleanliness: 'Cleanliness',
  discipline: 'Discipline',
  screenControl: 'Screen Control',
  responsibility: 'Responsibility',
};

export const PILLAR_MAX = 20;

interface ScoreRadarWidgetProps {
  data: PillarScores;
}

const ScoreRadarWidget: React.FC<ScoreRadarWidgetProps> = ({ data }) => {
  const chartData = (Object.keys(PILLAR_LABELS) as (keyof PillarScores)[]).map((key) => ({
    subject: PILLAR_LABELS[key],
    A: data[key],
    fullMark: PILLAR_MAX,
  }));

  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        {/* outerRadius 55% leaves room for the pillar names on a 360-400 px phone (they were clipped at 80%). */}
        <RadarChart cx="50%" cy="50%" outerRadius="48%" data={chartData}>
          <PolarGrid stroke="var(--color-separator)" />
          <PolarAngleAxis
            dataKey="subject"
            tick={{ fill: 'var(--color-label-3)', fontSize: 10, fontWeight: 600 }}
          />
          <PolarRadiusAxis domain={[0, PILLAR_MAX]} tick={false} axisLine={false} />
          <Radar
            name="Score"
            dataKey="A"
            stroke="var(--color-tint-text)"
            fill="var(--color-accent)"
            fillOpacity={0.4}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
};

export default ScoreRadarWidget;
