import { describe, expect, it } from 'vitest';
import { toSafeZoneRequest, type SafeZone } from './SafetyRepository';

const zone: Omit<SafeZone, 'zoneId'> = {
  zoneName: 'QA school',
  zoneType: 'School',
  centerLatitude: 19.07,
  centerLongitude: 72.87,
  radiusMetres: 200,
  alertOnArrival: true,
  alertOnDeparture: true,
  lateAlertEnabled: true,
  lateAlertTime: '08:30',
  overrideQuietHours: true,
  appliedToMemberIds: ['m1'],
};

describe('toSafeZoneRequest (FF-121: the create request was refused with 400)', () => {
  it('names the centre latitude/longitude as the request DTO expects', () => {
    const request = toSafeZoneRequest(zone);
    expect(request).toMatchObject({ latitude: 19.07, longitude: 72.87 });
    expect(request).not.toHaveProperty('centerLatitude');
  });

  it('sends the chosen members', () => {
    expect(toSafeZoneRequest(zone).appliedToMemberIds).toEqual(['m1']);
  });

  it('sends the late alert time as TimeOnly HH:mm:ss, or null when disabled', () => {
    expect(toSafeZoneRequest(zone).lateAlertTime).toBe('08:30:00');
    expect(toSafeZoneRequest({ ...zone, lateAlertEnabled: false }).lateAlertTime).toBeNull();
  });
});
