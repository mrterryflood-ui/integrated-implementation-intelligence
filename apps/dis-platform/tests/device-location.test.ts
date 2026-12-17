import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createDeviceLocation, type DeviceLocationState} from '../lib/device-location';

class Permission extends EventTarget {
  constructor(public state: PermissionState) {super();}
  set(value: PermissionState) {this.state = value; this.dispatchEvent(new Event('change'));}
}
function fixture(initial: PermissionState = 'prompt') {
  const permission = new Permission(initial);
  const status: DeviceLocationState[] = [];
  const reads: {success: (latitude: number, longitude: number) => void; failure: (code: number) => void}[] = [];
  let queries = 0, visible = true, inside = true;
  let dot: {x: number; y: number} | null = null;
  const control = createDeviceLocation({
    permission: async () => {queries++; return permission;},
    read: (success, failure) => {reads.push({success, failure});},
    visible: () => visible,
  }, {
    projectVisible: () => inside ? {x: 49, y: 32} : null,
    show: point => {dot = point;},
    remove: () => {dot = null;},
  }, value => status.push(value));
  return {control, permission, reads, status, dot: () => dot, queries: () => queries,
    invisible: () => {visible = false;}, outside: () => {inside = false;}};
}

test('one opt-in reading draws only a viewport point; hide does not request another fix', async () => {
  const f = fixture();
  assert.equal(f.queries(), 0);
  assert.equal(f.reads.length, 0);
  await f.control.request();
  f.permission.set('granted');
  f.reads[0].success(10, 20);
  assert.deepEqual(f.dot(), {x: 49, y: 32});
  assert.equal(f.status.at(-1), 'shown');
  f.control.clear();
  assert.equal(f.dot(), null);
  assert.equal(f.reads.length, 1);
});

test('denial, browser unavailability and withdrawn permission clear the rendering', async () => {
  const blocked = fixture('denied');
  await blocked.control.request();
  assert.equal(blocked.reads.length, 0);
  assert.equal(blocked.status.at(-1), 'denied');
  const denied = fixture();
  await denied.control.request();
  denied.reads[0].failure(1);
  assert.equal(denied.status.at(-1), 'denied');
  const unavailable = fixture();
  await unavailable.control.request();
  unavailable.reads[0].failure(2);
  assert.equal(unavailable.status.at(-1), 'unavailable');
  for (const changed of ['denied','prompt'] as const) {
    const f = fixture('granted');
    await f.control.request();
    f.reads[0].success(10, 20);
    f.permission.set(changed);
    assert.equal(f.dot(), null);
    assert.equal(f.status.at(-1), 'denied');
    f.reads[0].success(10, 20);
    assert.equal(f.dot(), null);
  }
});

test('a cancelled pending prompt and stale callback cannot redisplay a marker', async () => {
  const f = fixture('granted');
  const pending = f.control.request();
  f.control.clear();
  await pending;
  assert.equal(f.reads.length, 0);
  await f.control.request();
  f.control.clear();
  await f.control.request();
  f.reads[0].success(10, 20);
  assert.equal(f.dot(), null);
  assert.equal(f.status.at(-1), 'locating');
  f.reads[1].success(10, 20);
  assert.equal(f.status.at(-1), 'shown');
});

test('off-map, hidden and malformed fixes never render a point', async () => {
  const offMap = fixture('granted');
  await offMap.control.request();
  offMap.outside();
  offMap.reads[0].success(10, 20);
  assert.equal(offMap.dot(), null);
  assert.equal(offMap.status.at(-1), 'outside');
  const hidden = fixture('granted');
  await hidden.control.request();
  hidden.invisible();
  hidden.reads[0].success(10, 20);
  assert.equal(hidden.dot(), null);
  assert.equal(hidden.status.at(-1), 'idle');
  for (const [latitude, longitude] of [[91, 0], [0, -181], [NaN, 1]]) {
    const bad = fixture('granted');
    await bad.control.request();
    bad.reads[0].success(latitude, longitude);
    assert.equal(bad.dot(), null);
    assert.equal(bad.status.at(-1), 'unavailable');
  }
});
