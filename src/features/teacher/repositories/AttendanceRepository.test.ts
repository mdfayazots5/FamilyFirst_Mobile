import { afterEach, expect, it, vi } from 'vitest';
import apiClient from '../../../core/network/apiClient';
import * as MasterData from '../../../core/repositories/MasterDataRepository';
import { AttendanceRepository } from './AttendanceRepository';

afterEach(() => vi.restoreAllMocks());

it('builds a roster for a new session and submits the API shape (FF-131)', async () => {
  vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { succeeded: true, data: [] } });
  vi.spyOn(MasterData, 'getMasters').mockResolvedValue([{ id: 'arjun', name: 'Arjun Sharma (Child)', code: 'Grade 6', sortOrder: 0 }]);
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: { succeeded: true } });

  const roster = await AttendanceRepository.getSessionRoster('family', 'session');
  expect(roster.isSaved).toBe(false);
  expect(roster.records).toEqual([{ id: 'new-arjun', childProfileId: 'arjun', childName: 'Arjun Sharma (Child)', status: 'Present' }]);

  await AttendanceRepository.submitAttendance('family', 'session', [{ ...roster.records[0], status: 'Late', comment: ' bus delay ' }]);
  expect(post.mock.calls[0][1]).toEqual({ Records: [{ ChildProfileId: 'arjun', Status: 3, TeacherComment: 'bus delay' }] });
});

it('maps saved records from AttendanceRecordDto', async () => {
  vi.spyOn(apiClient, 'get').mockResolvedValue({
    data: { succeeded: true, data: [{ recordId: 'r1', childProfileId: 'arjun', childName: 'Arjun', status: 2, teacherComment: null }] },
  });

  const roster = await AttendanceRepository.getSessionRoster('family', 'session');
  expect(roster).toEqual({ isSaved: true, records: [{ id: 'r1', childProfileId: 'arjun', childName: 'Arjun', status: 'Absent', comment: undefined }] });
});
