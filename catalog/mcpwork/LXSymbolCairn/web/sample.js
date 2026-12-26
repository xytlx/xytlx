// Fictional navigation library. Line and column arguments here use display coordinates.
function sampleSnapshot(){
  const pos=(n,c)=>({line:n-1,character:c-1});
  const s=(name,kind,a,b=a,children=[],col=3)=>({
    name,kind,range:{start:pos(a,1),end:pos(b,Math.max(24,col+name.length))},
    selectionRange:{start:pos(a,col),end:pos(a,col+name.length)},children
  });
  const file=(path,...symbols)=>({path,symbols});
  const field=(name,line)=>s(name,7,line);
  const fn=(name,a,b)=>s(name,12,a,b,[],17);
  const method=(name,a,b)=>s(name,6,a,b);
  return {files:[
    file('src/core/orbit.ts',
      s('OrbitPlanner',5,8,126,[
        field('epoch',10),field('trajectory',11),s('constructor',9,14,19),
        s('propagate',6,22,53,[s('step',13,26),s('velocity',13,31)]),
        method('recalculate',56,82),method('reset',85,93),method('toVector',96,125)
      ],14),fn('meanAnomaly',130,148),fn('orbitalPeriod',151,163)),
    file('src/core/telemetry.ts',s('Telemetry',11,3,15,[field('timestamp',4),field('signal',5),field('velocity',6)],18),
      s('TelemetryStream',5,20,78,[method('read',26,44),method('reset',46,58),method('close',60,77)],14)),
    file('src/core/clock.ts',s('MissionClock',5,5,75,[field('offset',7),method('now',11,17),
      method('advance',20,29),method('reset',32,40),method('pause',43,54),method('resume',56,74)],14)),
    file('src/math/vector.ts',s('Vector3',5,1,65,[field('x',2),field('y',3),field('z',4),method('add',9,20),
      method('scale',22,32),method('normalize',34,48),method('reset',51,60)],14),fn('dot',68,72)),
    file('src/math/angles.ts',s('TAU',14,1),fn('radians',4,8),fn('degrees',10,14),fn('wrapAngle',16,27)),
    file('src/io/reader.ts',s('FrameReader',5,3,40,[method('read',8,19),method('reset',21,37)],14)),
    file('src/io/writer.ts',s('FrameWriter',5,4,80,[method('write',12,41),method('flush',43,70)],14)),
    file('src/index.ts',fn('createMission',8,30),fn('reset',33,38)),
    file('tests/orbit.test.ts',fn('testOrbit',5,20),fn('testPeriod',22,31)),
    file('tests/vector.test.ts',fn('testVector',5,14),fn('testScale',16,32))
  ]};
}
