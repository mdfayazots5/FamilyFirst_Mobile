import { describe, expect, it } from 'vitest';
import { mapWeeklyDigestDto } from './ReportsRepository';

describe('mapWeeklyDigestDto (the screen crashed on the real WeeklyDigestDto)', () => {
  it('maps the API shape the screen renders', () => {
    const digest = mapWeeklyDigestDto({
      familyName: 'Sharma Test Family',
      weekStartDate: '2026-12-21',
      weekEndDate: '2026-12-27',
      familyScore: 72,
      familyScoreTrend: 'Up',
      totalFeedbackCount: 3,
      children: [{ childProfileId: 'c1', childName: 'Arjun', attendanceRate: 87.5, taskRate: 60.2, feedbackCount: 2 }],
      upcomingEvents: [{ eventId: 'e1', eventTitle: 'Exam', startDateTime: '2026-12-29T04:30:00Z', eventType: 'ExamDate' }],
    });

    expect(digest.familyScoreTrend).toBe('Up');
    expect(digest.children).toEqual([
      { childProfileId: 'c1', childName: 'Arjun', attendanceRate: 88, taskRate: 60, feedbackCount: 2 },
    ]);
    expect(digest.upcomingEvents[0]).toMatchObject({ eventTitle: 'Exam', eventType: 'ExamDate' });
  });

  it('never leaves arrays undefined (the .map crash)', () => {
    const digest = mapWeeklyDigestDto({ familyScore: 10 });
    expect(digest.children).toEqual([]);
    expect(digest.upcomingEvents).toEqual([]);
    expect(digest.familyScoreTrend).toBe('Flat');
  });

  it('accepts PascalCase payloads and bad numbers', () => {
    const digest = mapWeeklyDigestDto({ FamilyScore: 'x', Children: [{ ChildName: 'Zara', AttendanceRate: null }] });
    expect(digest.familyScore).toBe(0);
    expect(digest.children[0]).toMatchObject({ childName: 'Zara', attendanceRate: 0 });
  });

  it('survives a null body', () => {
    expect(mapWeeklyDigestDto(null).children).toEqual([]);
  });
});
