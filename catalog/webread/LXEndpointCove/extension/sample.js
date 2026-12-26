'use strict';
const Tidewatch = (() => {
  const ref=name=>({$ref:'#/components/schemas/'+name});
  const field=(type,description)=>({type,description});
  const json=schema=>({'application/json':{schema}});
  const station={name:'stationId',in:'path',required:true,schema:{type:'string'},description:'Station code from the coastal registry.'};
  const time={name:'start',in:'query',required:true,schema:{type:'string',format:'date-time'},description:'First prediction time in UTC.'};
  const units={name:'units',in:'query',description:'Height unit, either metres or feet.',schema:{type:'string'}};
  const page={name:'limit',in:'query',schema:{type:'integer'},description:'Maximum number of records to return.'};
  const op=(tag,operationId,summary,schema,parameters=[],extra={})=>({
    tags:[tag],operationId,summary,parameters,
    responses:{200:{description:'Successful lookup',content:json(ref(schema))}},...extra
  });
  const water=field('number','Water level above chart datum.');
  const id=field('string','Persistent code in the station registry.');
  const when=field('string','UTC observation timestamp.');
  return {
    openapi:'3.1.0',info:{title:'Tidewatch API',version:'2.4.0'},
    paths:{
      '/stations/{stationId}/tides':{
        parameters:[station],
        get:op('Stations','getTideSeries','Get tide predictions','TideSeries',
          [time,{name:'hours',in:'query',schema:{type:'integer'},description:'Forecast window in hours, from 1 to 72.'},{$ref:'#/components/parameters/Units'}],
          {description:'Returns predicted water levels for a coastal station over a selected time window.',
           responses:{200:{description:'Hourly tide heights',content:json(ref('TideSeries'))},404:{description:'Station not found',content:json(ref('Problem'))}}})
      },
      '/stations':{
        get:op('Stations','listStations','List monitoring stations','StationList',[page]),
        post:op('Stations','registerStation','Register a station','Station',[],{requestBody:{required:true,content:json(ref('Station'))}})
      },
      '/stations/{stationId}':{parameters:[station],
        get:op('Stations','readStation','Read station metadata','Station'),
        patch:op('Stations','editStation','Update station details','Station',[],{requestBody:{content:json(ref('Station'))}}),
        delete:{tags:['Stations'],operationId:'removeStation',summary:'Remove a station',responses:{204:{description:'Station removed'}}}
      },
      '/observations':{
        get:op('Observations','listObservations','Browse recent readings','Observation',[time,page]),
        post:op('Observations','addReading','Record a water level','Observation',[],{requestBody:{required:true,content:json(ref('Observation'))}})
      },
      '/observations/latest':{get:op('Observations','latest','Read the latest observation','Observation',[units])},
      '/forecasts':{get:op('Forecasts','getOutlook','Read the coastal outlook','TideSeries',[time,units],{description:'Hourly estimates for all active tide stations.'})},
      '/forecasts/{stationId}':{get:op('Forecasts','forecastByStation','Get a station forecast','TideSeries',[station])},
      '/alerts':{get:op('Alerts','listAlerts','List flood alerts','Alert',[page]),post:op('Alerts','addAlert','Create a threshold alert','Alert',[],{requestBody:{content:json(ref('Alert'))}})}
    },
    components:{parameters:{Units:units,PageSize:page},schemas:{
      Station:{type:'object',description:'A coastal monitoring site with a stable identifier and a geographic position.',required:['stationId','name','latitude','longitude'],
        properties:{stationId:id,name:field('string','Name printed on the station chart.'),latitude:field('number','Latitude in decimal degrees.'),longitude:field('number','Longitude in decimal degrees.'),basin:field('string','Coastal basin or inlet.'),active:field('boolean','Whether the station is reporting.')}} ,
      TideSeries:{type:'object',description:'A station and its predicted hourly water levels.',properties:{stationId:id,series:{type:'array',items:ref('Observation')}}},
      StationList:{type:'array',items:ref('Station'),description:'Stations in the selected region.'},
      Observation:{type:'object',properties:{stationId:id,observedAt:when,level:water}},
      Alert:{type:'object',properties:{stationId:id,threshold:water,until:when}},
      Problem:{type:'object',properties:{message:field('string','Explanation of a failed lookup.')}}
    }}
  };
})();
if(typeof module!=='undefined')module.exports=Tidewatch;
