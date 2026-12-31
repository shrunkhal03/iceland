import { spawn } from 'child_process';
import { io } from 'socket.io-client';
import assert from 'assert/strict';

const srv = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT: '3998' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
srv.stderr.on('data', (d) => process.stderr.write('[SRV ERR] ' + d));
await new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('Server failed to start')), 5000);
  srv.stdout.on('data', (d) => {
    if (String(d).includes('running at')) {
      clearTimeout(timer);
      resolve();
    }
  });
});

const all = [];
const client = () => {
  const s = io('http://localhost:3998', { forceNew: true });
  all.push(s);
  return s;
};
const enter = (s, d) => s.timeout(4000).emitWithAck('enter', d);
const next = (s, e) =>
  new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error('timeout waiting for ' + e)), 4000);
    s.once(e, (payload) => {
      clearTimeout(t);
      res(payload);
    });
  });

try {
  const a = client();
  const b = client();
  const c = client();

  // 1. Couple Creation with Boyfriend & Girlfriend names
  const A = await enter(a, {
    createCouple: true,
    boyfriendName: 'Rohan',
    girlfriendName: 'Ananya',
    profile: { name: 'Rohan', bodyType: 'masculine', outfitColor: '#2e256b' },
  });
  assert.equal(A.seat, 0);
  assert.equal(A.role, 'boyfriend');
  assert.equal(A.boyfriendName, 'Rohan');
  assert.equal(A.girlfriendName, 'Ananya');
  console.log('PASS couple creation ->', A.room, `(${A.boyfriendName} & ${A.girlfriendName})`);

  // 2. Invite metadata endpoint check for girlfriend join screen
  const info = await fetch(`http://localhost:3998/api/rooms/${A.room}`).then((r) => r.json());
  assert.equal(info.exists, true);
  assert.equal(info.boyfriendName, 'Rohan');
  assert.equal(info.girlfriendName, 'Ananya');
  assert.equal(info.boyfriendOnline, true);
  assert.equal(info.girlfriendOnline, false);
  console.log('PASS GET /api/rooms/:id couple metadata');

  // 3. Girlfriend opens invite link -> auto-assigned girlfriend role & saved name
  const B = await enter(b, { room: A.room, preferredRole: 'girlfriend' });
  assert.equal(B.seat, 1);
  assert.equal(B.role, 'girlfriend');
  assert.equal(B.players[1].profile.name, 'Ananya');
  console.log('PASS girlfriend join auto-assigned role + saved appearance');

  // 4. Third player refused
  const C = await enter(c, { room: A.room });
  assert.ok(C.error);
  console.log('PASS third player refused');

  // 5. Independent movement sync (both directions)
  const bfMoveP = next(b, 'move');
  a.emit('move', { x: 2.5, y: 0.9, z: -1.5, ry: 0.8, anim: 'walk' });
  const bfMove = await bfMoveP;
  assert.equal(bfMove.seat, 0);
  assert.equal(bfMove.pos.x, 2.5);

  const gfMoveP = next(a, 'move');
  b.emit('move', { x: -3.2, y: 0.9, z: 4.1, ry: 2.2, anim: 'run' });
  const gfMove = await gfMoveP;
  assert.equal(gfMove.seat, 1);
  assert.equal(gfMove.pos.x, -3.2);
  console.log('PASS independent two-player movement sync');

  // 6. Follow Partner & Stop Following
  const followOnP = Promise.all([next(a, 'followLink'), next(b, 'followLink')]);
  a.emit('setFollow', 'follow');
  const [fOn] = await followOnP;
  assert.equal(fOn.mode, 'follow');
  assert.equal(fOn.followerSeat, 0);
  assert.equal(fOn.leaderSeat, 1);

  const followOffP = Promise.all([next(a, 'followLink'), next(b, 'followLink')]);
  a.emit('setFollow', 'none');
  const [fOff] = await followOffP;
  assert.equal(fOff.mode, 'none');
  console.log('PASS follow partner & stop following sync');

  // 7. Hold Hands: ask -> accept -> walk together -> stop together -> release
  const hhReq = next(b, 'ask');
  a.emit('ask', 'holdhands');
  assert.equal((await hhReq).type, 'holdhands');

  const hhBoth = Promise.all([next(a, 'action'), next(b, 'action')]);
  b.emit('answer', true);
  const [hhA, hhB] = await hhBoth;
  assert.equal(hhA.type, 'holdhands');
  assert.equal(hhB.type, 'holdhands');

  const walkAnchorP = next(b, 'holdHandsAnchor');
  a.emit('holdHandsMove', { x: 1.2, y: 0.9, z: 12.0, ry: 0.4, moving: true, anim: 'walk' });
  const walkAnchor = await walkAnchorP;
  assert.equal(walkAnchor.x, 1.2);
  assert.equal(walkAnchor.moving, true);
  assert.equal(walkAnchor.anim, 'walk');

  const stopAnchorP = next(a, 'holdHandsAnchor');
  b.emit('holdHandsMove', { x: 1.2, y: 0.9, z: 12.0, ry: 0.4, moving: false, anim: 'idle' });
  const stopAnchor = await stopAnchorP;
  assert.equal(stopAnchor.moving, false);
  assert.equal(stopAnchor.anim, 'idle');

  const releaseP = Promise.all([next(a, 'actionEnded'), next(b, 'actionEnded')]);
  b.emit('cancelAction');
  await releaseP;
  console.log('PASS hold hands consent + walk together + stop + release');

  // 8. Core romantic interactions sync
  for (const type of ['hug', 'kiss', 'dance', 'cuddle', 'sit', 'spin', 'fireworks']) {
    const reqP = next(b, 'ask');
    a.emit('ask', type);
    await reqP;
    const both = Promise.all([next(a, 'action'), next(b, 'action')]);
    b.emit('answer', true);
    const res = await both;
    assert.deepEqual(res.map((x) => x.type), [type, type]);
  }
  console.log('PASS hug, kiss, dance, cuddle, sit, spin, fireworks consent sync');

  // 9. Shared Music sync (select, pause, seek, play)
  const musicSel = next(b, 'musicState');
  a.emit('music', { action: 'select', trackId: 'midnight-dance' });
  const m1 = await musicSel;
  assert.equal(m1.trackId, 'midnight-dance');
  assert.equal(m1.playing, true);

  const musicPause = Promise.all([next(a, 'musicState'), next(b, 'musicState')]);
  b.emit('music', { action: 'pause' });
  const [mPaused] = await musicPause;
  assert.equal(mPaused.playing, false);

  const musicSeek = next(b, 'musicState');
  a.emit('music', { action: 'seek', positionSec: 42 });
  assert.equal((await musicSeek).positionSec, 42);
  console.log('PASS shared music select/pause/seek sync');

  // 10. MP3 upload endpoint
  const fakeMp3 = Buffer.alloc(1024, 1);
  const upRes = await fetch(`http://localhost:3998/api/rooms/${A.room}/audio?name=Our_Midnight_Song.mp3`, {
    method: 'POST',
    headers: { 'Content-Type': 'audio/mpeg' },
    body: fakeMp3,
  }).then((r) => r.json());
  assert.equal(upRes.track.kind, 'upload');
  assert.ok(upRes.track.url.startsWith('/uploads/'));
  console.log('PASS MP3 upload & shared playlist sync ->', upRes.track.title);

  // 11. Page refresh / reconnect restores exact girlfriend identity (NO duplicate character!)
  b.disconnect();
  await new Promise((r) => setTimeout(r, 150));
  const bRefreshed = client();
  const B2 = await enter(bRefreshed, { room: A.room, token: B.token });
  assert.equal(B2.seat, 1);
  assert.equal(B2.role, 'girlfriend');
  assert.equal(B2.players.length, 2);
  assert.equal(B2.players[1].profile.name, 'Ananya');
  console.log('PASS refresh/reconnect restores exact player identity without duplicates');

  console.log('\nALL COUPLE MULTIPLAYER VALIDATION TESTS PASSED!');
} finally {
  all.forEach((s) => s.disconnect());
  srv.kill();
}
