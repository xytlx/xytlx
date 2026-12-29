'use strict'
// Synthetic logs. Only the artificial content below is used for the built-in example.
function example(){
  const rows=[]
  const delays=[0,234,507,861,1044,726,392,157,642,1120,305,974,392,643,124,1502,278]
  function stream(session,protocol,events){
    let ts=0
    events.forEach(([flow,event,data={},extra={}],i)=>{
      ts+=delays[i%delays.length]|| (i?180:0)
      rows.push({session,protocol,ts,direction:flow==='>'?'out':'in',event,data,...extra})
    })
  }
  const meta={metadata:{region:'north',authorization:'[REDACTED]'}}
  const tide=i=>['<','tide.update',{station:'B-17',height_m:+(2.31+Math.sin(i/4)*0.18).toFixed(3),quality:'verified',sample:i}]
  stream('Tide telemetry','WebSocket',[
    ['>','stream.open',{channel:'tides'},meta],
    ['<','stream.ready',{heartbeat_ms:3000}],
    ['>','tide.subscribe',{station:'B-17',interval_ms:800},meta],
    ['<','tide.accepted',{id:83}],
    tide(1),tide(2),['>','ping',{seq:1}],['<','pong',{seq:1}],tide(3),
    ['<','tide.gap',{seq:4},{error:{code:'SAMPLE_GAP',retry:true}}],
    ['>','tide.resume',{at:4}],tide(4),tide(5),tide(6),['>','ping',{seq:2}],['<','pong',{seq:2}],
    ...Array.from({length:10},(_,i)=>tide(7+i)),
    ['>','tide.unsubscribe',{id:83}],['<','stream.closed',{code:1000}]
  ])
  stream('Beacon sync','gRPC',[
    ['>','Beacon.Watch',{zone:'A'},meta],['<','headers',{compression:'none'}],
    ['<','beacon.snapshot',{ids:[11,17,18,26]}],['>','cursor.ack',{at:4}],
    ...Array.from({length:8},(_,i)=>['<','beacon.changed',{id:11+i,active:i%3!==0}]),
    ['>','client.end'],['<','trailers',{}, {status:0}]
  ])
  stream('Depth alerts','WebSocket',[
    ['>','alerts.open',{threshold_m:8},meta],['<','alert.ready',{topic:'depth'}],
    ['<','alert.depth',{station:'B-09',depth_m:7.2}],['>','alert.ack',{station:'B-09'}],
    ['<','alert.depth',{station:'B-12',depth_m:5.4}],['>','alert.ack',{station:'B-12'}],
    ['<','alert.error',{}, {error:{code:'SENSOR_OFFLINE'}}],['>','alerts.close']
  ])
  stream('Relay health','gRPC',[
    ['>','Relay.Check',{node:'west'}],['<','relay.status',{ok:true}],['>','Relay.Check',{node:'east'}],
    ['<','relay.status',{ok:true}],['>','Relay.Check',{node:'north'}],['<','relay.error',{}, {status:14}]
  ])
  return Jacana.pack(JSON.stringify(rows))
}
