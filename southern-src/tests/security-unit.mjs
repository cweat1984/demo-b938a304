/**
 * Unit checks for CSV formula neutralization, URL sanitizers, and storage shape helpers.
 *   npx tsx tests/security-unit.mjs
 */
import { csvSafe } from '../src/lib/util.ts'
import { safeHref, safeImgSrc, safeFileHref, hexColor, asArray, stripDangerous } from '../src/lib/safe.ts'

let fails = 0
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++ }

ok(csvSafe('=CMD()').startsWith("'"), 'csvSafe prefixes leading =')
ok(csvSafe('+1+1').startsWith("'"), 'csvSafe prefixes leading + that is not a number')
ok(csvSafe('@SUM(A1)').startsWith("'"), 'csvSafe prefixes leading @')
ok(csvSafe('-2') === '-2', 'csvSafe keeps a real negative number')
ok(csvSafe('Crane 28') === 'Crane 28', 'csvSafe leaves ordinary text alone')
ok(csvSafe('a,b') === '"a,b"', 'csvSafe quotes commas')

ok(safeHref('javascript:alert(1)') === '#', 'safeHref drops javascript:')
ok(safeHref('data:text/html,<script>alert(1)</script>') === '#', 'safeHref drops html data URLs')
ok(safeHref('vbscript:msgbox(1)') === '#', 'safeHref drops vbscript:')
ok(safeHref('https://maps.apple.com/?q=OKC').startsWith('https://'), 'safeHref keeps https')
ok(safeHref('tel:4055550100') === 'tel:4055550100', 'safeHref keeps tel')
ok(safeHref('./sds/sds-1.pdf') === './sds/sds-1.pdf', 'safeHref keeps relative paths')
ok(safeImgSrc('javascript:alert(1)') === undefined, 'safeImgSrc drops javascript:')
ok(!!safeImgSrc('data:image/png;base64,aaa'), 'safeImgSrc keeps png data URLs')
ok(safeFileHref('javascript:alert(1)') === undefined, 'safeFileHref drops javascript:')
ok(hexColor('#112233', '#000') === '#112233', 'hexColor keeps hex')
ok(hexColor('red;}</style>', '#000') === '#000', 'hexColor rejects CSS injection')
ok(asArray('nope').length === 0, 'asArray rejects non-arrays')
ok(!('polluted' in (stripDangerous(JSON.parse('{"__proto__":{"polluted":true},"ok":1}')))), 'stripDangerous drops __proto__')

ok(csvSafe('=HYPERLINK("http://x")').includes("'=HYPERLINK"), 'csvSafe covers union-history formula labels')

if (fails) { console.log(fails + ' failure(s)'); process.exit(1) }
console.log('passed')
