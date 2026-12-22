/**
 * Display names for SafeZoneType codes (DSN-006: the map showed "RelativesHouse"). Unknown codes are split into
 * words, so a new server type still reads naturally.
 */
const ZONE_TYPE_LABELS: Record<string, string> = {
  Home: 'Home',
  School: 'School',
  Tuition: 'Tuition',
  RelativesHouse: "Relative's home",
  Workplace: 'Workplace',
  PlaceOfWorship: 'Place of worship',
  Other: 'Other place',
};

export const formatZoneType = (code: string | null | undefined): string => {
  if (!code) return ZONE_TYPE_LABELS.Other;
  return ZONE_TYPE_LABELS[code] ?? code.replace(/([a-z])([A-Z])/g, '$1 $2');
};
