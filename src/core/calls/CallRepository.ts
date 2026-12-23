import apiClient from '../network/apiClient';
import { MasterApiReference } from '../api/MasterApiReference';
import type { ApiResponse } from '../network/apiTypes';
import { requireApiData } from '../network/apiTypes';

interface IceServersDto {
  iceServers: Array<{ urls: string[]; username?: string | null; credential?: string | null }>;
}

export const CallRepository = {
  /** GET /calls/ice-servers (FF-175): free STUN, and a TURN relay when the API is configured with one. */
  getIceServers: async (): Promise<RTCIceServer[]> => {
    const response = await apiClient.get<ApiResponse<IceServersDto>>(MasterApiReference.Calls.IceServers);
    const dto = requireApiData(response.data, 'CallRepository.getIceServers');
    return dto.iceServers.map((server) => ({
      urls: server.urls,
      ...(server.username ? { username: server.username } : {}),
      ...(server.credential ? { credential: server.credential } : {}),
    }));
  },
};
