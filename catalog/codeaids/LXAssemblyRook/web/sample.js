const example=`diff --git a/src/retry.ts b/src/retry.ts
--- a/src/retry.ts
+++ b/src/retry.ts
@@ -8,10 +8,15 @@ export interface RetryOptions {
   retries: number
   delayMs: number
+  maxDelayMs: number
 }
\x20
 export function nextDelay(attempt: number, opts: RetryOptions) {
-  return opts.delayMs * attempt
+  const delay = opts.delayMs * 2 ** attempt
+  const jitter = Math.random() * delay * 0.2
+  return Math.min(delay + jitter, opts.maxDelayMs)
 }
\x20
-export const defaults = { retries: 3, delayMs: 500 }
+export const defaults = {
+  retries: 3, delayMs: 500, maxDelayMs: 8000
+}
\x20
@@ -27,5 +32,6 @@ export async function retry(task, options) {
     } catch (error) {
-      await sleep(options.delayMs)
+      if (attempt >= options.retries) throw error
+      await sleep(nextDelay(attempt, options))
     }
   }
 }
diff --git a/src/client.ts b/src/client.ts
--- a/src/client.ts
+++ b/src/client.ts
@@ -1,5 +1,9 @@
+import { retry, defaults } from './retry'
+
 export async function load(url: string) {
-  const response = await fetch(url)
-  return response.json()
+  return retry(async () => {
+    const response = await fetch(url)
+    return response.json()
+  }, defaults)
 }
\x20
diff --git a/test/retry.spec.ts b/test/retry.spec.ts
--- a/test/retry.spec.ts
+++ b/test/retry.spec.ts
@@ -3,3 +3,8 @@
 describe('backoff', () => {
-  it('increments the wait', () => expect(wait(1)).toBe(500))
+  it('caps the wait', () => {
+    expect(nextDelay(9, defaults)).toBe(8000)
+  })
+  it('uses the first interval', () => {
+    expect(nextDelay(0, defaults)).toBeGreaterThanOrEqual(500)
+  })
 })
--- a/README.md
+++ b/README.md
@@ -2,2 +2,4 @@
 ## Retries
-Retry on failure.
+The client retries failed requests three times.
+The first interval starts at 500 ms.
+Each subsequent interval doubles up to 8 seconds.
\\ No newline at end of file
`;
function examples(zh){
  const say=(en,cn)=>zh?cn:en;
  return [
    {path:'src/retry.ts',side:'new',start:15,end:16,
      text:say('Can we inject the random source so tests can reproduce the delay?','能把随机数生成函数作为参数传入吗？这样测试就能复现每次延迟。'),
      replies:[say('Yes, I’ll pass it in and keep Math.random as the default.','可以。我会把它作为参数，默认仍用 Math.random。')]},
    {path:'src/retry.ts',side:'old',start:16,
      text:say('Keep the original defaults available to existing callers.','保留原有的默认值，确保旧调用方仍能使用。')},
    {path:'src/client.ts',side:'new',start:5,
      text:say('Check the HTTP status before parsing the response body.','解析响应正文之前，请先核对 HTTP 状态码。')},
    {path:'test/retry.spec.ts',side:'new',start:4,end:6,resolved:true,
      text:say('Cover the upper bound with a large attempt number.','用较大的重试次数验证上限。'),
      replies:[say('Added a check at attempt nine.','已补充第九次重试的检查。')]}
  ];
}
