// Folket i orten (CC0-modeller från Kenney och Quaternius): barn vid skolan
// och busskuren som hoppar och nickar när plogbilen kommer, en lärare som
// vinkar, folk som går till jobbet och grannar som skakar på huvudet när
// vallen hamnat i deras uppfart. Var de står kommer från ortens data
// (LEVEL.people).
import * as THREE from 'three';
import { DRIVEWAYS, GRID, LEVEL, cellIndex, toCell } from '../game/level.js';
import { BASE_DEPTH } from '../game/snow.js';

const KIDS_FROM = 6 * 60 + 45; // barnen går ut kvart i sju
const NEAR = 24; // plogbilen så här nära får folk att reagera
const HATS = [0xd65a3c, 0x3f7fb8, 0xe0b23a, 0x5a9a6a, 0xb0508a, 0x2a2d36];

function bubble(text) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(250,247,240,0.95)';
  x.beginPath();
  x.roundRect(8, 8, 496, 120, 36);
  x.fill();
  x.beginPath();
  x.moveTo(230, 126);
  x.lineTo(256, 156);
  x.lineTo(282, 126);
  x.fill();
  x.fillStyle = '#7a2a22';
  x.font = 'bold 64px "Arial Rounded MT Bold", Arial, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, 256, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, fog: false }));
  s.scale.set(3.2, 1.0, 1);
  s.renderOrder = 5;
  return s;
}

export function createPeople(models) {
  const group = new THREE.Group();
  const y = BASE_DEPTH - 0.22;
  const place = (p, x, z, ry) => {
    p.group.position.set(x, y, z);
    p.group.rotation.y = ry;
    p.group.visible = false;
    group.add(p.group);
    return p;
  };

  const P = LEVEL.people ?? { kids: [], teacher: null, walkers: [] };
  // Barn (krympta Kenney-figurer). De två sista står vid busskuren och
  // kliver på bussen.
  const kids = P.kids.map(([key, x, z, ry], i) => {
    const p = place(models.make(key, { height: 1.15, hat: HATS[i] }), x, z, ry);
    p.play('idle');
    p.phase = i * 1.7;
    p.baseY = y;
    return p;
  });

  // Läraren vid skolans entré vinkar på riktigt
  const teacher = P.teacher ? place(models.make('teacher', { height: 1.7, hat: 0x8a3a3a }), ...P.teacher) : null;
  teacher?.play('Idle');

  // Folk som går till jobbet längs trottoarerna, långsamt i djup snö
  const walkers = P.walkers.map(([key, from, x, z, toZ], i) => {
    const p = place(models.make(key, { height: 1.75, hat: HATS[(i + 3) % HATS.length] }), x, z, Math.PI);
    p.play('walk');
    return { person: p, from, toZ, done: false };
  });

  // Grannarna kliver ut på igenplogade uppfarter och skakar på huvudet
  const neighbourKeys = ['male-c', 'female-c', 'male-a', 'female-b'];
  const neighbours = DRIVEWAYS.map((d, i) => {
    const z = (d.rect[1] + d.rect[3]) / 2;
    const p = place(models.make(neighbourKeys[i % 4], { height: 1.75, hat: HATS[(i + 1) % HATS.length] }), d.rect[2] - 0.9, z + 1.1, -Math.PI / 2);
    p.play('emote-no');
    const b = bubble('Min uppfart!');
    b.position.set(0, 2.5, 0);
    p.group.add(b);
    p.bubble = b;
    p.id = d.id;
    return p;
  });

  const everyone = [...kids, ...(teacher ? [teacher] : []), ...walkers.map((w) => w.person), ...neighbours];
  const boardFrom = Math.max(0, kids.length - 2); // de två sista står vid busskuren
  let lastTime = null;

  return {
    group,
    update(game, time) {
      const dt = lastTime === null ? 0 : Math.min(0.1, Math.max(0, time - lastTime));
      lastTime = time;
      const t = game.truck;
      const near = (p) => Math.hypot(p.group.position.x - t.x, p.group.position.z - t.z) < NEAR;
      const morning = game.minutes >= KIDS_FROM;

      // Barnen vid busskuren kliver på när bussen åkt vidare
      const boarded = !!game.bus && game.bus.arrivedAt !== null && (game.bus.phase === 'leaving' || game.bus.phase === 'gone');
      kids.forEach((k, i) => {
        k.group.visible = morning && !(i >= boardFrom && boarded);
        if (!k.group.visible) return;
        const happy = near(k);
        k.play(happy ? 'emote-yes' : 'idle');
        k.group.position.y = k.baseY + (happy ? Math.abs(Math.sin(time * 6 + k.phase)) * 0.18 : 0);
      });

      if (teacher) {
        teacher.group.visible = morning;
        if (morning) teacher.play(near(teacher) ? 'Wave' : 'Idle');
      }

      for (const w of walkers) {
        const g = w.person.group;
        const out = game.minutes >= w.from && !w.done;
        g.visible = out;
        if (!out) continue;
        const [i, j] = toCell(g.position.x, g.position.z);
        const deep = i >= 0 && j >= 0 && i < GRID.nx && j < GRID.nz ? game.snow.depth[cellIndex(i, j)] : 0;
        const speed = deep > 0.2 ? 0.55 : 1.3;
        w.person.setSpeed(speed / 1.3);
        g.position.z -= speed * dt;
        if (g.position.z < w.toZ) w.done = true;
      }

      for (const n of neighbours) {
        const blocked = game.driveways.find((d) => d.id === n.id)?.blocked;
        n.group.visible = !!blocked;
        if (blocked) n.bubble.position.y = 2.5 + Math.sin(time * 3) * 0.05;
      }

      for (const p of everyone) if (p.group.visible) p.mixer.update(dt);
    },
  };
}
