'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const api = require('../extension/core.js');
const {inspect, preview, choose, approve, approvedText, batch} = api;
test('review engine is available', () => assert.equal(typeof inspect, 'function'));
{
  test('literal bytes, duplicate decisions, fragment and reset', () => {
    const raw = 'HTTPS://Example.test:443/%7e?q=a+b%2fc&utm_source=1&q=&utm_source=2&x&=v&&z=A=B#p?gclid=x';
    const r = inspect(raw);
    assert.equal(preview(r), 'HTTPS://Example.test:443/%7e?q=a+b%2fc&q=&x&=v&&z=A=B#p?gclid=x');
    choose(r, 3, false);
    assert.equal(preview(r), raw.replace('utm_source=1&', ''));
    choose(r, 1, false);
    assert.equal(preview(r), raw);
  });
  test('only known campaign and click names are suggested', () => {
    const r = inspect('https://a.test/?%75tm_source=y&GCLID=1&fbclid=z&msclkid=7&si=2&ref=3&shareid&feature=share&utm_custom=ok');
    assert.equal(preview(r), 'https://a.test/?si=2&ref=3&shareid&feature=share&utm_custom=ok');
    assert.equal(r.parts[0].name,'%75tm_source');
    choose(r, 4, true);
    assert.ok(!preview(r).includes('si='));
  });
  test('no normalizing empty, trailing or missing fields', () => {
    for (const raw of ['https://a.test', 'http://a.test/?#', 'https://a.test/?&&', 'https://例子.test/书?x=a%20b#?utm_source=x']) {
      assert.equal(preview(inspect(raw)),raw);
    }
    assert.equal(preview(inspect('https://a.test/?utm_medium=1#x')), 'https://a.test/#x');
    assert.equal(preview(inspect('https://a.test/?utm_medium=1&')), 'https://a.test/?');
  });
  test('protected links cannot be approved or copied', () => {
    for(const suffix of ['?s%69g=x','?X-Amz-Signature=x','?X-Goog-Credential=x','?access_token=abc',
      '#/auth?code=1','#access_token=1','?token=x','?expires=4','?auth=1','?se=1&sp=r&sig=z',
      '?api_key=4','?sessionId=x','?code=123','?temporary_url=1','/oauth/callback','/reset-password/a',
      '?utm_source=x&%2574oken=z','?download_ticket=5','?AWSAccessKeyId=1','?a=2;signature=x','?key-pair-id=1',
      '?expires_at=123','?X-Sign=1','?auth_user=1','?temp_url_sig=xx','?jwt=1',
      '/temporary-download/item','/download?e=8&s=demo','?download_url=https%3A%2F%2Fu.test%2Fdownload%3Fsign%3D1',
      '?__cf_chl_tk=x','?authenticity=1','?pwd=1','?verification_code=3','?security_token=1',
      '?redirect=https%3A%2F%2Fb.test%3Ftoken%3Dx','?utm_source=1#id_token=x']) {
      const r=inspect('https://a.test'+suffix);
      assert.equal(r.error,'protected',suffix);
      approve(r,true);
      assert.equal(preview(r),'');
      assert.equal(approvedText([r]),'');
    }
  });
  test('reject credentials, malformed, unsafe schemes and excessive inputs', () => {
    for(const raw of ['file:///a','data:text/plain,abc','chrome://settings','ftp://a','javascript:alert(1)',
      'https://a:b@a.test','https://@a.test/','https:////a','https://a.test\\@evil','http://','http://a:b',
      'https://a.test/\n','https://a.test/ x','https://a.test/?a=%z','https://a.test/\u202eabc',
      'https://a.test/'+'x'.repeat(8192),'https://a.test/?'+'x&'.repeat(256)]) {
      assert.ok(inspect(raw).error,raw.slice(0,40));
    }
    assert.ok(batch('https://a.test\n'.repeat(51)).error);
    assert.ok(batch('   ').error);
  });
  test('only reviewed rows in original order, changes invalidate approval', () => {
    const {rows}=batch('https://a.test?utm_medium=1&x=2\r\n\nfile:///skip\nhttps://b.test#n');
    assert.equal(rows.length,3);
    assert.equal(approvedText(rows),'');
    for(const r of rows.toReversed()) approve(r,true);
    assert.equal(approvedText(rows),'https://a.test?x=2\nhttps://b.test#n');
    choose(rows[0],0,false);
    assert.equal(approvedText(rows),'https://b.test#n');
    approve(rows[2],false);
    assert.equal(approvedText(rows),'');
  });
  test('limit boundaries and ordinary unrecognized keys', () => {
    const raw='https://a.test/?id='+'a'.repeat(8192-19);
    assert.equal(raw.length,8192);
    assert.equal(preview(inspect(raw)),raw);
    assert.equal(batch('https://a.test/\n'.repeat(50)).rows.length,50);
    assert.equal(inspect('https://a.test/?'+'x&'.repeat(255)).parts.length,256);
    assert.equal(preview(inspect('https://a.test/?t=1&s=2&format=zip#sort')),'https://a.test/?t=1&s=2&format=zip#sort');
  });
  test('every subset of six fields preserves all other segments', () => {
    const fields=['X=%2f','x=+','x=','utm_term=k','','flag'];
    for(let mask=0; mask<64;mask++){
      const r=inspect('https://a.test/?'+fields.join('&')+'#aa');
      fields.forEach((_,i)=>choose(r,i,Boolean(mask & (1<<i))));
      const kept=fields.filter((_,i)=>!(mask & (1<<i)));
      assert.equal(preview(r),'https://a.test/'+(kept.length?'?'+kept.join('&'):'')+'#aa');
    }
  });
}
