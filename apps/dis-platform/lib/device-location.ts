export type DeviceLocationState = 'idle' | 'locating' | 'shown' | 'outside' | 'denied' | 'unavailable';
type ScreenPoint = { x: number; y: number };
type Permission = Pick<PermissionStatus, 'state' | 'addEventListener' | 'removeEventListener'>;
type LocationInput = {
  permission: () => Promise<Permission>;
  read: (success: (latitude: number, longitude: number) => void, failure: (code: number) => void) => void;
  visible: () => boolean;
};
type MapDisplay = {
  projectVisible: (latitude: number, longitude: number) => ScreenPoint | null;
  show: (point: ScreenPoint) => void;
  remove: () => void;
};

/** A one-time reading. Only the screen position is handed to the marker. */
export function createDeviceLocation(input: LocationInput, display: MapDisplay, update: (state: DeviceLocationState) => void) {
  let generation = 0;
  let unsubscribe: (() => void) | undefined;

  function clear(state: DeviceLocationState = 'idle') {
    generation++;
    unsubscribe?.();
    unsubscribe = undefined;
    display.remove();
    update(state);
  }

  async function request() {
    clear('locating');
    const ticket = generation;
    try {
      const permission = await input.permission();
      if (ticket !== generation) return;
      const revoke = () => {
        if (ticket === generation && permission.state !== 'granted') clear('denied');
      };
      permission.addEventListener('change', revoke);
      unsubscribe = () => permission.removeEventListener('change', revoke);
      if (permission.state === 'denied') { clear('denied'); return; }
      input.read((latitude, longitude) => {
        if (ticket !== generation) return;
        if (!input.visible()) { clear(); return; }
        if (permission.state !== 'granted') { clear('denied'); return; }
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
          clear('unavailable'); return;
        }
        const point = display.projectVisible(latitude, longitude);
        if (!point) { clear('outside'); return; }
        display.show(point);
        update('shown');
      }, code => {
        if (ticket === generation) clear(code === 1 ? 'denied' : 'unavailable');
      });
    } catch {
      if (ticket === generation) clear('unavailable');
    }
  }
  return {request, clear};
}
