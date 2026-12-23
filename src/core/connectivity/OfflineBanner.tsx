import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useConnectivity } from './useConnectivity';
import { isEmergencyRoute } from '../router/emergencyRoutes';
import { island } from '../island/islandStore';

/** Keeps an "offline" pill in the island while there is no connection. Emergency screens stay uncovered. */
const OfflineBanner: React.FC = () => {
  const isOnline = useConnectivity();
  const { pathname } = useLocation();
  const show = !isOnline && !isEmergencyRoute(pathname);

  useEffect(() => {
    if (!show) return undefined;
    island.show({ id: 'offline', title: 'You’re offline', tone: 'alert', duration: 0 });
    return () => island.dismiss('offline');
  }, [show]);

  return null;
};

export default OfflineBanner;
