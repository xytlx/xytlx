'use strict';
const Quince = (() => {
  const suggested = new Set([
    'utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id',
    'utm_source_platform','utm_creative_format','utm_marketing_tactic',
    'gclid','dclid','fbclid','msclkid','twclid','ttclid','mc_cid','mc_eid'
  ]);
  // Inspect names on a separate, bounded copy. Never serialize the parsed URL.
  function sensitive(raw) {
    let scan = raw;
    for (let depth = 0; depth < 4; depth++) {
      if (/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(scan)) return true;
      if (/https?:\/\/[^/?#]*@/i.test(scan)) return true;
      if (/(?:\/|^)(?:oauth2?|authorize|authorization|auth|sso|magic[-_]?link|sign[-_]?in|reset[-_]?password|password[-_]?reset|signed|temporary|temp[-_]?download|token|verify[-_]?email)(?:[\/?#=;]|$)/i.test(scan)) return true;
      if (/\/(?:download|dl)(?:[/?#]|$)/i.test(scan) && /[?&](?:e|s|t|st|tk|ts|ttl|temp|time|valid|download_auth)=/i.test(scan)) return true;
      for (const chunk of scan.split(/[?&#;/]/)) {
        const name = chunk.split('=', 1)[0].toLowerCase().replace(/[^a-z0-9]/g, '');
        if (/token|signature|credential|password|passcode|secret|session|ticket|authorization|temporary|signedurl|apikey|accesskey|privatekey|xamz|xgoog|keypairid|securitykey|downloadkey|tempurl|tempdownload|downloadexpires|authkey|authcode|authuser|authenticity|expiresat|expirytime|expiration|verificationcode|downloadsig|downloadsign|tempkey|tempfile/.test(name) ||
          /^(?:sig|sign|xsign|cfchltk|signed|hmac|hash|jwt|key|auth|authz|oauth|bearer|code|state|nonce|sid|sso|samlrequest|samlresponse|expires?|expiry|exp|validuntil|policy|awsaccesskeyid|pwd|passwd|otp|sas|sharedaccesssignature|csrf|xsrf|clientid|redirecturi|responsetype|downloadid|dlkey|validto)$/.test(name)) return true;
      }
      const next = scan.replace(/%([0-9a-f]{2})/gi, (_,hex) => String.fromCharCode(parseInt(hex,16)));
      if (next === scan) return false;
      scan = next;
    }
    return true;
  }
  function inspect(raw) {
    if (typeof raw !== 'string' || !/^https?:\/\/[^/?#]/i.test(raw)) return {error:'invalid'};
    if (raw.length > 8192) return {error:'long'};
    if (/[\s\\\u0000-\u001f\u007f<>"\u200b-\u200f\u202a-\u202e\u2066-\u2069]|%(?![a-f\d]{2})/iu.test(raw)) return {error:'invalid'};
    let url;
    try { url = new URL(raw); } catch { return {error:'invalid'}; }
    if (url.username || url.password || sensitive(raw)) return {error:'protected'};
    const h = raw.indexOf('#');
    const fragment = h < 0 ? '' : raw.slice(h);
    const head = h < 0 ? raw : raw.slice(0,h);
    const q = head.indexOf('?');
    const fields = q < 0 ? [] : head.slice(q+1).split('&');
    if (fields.length > 256) return {error:'many'};
    const parts = fields.map(field => {
      const at = field.indexOf('=');
      const name = at < 0 ? field : field.slice(0,at);
      const value = at < 0 ? null : field.slice(at+1);
      let match = false;
      try { match = suggested.has(decodeURIComponent(name).toLowerCase()); } catch { /* opaque name */ }
      return {field,name,value,match,remove:match};
    });
    return {raw,host:url.host,base:q < 0 ? head : head.slice(0,q),fragment,parts,confirmed:false};
  }
  function preview(row) {
    if (row.error) return '';
    const parts = row.parts.filter(p=>!p.remove);
    return row.base + (parts.length ? '?' + parts.map(p=>p.field).join('&') : '') + row.fragment;
  }
  function choose(row,index,remove) {
    row.parts[index].remove = Boolean(remove);
    row.confirmed = false;
  }
  function approve(row,checked) {
    if (!row.error) row.confirmed = checked === true;
  }
  function approvedText(rows) {
    return rows.filter(r=>!r.error && r.confirmed).map(preview).join('\n');
  }
  function batch(text) {
    if (typeof text !== 'string' || text.length > 410000) return {error:'limit'};
    const lines = text.split(/\r\n?|\n/).filter(line=>line.trim());
    if (!lines.length) return {error:'empty'};
    if (lines.length > 50) return {error:'limit'};
    return {rows:lines.map(inspect)};
  }
  return {inspect, preview, choose, approve, approvedText, batch};
})();
if (typeof module !== 'undefined') module.exports = Quince;
