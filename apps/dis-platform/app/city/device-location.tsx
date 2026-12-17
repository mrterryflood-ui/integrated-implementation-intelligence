'use client';
import {useLayoutEffect, useRef, useState} from 'react';
import type {Map as LeafletMap} from 'leaflet';
import {createDeviceLocation, type DeviceLocationState} from '../../lib/device-location';
import {useOptionalPanoramaSession} from '../panorama-session';
import styles from './device-location.module.css';

const message: Record<DeviceLocationState, string> = {
  idle: 'You can also choose a place yourself by browsing the map.',
  locating: 'Waiting for your browser. You can cancel at any time.',
  shown: 'The blue dot shows your device’s estimated position. Moving the map clears it.',
  outside: 'Your device is outside the area shown. You can choose a place manually.',
  denied: 'Location permission is off. You can choose a place manually.',
  unavailable: 'Your browser could not display a private location here. You can choose a place manually.',
};

export default function DeviceLocation({map}: {map: LeafletMap | null}) {
  const [state, setState] = useState<DeviceLocationState>('idle');
  const control = useRef<ReturnType<typeof createDeviceLocation> | null>(null);
  const session = useOptionalPanoramaSession();
  const roles = session?.roles.join('|');
  const subject = session?.professionalScope?.subject;
  const organization = session?.professionalScope?.organizationId;

  useLayoutEffect(() => {
    setState('idle');
    if (!map) return;
    let active = true;
    let marker: HTMLSpanElement | null = null;
    const safeToDisplay = () => !document.hidden && document.hasFocus();
    const location = createDeviceLocation({
      permission: () => {
        if (!window.isSecureContext || !navigator.geolocation || !navigator.permissions?.query) throw new Error();
        return navigator.permissions.query({name: 'geolocation'});
      },
      read: (success, failure) => navigator.geolocation.getCurrentPosition(
        position => success(position.coords.latitude, position.coords.longitude),
        error => failure(error.code),
        {enableHighAccuracy: false, maximumAge: 0, timeout: 12000},
      ),
      visible: safeToDisplay,
    }, {
      projectVisible: (latitude, longitude) => {
        const coordinates: [number, number] = [latitude, longitude];
        if (!map.getBounds().contains(coordinates)) return null;
        const point = map.latLngToContainerPoint(coordinates);
        const size = map.getSize();
        return point.x >= 0 && point.x < size.x && point.y >= 0 && point.y < size.y ? point : null;
      },
      show: point => {
        marker = document.createElement('span');
        marker.className = styles.marker;
        marker.setAttribute('role', 'img');
        marker.setAttribute('aria-label', 'Your location on this device');
        marker.style.left = point.x + 'px';
        marker.style.top = point.y + 'px';
        // A tap on the private dot must never select a public tract or inspect a parcel.
        for (const event of ['click','dblclick','mousedown','mouseup','pointerdown','pointerup','touchstart','touchend','contextmenu']) {
          marker.addEventListener(event, e => e.stopPropagation());
        }
        map.getContainer().appendChild(marker);
      },
      remove: () => { marker?.remove(); marker = null; },
    }, value => { if (active) setState(value); });
    control.current = location;
    const clear = () => location.clear();
    const onHide = () => { if (document.hidden) clear(); };
    const onBlur = () => { if (marker) clear(); };
    const onQuickExit = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('button.quick-leave')) clear();
    };
    map.on('movestart zoomstart resize unload', clear);
    document.addEventListener('visibilitychange', onHide);
    document.addEventListener('click', onQuickExit, true);
    window.addEventListener('blur', onBlur);
    window.addEventListener('pagehide', clear);
    return () => {
      active = false;
      control.current = null;
      clear();
      map.off('movestart zoomstart resize unload', clear);
      document.removeEventListener('visibilitychange', onHide);
      document.removeEventListener('click', onQuickExit, true);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('pagehide', clear);
    };
  }, [map, session?.communityCity, session?.resetVersion, roles, subject, organization]);

  const engaged = state === 'shown' || state === 'locating';
  return <div className={styles.control}>
    <button type="button" disabled={!map} onClick={() => engaged ? control.current?.clear() : void control.current?.request()}>
      {state === 'shown' ? 'Hide my location' : state === 'locating' ? 'Cancel location request' : 'Show my location on this device'}
    </button>
    <p>Panorama uses one browser reading to draw a dot in this tab. Your coordinates stay out of Panorama records and city and provider views.</p>
    <p role="status">{message[state]}</p>
  </div>;
}
