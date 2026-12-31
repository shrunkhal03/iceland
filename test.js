import { spawn } from 'child_process';
import { io } from 'socket.io-client';
import assert from 'assert/strict';

const srv = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT: '3997' },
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
  const s = io('http://localhost:3997', { forceNew: true });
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

  // 1 & 2 & 3. Permanent couple creation with custom BF & GF avatars
  const A = await enter(a, {
    createCouple: true,
    boyfriendName: 'Alex',
    girlfriendName: 'Sarah',
    boyfriendProfile: { name: 'Alex', outfitColor: '#2e256b', hairStyle: 'quiff' },
    girlfriendProfile: { name: 'Sarah', outfitColor: '#ff6fa5', hairStyle: 'buns', accessory: 'flowercrown' },
  });
  assert.equal(A.seat, 0);
  assert.equal(A.role, 'boyfriend');
  assert.equal(A.players.length, 2, 'BOTH avatars must always exist immediately!');
  assert.equal(A.players[0].profile.name, 'Alex');
  assert.equal(A.players[1].profile.name, 'Sarah');
  assert.equal(A.players[1].profile.hairStyle, 'buns');
  assert.equal(A.players[1].online, false);
  console.log('PASS 1-3 permanent room + both avatars present immediately ->', A.room);

  // 4. Couple profile photo upload
  const fakeImg = Buffer.alloc(512, 7);
  const cpRes = await fetch(`http://localhost:3997/api/rooms/${A.room}/couple-photo?name=us.png`, {
    method: 'POST',
    headers: { 'Content-Type': 'image/png', 'x-island-token': A.token },
    body: fakeImg,
  }).then((r) => r.json());
  assert.ok(cpRes.url.includes('/api/rooms/'));
  console.log('PASS 4 couple profile photo upload');

  // 5. Offline AI companion position persistence
  a.emit('companionMove', { x: 4.2, y: 0.9, z: 11.4, ry: 1.1, anim: 'walk' });
  const cmP = next(a, 'companionMode');
  a.emit('setCompanionMode', 'walk');
  assert.equal(await cmP, 'walk');
  console.log('PASS 5 AI companion mode + position persistence');

  // 6. Offline couple interactions work IMMEDIATELY with AI companion!
  for (const type of ['hug', 'kiss', 'dance', 'sleep', 'holdhands', 'cuddle', 'sit']) {
    const actP = next(a, 'action');
    a.emit('ask', type, { companionX: 4.2, companionZ: 11.4 });
    const act = await actP;
    assert.equal(act.type, type);
    assert.equal(act.isAiPartner, true);
    if (type === 'sleep' || type === 'holdhands' || type === 'sit') {
      const endP = next(a, 'actionEnded');
      a.emit('cancelAction');
      await endP;
    }
  }
  console.log('PASS 6 all offline AI interactions (hug, kiss, dance, sleep, holdhands, cuddle, sit)');

  // 7. Saved interaction preferences respected
  const prefP = next(a, 'preferences');
  a.emit('updatePreferences', { allowKiss: false });
  const updatedPrefs = await prefP;
  assert.equal(updatedPrefs.allowKiss, false);
  const declinedP = next(a, 'declined');
  a.emit('ask', 'kiss');
  const dec = await declinedP;
  assert.equal(dec.reason, 'preference');
  a.emit('updatePreferences', { allowKiss: true });
  await next(a, 'preferences');
  console.log('PASS 7 saved interaction preferences enforced');

  // 8. Memories Garden photo upload, private auth guard, edit caption & persistent reactions
  const memRes = await fetch(
    `http://localhost:3997/api/rooms/${A.room}/memories?name=sunset.jpg&title=Beach+Sunset&caption=Favourite+memory&date=2026-12-30`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'image/jpeg', 'x-island-token': A.token },
      body: fakeImg,
    }
  ).then((r) => r.json());
  assert.ok(memRes.memory?.id);

  // Stranger WITHOUT token must be blocked (401)
  const unauthStatus = (await fetch(`http://localhost:3997${memRes.memory.url}`)).status;
  assert.equal(unauthStatus, 401);
  // Valid partner WITH token gets 200
  const authStatus = (await fetch(`http://localhost:3997${memRes.memory.url}?token=${encodeURIComponent(A.token)}`)).status;
  assert.equal(authStatus, 200);

  // React to photo
  const reactRes = await fetch(
    `http://localhost:3997/api/rooms/${A.room}/memories/${memRes.memory.id}/react`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-island-token': A.token },
      body: JSON.stringify({ reaction: 'heart' }),
    }
  ).then((r) => r.json());
  assert.deepEqual(reactRes.memory.reactions.heart, [0]);

  // Edit caption
  const editRes = await fetch(
    `http://localhost:3997/api/rooms/${A.room}/memories/${memRes.memory.id}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-island-token': A.token },
      body: JSON.stringify({ caption: 'One of our favourite memories ❤️' }),
    }
  ).then((r) => r.json());
  assert.equal(editRes.memory.caption, 'One of our favourite memories ❤️');
  console.log('PASS 8 Memories Garden private upload, 401 guard, reaction & edit');

  // 9. Love Notes leave while partner is offline
  const noteP = next(a, 'loveNotes');
  a.emit('loveNote:add', 'I miss you ❤️');
  const notes = await noteP;
  assert.equal(notes.length, 1);
  assert.equal(notes[0].text, 'I miss you ❤️');
  console.log('PASS 9 persistent Love Notes saved while partner offline');

  // 10. Girlfriend opens permanent link -> takes over SAME avatar seamlessly!
  const b = client();
  const B = await enter(b, { room: A.room, preferredRole: 'girlfriend' });
  assert.equal(B.seat, 1);
  assert.equal(B.role, 'girlfriend');
  assert.equal(B.players.length, 2, 'Zero duplicate avatars on handoff!');
  assert.equal(B.players[1].profile.name, 'Sarah');
  assert.equal(B.memories.length, 1, 'Girlfriend sees uploaded memories immediately!');
  assert.equal(B.memories[0].reactions.heart.length, 1, 'Reactions persist for partner!');
  assert.equal(B.loveNotes.length, 1, 'Girlfriend sees unread Love Notes left while offline!');
  assert.ok(Math.abs(B.players[1].pos.x - 4.2) < 0.05, 'Handoff keeps exact AI companion spot!');
  console.log('PASS 10 girlfriend handoff preserves avatar, exact spot, memories, reactions & notes');

  // 11. Both online -> live consent required for couple actions
  const reqP = next(b, 'ask');
  a.emit('ask', 'hug');
  assert.equal((await reqP).type, 'hug');
  const bothAct = Promise.all([next(a, 'action'), next(b, 'action')]);
  b.emit('answer', true);
  const [actA, actB] = await bothAct;
  assert.equal(actA.isAiPartner, false);
  assert.equal(actB.type, 'hug');
  console.log('PASS 11 online partner consent works cleanly');

  // 12. Disconnecting girlfriend preserves world & returns her to AI companion mode
  const afterDiscP = next(a, 'players');
  b.disconnect();
  const afterDisc = await afterDiscP;
  assert.equal(afterDisc.length, 2);
  assert.equal(afterDisc[1].online, false);
  assert.equal(afterDisc[1].profile.name, 'Sarah');
  console.log('PASS 12 disconnect returns avatar to AI mode without destroying world');

  // 13. Reconnect restores exact identity & saved state
  const b2 = client();
  const B2 = await enter(b2, { room: A.room, token: B.token });
  assert.equal(B2.seat, 1);
  assert.equal(B2.players.length, 2);
  assert.equal(B2.loveNotes.length, 1);
  console.log('PASS 13 reconnect restores exact identity and persistent data');

  // 14. Private Cinema upload, 401 guard, HTTP Range 206 streaming & playback sync
  const fakeVid = Buffer.alloc(2048, 9);
  const vidRes = await fetch(
    `http://localhost:3997/api/rooms/${A.room}/video?name=our_movie.mp4&title=Our+Night`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'video/mp4', 'x-island-token': A.token },
      body: fakeVid,
    }
  ).then((r) => r.json());
  assert.ok(vidRes.video?.url);

  // Stranger WITHOUT token must be blocked from streaming private video
  assert.equal((await fetch(`http://localhost:3997${vidRes.video.url}`)).status, 401);
  // Partner WITH token gets HTTP 206 Range streaming for smooth seeking
  const rangeResp = await fetch(`http://localhost:3997${vidRes.video.url}?token=${encodeURIComponent(B2.token)}`, {
    headers: { Range: 'bytes=0-255' },
  });
  assert.equal(rangeResp.status, 206);

  // Synchronized cinema controls (environment, lights, rain, pause, seek)
  const cinEnvP = next(b2, 'cinemaState');
  a.emit('cinema:update', { action: 'environment', environment: 'indoor' });
  assert.equal((await cinEnvP).environment, 'indoor');

  const cinPauseP = next(b2, 'cinemaState');
  a.emit('cinema:update', { action: 'pause' });
  assert.equal((await cinPauseP).playing, false);

  const cinSeekP = next(b2, 'cinemaState');
  a.emit('cinema:update', { action: 'seek', positionSec: 75 });
  assert.equal((await cinSeekP).positionSec, 75);
  console.log('PASS 14 Private Cinema private upload, 401 guard, Range 206 & playback sync');

  // 15. Memory category persistence
  const catRes = await fetch(
    `http://localhost:3997/api/rooms/${A.room}/memories/${memRes.memory.id}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-island-token': A.token },
      body: JSON.stringify({ category: 'trips' }),
    }
  ).then((r) => r.json());
  assert.equal(catRes.memory.category, 'trips');
  console.log('PASS 15 Memory category persistence');

  console.log('\nALL 15 ACCEPTANCE & CINEMA TESTS PASSED!');
} finally {
  all.forEach((s) => s.disconnect());
  srv.kill();
}
