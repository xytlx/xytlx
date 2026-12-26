const batch = (tagged, count = 500) => {
  const host = tagged ? 'delta' : 'bay';
  const start = '<!DOCTYPE NETSCAPE-Bookmark-file-1><DL><p><DT><H3>Logs</H3><DL><p><DT><H3>North</H3><DL>';
  return start + Array.from({length: count}, (_, i) =>
    '<DT><A HREF="https://' + host + '.example/' + i + '?a=1&amp;b=2" ' +
    (tagged ? 'TAGS="water, ' + (i % 2 ? 'wind' : '冬季') + '"' : '') +
    '>Field map ' + i + '</A>').join('\n') + '</DL></DL></DL>';
};
const hostile = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<link rel=prefetch href="https://beacon.invalid"><img src="//beacon.invalid/x">
<script>window.invaded=true; "<DT><A HREF='a'>fake</A>"</script>
<DL><DT><H3>A &amp; B</H3><DL>
<DT><A tags='one, x&gt;y,one' HREF='javascript:alert(1)' icon="https://beacon.invalid/y">&lt;/template&gt;&lt;img src=x&gt; &#x1F4D6;</A>
<DT><a Href=https://demo.example/q?z=1>Fish &amp; <i>chips</i></a>
</DL><DT><A HREF="data:text/html,hi" TAGS="__proto__,constructor">Root</A></DL>`;
module.exports = {batch, hostile};
