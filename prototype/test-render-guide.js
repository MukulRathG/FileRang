'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {renderGuide} = require('./render-guide');
test('guide sections, instructions and inline code have semantic structure',()=>{
  const html=renderGuide('# Guide\n\n## Review\n\nRead both notes.\n\n1. **Choose** a note.\n2. Run `npm start`.\n\n### Tips\n\n- Keep changes.\n- Reset samples.');
  assert.match(html,/<h1>Guide<\/h1>/); assert.match(html,/<h2>Review<\/h2>/); assert.match(html,/<h3>Tips<\/h3>/);
  assert.match(html,/<ol>\n<li><strong>Choose<\/strong> a note\.<\/li>\n<li>Run <code>npm start<\/code>\.<\/li>\n<\/ol>/);
  assert.match(html,/<ul>\n<li>Keep changes\.<\/li>\n<li>Reset samples\.<\/li>\n<\/ul>/);
  assert.doesNotMatch(html,/<pre/);
});
test('guide treats raw HTML, links and inline-code payloads as inert text',()=>{
  const html=renderGuide('# <script>alert(1)</script>\n\n<img src=x onerror="alert(1)"> & [link](javascript:alert(1))\n\n- `<svg onload=alert(1)>`\n- **<iframe src=x>**');
  assert.doesNotMatch(html,/<(?:script|img|svg|iframe|a)\b/i);
  assert.match(html,/&lt;script&gt;/); assert.match(html,/&quot;alert\(1\)&quot;/); assert.match(html,/<code>&lt;svg/);
});
