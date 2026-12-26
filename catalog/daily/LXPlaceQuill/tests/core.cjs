'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const core = fs.existsSync(require('node:path').join(__dirname, '../src/core.js')) ? require('../src/core.js') : {};
const { pair, tuple, height, indexRows, findRows, csv, xmlGate, decode, plotPositions } = core;

test('GPX validates both whole fields, including zero and geographic boundaries', () => {
  assert.deepEqual(pair(' 0 ', '-180'), { lat: 0, lon: -180 });
  assert.deepEqual(pair('-90', '+180'), { lat: -90, lon: 180 });
  for (const v of [null, '', ' ', '91', '-90.01', 'Infinity', '12N', '0x0', '2°', '1,2', 'NaN']) {
    assert.equal(pair(v, '0'), null);
  }
  assert.equal(pair('0', '180.01'), null);
  assert.equal(pair('0', undefined), null);
});

test('KML consumes one longitude first tuple, rejects malformed components', () => {
  assert.deepEqual(tuple(' 120.5, -20, 33.1\n'), { lon: 120.5, lat: -20, meters: 33.1 });
  assert.deepEqual(tuple('0,0'), { lon: 0, lat: 0, meters: null });
  for (const v of ['1,2 3,4','1,2,3,4','-181,4','0,95','1,,3','1,2,','1,2,bad','1 2','',null]) {
    assert.equal(tuple(v), null);
  }
});

test('height conversion keeps zero, negative values and absence distinct', () => {
  assert.equal(height(30.48, 'ft'), 100);
  assert.equal(height(-3.54, 'm'), -3.54);
  assert.equal(height(null, 'ft'), null);
  assert.equal(height(0, 'm'), 0);
});

const base = { name: 'North Gate', source: 'Red.gpx', file: 1, category: 'Lookouts', note: 'Sunset', lat: 12, lon: -123, meters: null };
const data = [
  base, { ...base, name: ' Ｎorth  GATE ', file: 2, category: '旅行 / 山口', source: '白.kml', lat: -20 },
  { ...base, name: '白松林', note: '瀑布' }, { ...base, name: '' }, { ...base, name: '' }
];
test('comparison preserves original names, files and distant coordinates, excludes blank names', () => {
  const rows = indexRows(data);
  assert.deepEqual(rows.map(r => r.copies), [2, 2, 1, 1, 1]);
  assert.deepEqual(findRows(rows, { same: true }).map(r => [r.name, r.source, r.lat]), [
    ['North Gate','Red.gpx',12],[' Ｎorth  GATE ','白.kml',-20]
  ]);
});

test('multi-term search spans notes, folders, source and title with intersecting facets', () => {
  const rows = indexRows(data);
  for (const [query, expected] of [['白松 瀑',1],['gate SUNSET 山口',1],['gate',2],['red.gpx',4],['notfound',0]]) {
    assert.equal(findRows(rows, { query }).length, expected);
  }
  assert.equal(findRows(rows, { same:true, file:1, category:'Lookouts' }).length, 1);
  assert.equal(findRows(rows, { category:'旅行 / 山口', file:1 }).length, 0);
  assert.equal(findRows(rows, { group:rows[0].key }).length, 2);
});

test('CSV quotes text, shields spreadsheet prefixes and preserves signed numbers and units', () => {
  const out = csv([{...base, name:' =1+1', source:'@unsafe.gpx', category:'A,"A"', note:'中文\nx', meters:30.48}],
    ['Name','Note','Category','File','Source ID','Lat','Lon','Height (ft)','Mode'], 'ft');
  assert.match(out, /^\uFEFF"Name"/);
  assert.ok(out.includes('"\' =1+1","中文\nx","A,""A""","\'@unsafe.gpx",1,12,-123,100,'));
  assert.ok(out.includes('Height (ft)'));
});

test('XML gate rejects DTD, entity and stylesheet instructions before any parsing', () => {
  for (const xml of ['<!DOCTYPE gpx><gpx/>','<!ENTITY x "y">','<?xml-stylesheet href="a"?><gpx/>','<?target?><kml/>']) {
    assert.equal(xmlGate(xml), false);
  }
  assert.equal(xmlGate('<?xml version="1.0" encoding="UTF-8"?><gpx/>'),true);
  assert.equal(decode(Buffer.from('\uFEFF<gpx/>')), '<gpx/>');
  assert.throws(() => decode(Uint8Array.of(0xff,0xff)));
});

test('chart keeps all positions inside its frame and places north above south', () => {
  const plotted = plotPositions([{lat:-90,lon:-180},{lat:90,lon:180}]);
  assert.ok(plotted[0].x < plotted[1].x && plotted[0].y > plotted[1].y);
  for(const p of [...plotted, ...plotPositions([base, base])]) {
    assert.ok(p.x > 0 && p.x < 100 && p.y > 0 && p.y < 100);
  }
});
