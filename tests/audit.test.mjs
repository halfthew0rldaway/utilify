import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';

const ROOT = process.cwd();

function loadToolContext(relPath) {
    const code = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    const ctx = vm.createContext({
        document: { addEventListener() {} },
        window: {},
        Intl,
        Date,
        Math,
        Number,
        String,
        Array,
        Set,
        Uint8Array,
        Uint32Array,
        Float32Array,
        ArrayBuffer,
        DataView,
        URL,
        RegExp,
        TextEncoder,
        TextDecoder,
        encodeURIComponent,
        decodeURIComponent,
        atob: (b64) => Buffer.from(b64, 'base64').toString('binary'),
        btoa: (bin) => Buffer.from(bin, 'binary').toString('base64'),
        crypto: webcrypto
    });
    vm.runInContext(code, ctx, { filename: relPath });
    return ctx;
}

test('all JavaScript files (including registry and service worker) have valid syntax', () => {
    const jsFiles = [
        'sw.js',
        'assets/js/theme.js',
        'assets/js/toast.js',
        'assets/js/registry.js',
        'assets/js/search.js',
        'assets/js/layered-text.js',
        'assets/js/transitions.js',
        'assets/js/app.js',
        'assets/js/handoff.js',
        ...fs.readdirSync(path.join(ROOT, 'assets/js/tools')).map(f => `assets/js/tools/${f}`)
    ];
    for (const file of jsFiles) {
        const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
        assert.doesNotThrow(() => new vm.Script(src, { filename: file }), `Syntax error in ${file}`);
    }
});

test('all 58 tool pages, scripts, index links, sitemap, and central registry stay in sync', () => {
    const pages = fs.readdirSync(path.join(ROOT, 'pages')).filter(f => f.endsWith('.html')).sort();
    assert.equal(pages.length, 58);

    const regCtx = loadToolContext('assets/js/registry.js');
    const registryTools = vm.runInContext('ToolRegistry.tools', regCtx);
    const registrySlugs = new Set(registryTools.map(t => t.slug));
    assert.equal(registrySlugs.size, 58);

    const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const sitemap = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
    const indexFavSlugs = new Set([...indexHtml.matchAll(/data-slug="([^"]+)"/g)].map(m => m[1]));

    for (const page of pages) {
        const slug = page.replace(/\.html$/, '');
        assert.ok(fs.existsSync(path.join(ROOT, `assets/js/tools/${slug}.js`)), `Missing tool script for ${slug}`);
        assert.ok(registrySlugs.has(slug), `Missing ${slug} in assets/js/registry.js`);
        assert.ok(indexFavSlugs.has(slug), `Missing ${slug} favorite button in index.html`);
        assert.ok(sitemap.includes(`pages/${page}`), `Missing pages/${page} in sitemap.xml`);

        const html = fs.readFileSync(path.join(ROOT, `pages/${page}`), 'utf8');
        assert.ok(html.includes('../assets/js/registry.js'), `pages/${page} missing registry.js script`);
        assert.ok(html.includes('manifest.webmanifest'), `pages/${page} missing PWA manifest link`);

        const js = fs.readFileSync(path.join(ROOT, `assets/js/tools/${slug}.js`), 'utf8');
        const ids = [...js.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map(m => m[1]);
        for (const id of ids) {
            assert.ok(
                html.includes(`id="${id}"`) || html.includes(`id='${id}'`),
                `pages/${page} is missing id="${id}" referenced by assets/js/tools/${slug}.js`
            );
        }
    }
});

test('PWA manifest and SEO files are valid', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
    assert.equal(manifest.short_name, 'Utilify');
    assert.equal(manifest.display, 'standalone');
    assert.ok(fs.existsSync(path.join(ROOT, 'robots.txt')));
    assert.ok(fs.existsSync(path.join(ROOT, 'sitemap.xml')));
});

test('HTML pages meet accessibility and structural invariants', () => {
    const htmlFiles = [
        'index.html',
        ...fs.readdirSync(path.join(ROOT, 'pages')).filter(f => f.endsWith('.html')).map(f => `pages/${f}`)
    ];

    for (const file of htmlFiles) {
        const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
        assert.ok(html.includes('class="skip-link"'), `${file} missing skip-link`);
        assert.ok(html.includes('<main id="main-content"'), `${file} missing <main id="main-content">`);
        assert.ok(html.includes('name="theme-color"'), `${file} missing theme-color meta`);
        assert.ok(html.includes('aria-label="Search tools"'), `${file} missing aria-label="Search tools"`);
        assert.ok(html.includes('aria-modal="true"'), `${file} missing aria-modal="true"`);
        assert.ok(html.includes('aria-label="Command palette"'), `${file} missing aria-label="Command palette"`);
        assert.ok(!/<a\b[^>]*>(?:(?!<\/a>)[\s\S])*?<button\b/.test(html), `${file} nests <button> inside <a>`);
    }
});

test('zero emoji in HTML and JS interface files', () => {
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    const files = [
        'index.html',
        ...fs.readdirSync(path.join(ROOT, 'pages')).filter(f => f.endsWith('.html')).map(f => `pages/${f}`),
        ...fs.readdirSync(path.join(ROOT, 'assets/js')).filter(f => f.endsWith('.js')).map(f => `assets/js/${f}`),
        ...fs.readdirSync(path.join(ROOT, 'assets/js/tools')).filter(f => f.endsWith('.js')).map(f => `assets/js/tools/${f}`)
    ];
    for (const file of files) {
        const content = fs.readFileSync(path.join(ROOT, file), 'utf8');
        assert.ok(!emojiRe.test(content), `${file} contains emoji character`);
    }
});

test('CSS files avoid transition: all and define semantic editorial & responsive tokens', () => {
    for (const css of fs.readdirSync(path.join(ROOT, 'assets/css')).filter(f => f.endsWith('.css'))) {
        const content = fs.readFileSync(path.join(ROOT, `assets/css/${css}`), 'utf8');
        assert.ok(!/transition\s*:\s*all\b/.test(content), `assets/css/${css} contains transition: all`);
    }
    const globalCss = fs.readFileSync(path.join(ROOT, 'assets/css/global.css'), 'utf8');
    assert.ok(globalCss.includes('--signal:'));
    assert.ok(globalCss.includes('--paper:'));
    assert.ok(globalCss.includes('--ink:'));
    assert.ok(globalCss.includes('--max-width: 1800px'));
    assert.ok(globalCss.includes("'Space Grotesk'"));
    assert.ok(globalCss.includes("'Instrument Serif'"));
    assert.ok(globalCss.includes("'IBM Plex Mono'"));
    assert.ok(globalCss.includes('--shadow-surface:'));
    assert.ok(globalCss.includes('--shadow-inset:'));

    const componentsCss = fs.readFileSync(path.join(ROOT, 'assets/css/components.css'), 'utf8');
    assert.ok(componentsCss.includes('@container (min-width: 920px)'));
    assert.ok(componentsCss.includes('@container (min-width: 1360px)'));
    assert.ok(componentsCss.includes('@media (pointer: coarse)'));
    assert.ok(componentsCss.includes('max-height: min(76dvh'));
    assert.ok(!componentsCss.includes('.publication-bar'));
});

test('timezone-converter parses wall-clock time in source timezone (DST-aware)', () => {
    const ctx = loadToolContext('assets/js/tools/timezone-converter.js');
    const summer = ctx.parseDateTimeInTimeZone('2026-06-15T12:00', 'America/New_York');
    assert.equal(summer.toISOString(), '2026-06-15T16:00:00.000Z');
    const winter = ctx.parseDateTimeInTimeZone('2026-01-15T12:00', 'America/New_York');
    assert.equal(winter.toISOString(), '2026-01-15T17:00:00.000Z');
});

test('qr-generator encodes real QR matrices with finder patterns and dark module', () => {
    const ctx = loadToolContext('assets/js/tools/qr-generator.js');
    const QREncoder = vm.runInContext('QREncoder', ctx);
    const qr = QREncoder.encode('https://utilify.dev');
    assert.ok(qr.size >= 21 && (qr.size - 17) % 4 === 0);
    assert.equal(qr.modules[3][3], 1);
    assert.equal(qr.modules[0][0], 1);
    assert.equal(qr.modules[qr.size - 8][8], 1);
    assert.throws(() => QREncoder.encode('a'.repeat(300)), /too long/i);
});

test('markdown-preview blocks XSS and renders ordered lists and code properly', () => {
    const ctx = loadToolContext('assets/js/tools/markdown-preview.js');
    const xss = ctx.parseMarkdown('<script>alert(1)</script> [bad](javascript:alert(1))');
    assert.ok(!xss.includes('<script>'));
    assert.ok(!xss.includes('javascript:'));
    const list = ctx.parseMarkdown('1. First\n2. Second');
    assert.ok(list.includes('<ol><li>First</li><li>Second</li></ol>'));
    const code = ctx.parseMarkdown('Use `*not italic*` here');
    assert.ok(code.includes('<code>*not italic*</code>'));
    assert.ok(!code.includes('<em>'));
});

test('regex-tester escapes HTML and handles zero-length matches without hanging', () => {
    const ctx = loadToolContext('assets/js/tools/regex-tester.js');
    assert.equal(ctx.escapeRegexHtml('<b>"a&b"</b>'), '&lt;b&gt;&quot;a&amp;b&quot;&lt;/b&gt;');
    const matches = ctx.findRegexMatches('a*', 'g', 'bbb');
    assert.ok(matches.length > 0 && matches.length <= 10);
});

test('jwt-decoder decodes unpadded UTF-8 Base64url', () => {
    const ctx = loadToolContext('assets/js/tools/jwt-decoder.js');
    const payload = JSON.stringify({ name: 'Café ⚡' });
    const b64url = Buffer.from(payload, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    assert.equal(ctx.decodeBase64Url(b64url), payload);
});

test('hash-generator MD5 matches RFC 1321 test vectors', () => {
    const ctx = loadToolContext('assets/js/tools/hash-generator.js');
    assert.equal(ctx.md5(''), 'd41d8cd98f00b204e9800998ecf8427e');
    assert.equal(ctx.md5('hello'), '5d41402abc4b2a76b9719d911017c592');
});

test('contrast-checker validates hex and computes exact black/white ratio', () => {
    const ctx = loadToolContext('assets/js/tools/contrast-checker.js');
    assert.equal(ctx.isValidHex('#f'), false);
    assert.equal(ctx.isValidHex('#1234'), false);
    assert.equal(ctx.isValidHex('#fff'), true);
    assert.equal(ctx.computeContrastRatio('#000000', '#ffffff').toFixed(2), '21.00');
});

test('timestamp-converter handles negative seconds, ms, and invalid strings', () => {
    const ctx = loadToolContext('assets/js/tools/timestamp-converter.js');
    assert.equal(ctx.parseUnixTimestamp('-1000000000').getUTCFullYear(), 1938);
    assert.equal(ctx.parseUnixTimestamp('1700000000000').getUTCFullYear(), 2023);
    assert.ok(isNaN(ctx.parseUnixTimestamp('123abc').getTime()));
});

test('case-converter and text-analyzer handle edge cases', () => {
    const caseCtx = loadToolContext('assets/js/tools/case-converter.js');
    assert.equal(caseCtx.toCamelCase('_foo_bar!'), 'fooBar');
    assert.equal(caseCtx.toSnakeCase('myURLParser'), 'my_url_parser');
    assert.equal(caseCtx.toKebabCase('hello_world'), 'hello-world');

    const textCtx = loadToolContext('assets/js/tools/text-analyzer.js');
    assert.equal(textCtx.countSentences('Hello world'), 1);
    assert.equal(textCtx.countSentences('One. Two! Three?'), 3);
    assert.equal(textCtx.countSentences('   '), 0);
});

test('uuid-generator produces RFC 4122 v4 UUIDs', () => {
    const ctx = loadToolContext('assets/js/tools/uuid-generator.js');
    assert.match(ctx.generateUuidV4(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test('Phase 4: json-diff detects added, removed, and changed paths', () => {
    const ctx = loadToolContext('assets/js/tools/json-diff.js');
    const diff = ctx.diffJsonValues({ a: 1, b: 2 }, { a: 1, b: 3, c: 4 });
    assert.equal(diff.length, 2);
    assert.deepEqual(Array.from(diff, d => `${d.type}:${d.path}`), ['changed:$.b', 'added:$.c']);
});

test('Phase 4: json-to-ts infers TypeScript interfaces and arrays', () => {
    const ctx = loadToolContext('assets/js/tools/json-to-ts.js');
    const ts = ctx.jsonToTypeScript({ id: 1, user: { name: 'Ada' }, tags: ['a', 'b'] }, 'Response');
    assert.ok(ts.includes('export interface Response'));
    assert.ok(ts.includes('export interface User'));
    assert.ok(ts.includes('tags: string[];'));
});

test('Phase 4: text-diff computes line-by-line additions and removals', () => {
    const ctx = loadToolContext('assets/js/tools/text-diff.js');
    const lines = ctx.diffLines('alpha\nbeta\ngamma', 'alpha\nbeta2\ngamma\ndelta');
    assert.equal(lines.filter(l => l.type === 'removed').length, 1);
    assert.equal(lines.filter(l => l.type === 'added').length, 2);
});

test('Phase 4: css-clamp computes valid clamp() expression', () => {
    const ctx = loadToolContext('assets/js/tools/css-clamp.js');
    const expr = ctx.computeCssClamp(16, 32, 400, 1200);
    assert.match(expr, /^clamp\(1rem, .+vw, 2rem\)$/);
    assert.throws(() => ctx.computeCssClamp(16, 32, 1200, 400));
});

test('Phase 4: cron-parser explains schedule and returns 5 next runs', () => {
    const ctx = loadToolContext('assets/js/tools/cron-parser.js');
    const res = ctx.getNextCronRuns('*/15 9-17 * * 1-5', 5, new Date('2026-12-18T09:00:00'));
    assert.equal(res.runs.length, 5);
    assert.ok(res.summary.toLowerCase().includes('every 15 minutes'));
    assert.throws(() => ctx.getNextCronRuns('invalid cron'));
});

test('unit-converter converts Length, Weight, and Temperature accurately with formula', () => {
    const ctx = loadToolContext('assets/js/tools/unit-converter.js');
    assert.equal(ctx.convertUnit(1000, 'Length', 'Meters', 'Kilometers'), 1);
    assert.equal(ctx.convertUnit(0, 'Temperature', 'Celsius', 'Fahrenheit'), 32);
    assert.equal(ctx.convertUnit(100, 'Temperature', 'Celsius', 'Kelvin'), 373.15);
    assert.equal(ctx.getConversionFormula('Temperature', 'Celsius', 'Fahrenheit'), '°F = (°C × 9/5) + 32');
});

test('Phase 5: workflows runs chained local transforms and skips disabled steps', () => {
    const ctx = loadToolContext('assets/js/tools/workflows.js');
    const res = ctx.runWorkflowPipeline('  Hello   World!  ', [
        { op: 'trim', enabled: true },
        { op: 'uppercase', enabled: false },
        { op: 'slugify', enabled: true }
    ]);
    assert.equal(res.output, 'hello-world');
    assert.throws(() => ctx.runWorkflowPipeline('{bad', [{ op: 'jsonFormat', enabled: true }]), /Step 1/);
});

test('Media suite: image-compressor, social-resizer, and media-compressor WAV encoder work accurately', () => {
    const imgCtx = loadToolContext('assets/js/tools/image-compressor.js');
    const dims = imgCtx.computeTargetDimensions(4000, 2000, 1000);
    assert.equal(dims.width, 1000);
    assert.equal(dims.height, 500);
    assert.equal(imgCtx.buildOutputFilename('IMG_001.JPG', 'image/webp'), 'IMG_001-compressed.webp');

    const resCtx = loadToolContext('assets/js/tools/social-resizer.js');
    const cover = resCtx.computeFitRect(1600, 900, 1080, 1080, 'cover');
    assert.equal(cover.height, 1080);
    assert.ok(cover.width > 1080);

    const medCtx = loadToolContext('assets/js/tools/media-compressor.js');
    const wav = medCtx.encodePcm16Wav([new Float32Array([0, 0.5, -0.5, 1])], 16000);
    assert.equal(wav.length, 44 + 8);
    assert.equal(Buffer.from(wav.slice(0, 4)).toString('ascii'), 'RIFF');
    assert.equal(Buffer.from(wav.slice(8, 12)).toString('ascii'), 'WAVE');
});

test('Media suite: file-compressor builds and parses valid ZIP archives with sanitized paths', async () => {
    const ctx = loadToolContext('assets/js/tools/file-compressor.js');
    assert.equal(ctx.sanitizeZipEntryName('../../etc/passwd'), 'etc/passwd');
    const payload = new TextEncoder().encode('Utilify local archive test payload!');
    const zipBytes = await ctx.buildZipArchive([{ name: '../notes/hello.txt', data: payload }]);
    const entries = ctx.parseZipDirectory(zipBytes);
    assert.equal(entries.length, 1);
    assert.equal(entries[0].name, 'notes/hello.txt');
    assert.equal(entries[0].uncompSize, payload.length);
});

test('Social privacy suite: metadata-scrubber inspects binary PNG/JPEG chunks & cloaks pixels', () => {
    const ctx = loadToolContext('assets/js/tools/metadata-scrubber.js');
    // Synthetic PNG containing an AI parameters tEXt chunk
    const txt = Buffer.from('parameters\0masterpiece, steps: 25');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(txt.length, 0);
    const fakePng = new Uint8Array(Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
        lenBuf, Buffer.from('tEXt'), txt, Buffer.alloc(4)
    ]));
    const findings = ctx.inspectImageMetadata(fakePng);
    assert.equal(findings.length, 1);
    assert.ok(findings[0].type.includes('AI Generation Data'));

    const rgba = new Uint8Array(8 * 4);
    for (let i = 0; i < rgba.length; i += 4) { rgba[i] = 120; rgba[i + 1] = 120; rgba[i + 2] = 120; rgba[i + 3] = 255; }
    ctx.applyPerceptualCloak(rgba, 4, 2, 8);
    assert.ok(rgba.some((v, idx) => idx % 4 !== 3 && v !== 120));
});

test('Social privacy suite: social-cleaner strips trackers and unwraps redirects while keeping YouTube timestamps', () => {
    const ctx = loadToolContext('assets/js/tools/social-cleaner.js');
    const ig = ctx.cleanSingleUrl('https://www.instagram.com/p/abc/?igsh=123&utm_source=ig_web');
    assert.equal(ig.cleaned, 'https://www.instagram.com/p/abc/');
    assert.equal(ig.removed.length, 2);

    const yt = ctx.cleanSingleUrl('https://youtu.be/xyz?si=secret&t=95');
    assert.equal(yt.cleaned, 'https://youtu.be/xyz?t=95');
    assert.equal(yt.removed.length, 1);

    const fb = ctx.cleanSingleUrl('https://l.facebook.com/l.php?u=https%3A%2F%2Fexample.com%2Fpost%3Ffbclid%3D999');
    assert.equal(fb.cleaned, 'https://example.com/post');
    assert.equal(fb.unwrapped, true);
});

test('Wave 2 suite: images-to-pdf, svg-optimizer, secret-redactor, local-encryptor, csv-converter, image-redactor', async () => {
    // Images to PDF binary structure
    const pdfCtx = loadToolContext('assets/js/tools/images-to-pdf.js');
    const fakeJpeg = new Uint8Array([0xFF, 0xD8, 0xFF, 0xD9]);
    const pdfBytes = pdfCtx.buildPdfFromJpegs([{
        imgWidth: 100, imgHeight: 100, jpegBytes: fakeJpeg,
        pageW: 595, pageH: 842, drawW: 400, drawH: 400, drawX: 97, drawY: 221
    }]);
    const pdfText = Buffer.from(pdfBytes).toString('latin1');
    assert.ok(pdfText.startsWith('%PDF-1.4'));
    assert.ok(pdfText.includes('/Type /Catalog'));
    assert.ok(pdfText.includes('%%EOF'));

    // SVG Optimizer strips scripts, handlers, metadata, and comments
    const svgCtx = loadToolContext('assets/js/tools/svg-optimizer.js');
    const cleanSvg = svgCtx.optimizeSvgMarkup('<?xml version="1.0"?><!-- hi --><svg onload="alert(1)"><metadata>x</metadata><script>evil()</script><circle r="5"/></svg>');
    assert.ok(!cleanSvg.includes('<script>'));
    assert.ok(!cleanSvg.includes('onload'));
    assert.ok(!cleanSvg.includes('<metadata>'));
    assert.ok(cleanSvg.includes('<circle r="5"/>'));

    // Secret & PII Redactor
    const piiCtx = loadToolContext('assets/js/tools/secret-redactor.js');
    const sample = 'mail: a@b.co ip: 10.0.0.1 key: sk-1234567890abcdefghijklmnop notcard: 1234567890123456';
    const red = piiCtx.redactSensitiveText(sample);
    assert.ok(red.output.includes('[REDACTED_EMAIL]'));
    assert.ok(red.output.includes('[REDACTED_IP]'));
    assert.ok(red.output.includes('[REDACTED_API_KEY]'));
    assert.ok(red.output.includes('1234567890123456')); // fails Luhn -> preserved

    // Local Encryptor AES-256-GCM round-trip + wrong passphrase rejection
    const encCtx = loadToolContext('assets/js/tools/local-encryptor.js');
    const secret = new TextEncoder().encode('Utilify top secret payload');
    const cipher = await encCtx.encryptBytesAesGcm(secret, 'correct-horse-battery');
    const plain = await encCtx.decryptBytesAesGcm(cipher, 'correct-horse-battery');
    assert.equal(new TextDecoder().decode(plain), 'Utilify top secret payload');
    await assert.rejects(() => encCtx.decryptBytesAesGcm(cipher, 'wrong-password'), /Decryption failed/);

    // CSV Converter (RFC 4180 quotes + JSON + Markdown)
    const csvCtx = loadToolContext('assets/js/tools/csv-converter.js');
    const matrix = csvCtx.parseCsvMatrix('name,note\n"Ada","Hello, ""World"""');
    const objs = csvCtx.csvToJsonObjects(matrix);
    assert.equal(objs[0].name, 'Ada');
    assert.equal(objs[0].note, 'Hello, "World"');
    const md = csvCtx.csvToMarkdownTable(matrix);
    assert.ok(md.includes('| name | note |'));

    // Screenshot Redactor rect normalization
    const redImgCtx = loadToolContext('assets/js/tools/image-redactor.js');
    const rect = redImgCtx.normalizeRedactionRect(120, 80, 20, 10, 100, 100);
    assert.equal(rect.x, 20);
    assert.equal(rect.w, 80);
});

test('Wave 3 Creator & Publishing suite: screenshot-frame, favicon-generator ICO, og-preview escaping', () => {
    // Screenshot Studio aspect framing (1120x652 expands width to 1159 for exact 16:9)
    const sfCtx = loadToolContext('assets/js/tools/screenshot-frame.js');
    const framed = sfCtx.computeFrameCanvasSize(1000, 500, 60, 32, '16:9');
    assert.equal(framed.width, 1159);
    assert.equal(framed.height, 652);

    // Binary ICO container writer
    const favCtx = loadToolContext('assets/js/tools/favicon-generator.js');
    const fakePng = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
    const ico = favCtx.buildIcoFromPngs([{ size: 16, pngBytes: fakePng }, { size: 32, pngBytes: fakePng }]);
    const view = new DataView(ico.buffer);
    assert.equal(view.getUint16(0, true), 0); // reserved
    assert.equal(view.getUint16(2, true), 1); // type = ICO
    assert.equal(view.getUint16(4, true), 2); // 2 images
    assert.equal(view.getUint8(6), 16);
    assert.equal(view.getUint8(22), 32);
    assert.equal(ico.length, 6 + 32 + fakePng.length * 2);

    // Open Graph attribute escaping (prevents XSS / broken meta attributes)
    const ogCtx = loadToolContext('assets/js/tools/og-preview.js');
    const tags = ogCtx.buildOpenGraphTags({
        title: 'Hello "World" & <script>',
        description: 'Fast & clean',
        url: 'https://utilify.example.com/',
        imageUrl: 'https://utilify.example.com/og.png'
    });
    assert.ok(tags.includes('&quot;World&quot; &amp; &lt;script&gt;'));
    assert.ok(!tags.includes('<script>'));
});

test('Wave 3 Developer & Sysadmin suite: curl-converter, yaml-json, totp-generator (RFC 6238), chmod-calculator', async () => {
    // cURL to fetch + secret redaction
    const curlCtx = loadToolContext('assets/js/tools/curl-converter.js');
    const parsed = curlCtx.parseCurlCommand(`curl -X POST 'https://api.example.com/v1?api_key=sk_secret&page=2' -H 'Authorization: Bearer tok_123' -d '{"ok":true}'`);
    assert.equal(parsed.method, 'POST');
    const redacted = curlCtx.generateFetchCode(parsed, true);
    assert.equal(redacted.redactedCount, 2);
    assert.ok(redacted.code.includes('Bearer <REDACTED>'));
    assert.ok(!redacted.code.includes('tok_123'));
    assert.ok(!redacted.code.includes('sk_secret'));

    // YAML <-> JSON bidirectional round-trip + line-numbered tab error
    const yjCtx = loadToolContext('assets/js/tools/yaml-json.js');
    const obj = yjCtx.parseSimpleYaml('name: utilify\nversion: 5\nenabled: true\ntags:\n  - fast\n  - local\nmeta:\n  owner: studio');
    assert.equal(obj.name, 'utilify');
    assert.equal(obj.version, 5);
    assert.equal(obj.enabled, true);
    assert.deepEqual(Array.from(obj.tags), ['fast', 'local']);
    assert.equal(obj.meta.owner, 'studio');
    const backYaml = yjCtx.toSimpleYaml(obj, 2);
    assert.deepEqual(yjCtx.parseSimpleYaml(backYaml), obj);
    assert.throws(() => yjCtx.parseSimpleYaml('\tbad: indent'), /Line 1/);

    // RFC 6238 TOTP official SHA-1 test vector ("12345678901234567890" at T=59s -> 94287082)
    const totpCtx = loadToolContext('assets/js/tools/totp-generator.js');
    const code = await totpCtx.generateTotp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', 59, 8, 30, 'SHA-1');
    assert.equal(code, '94287082');

    // Unix Chmod octal <-> symbolic
    const chCtx = loadToolContext('assets/js/tools/chmod-calculator.js');
    const bits755 = chCtx.bitsFromOctal('755');
    assert.deepEqual({ ...chCtx.chmodFromBits(bits755) }, { octal: '755', symbolic: 'rwxr-xr-x' });
    const bits600 = chCtx.bitsFromOctal('600');
    assert.deepEqual({ ...chCtx.chmodFromBits(bits600) }, { octal: '600', symbolic: 'rw-------' });
    assert.equal(chCtx.bitsFromOctal('999'), null);
});

test('Platform upgrades: URL-hash share state round-trips UTF-8 JSON cleanly', () => {
    const appCtx = loadToolContext('assets/js/app.js');
    const App = vm.runInContext('App', appCtx);
    const payload = { minSize: '16', maxSize: '48', label: 'Café — editorial' };
    const encoded = App.encodeHashState(payload);
    assert.match(encoded, /^[A-Za-z0-9_-]+$/);
    const decoded = App.decodeHashState(`#state=${encoded}`);
    assert.deepEqual({ ...decoded }, payload);
    assert.equal(App.decodeHashState('#state=!!!invalid!!!'), null);
});

test('Editorial LayeredText tokenizer preserves exact text and whitespace boundaries', () => {
    const ctx = loadToolContext('assets/js/layered-text.js');
    const LayeredText = vm.runInContext('LayeredText', ctx);
    const tokens = LayeredText.tokenizeLayeredWords('build, write,');
    assert.equal(tokens.map(t => t.text).join(''), 'build, write,');
    assert.equal(tokens.filter(t => !t.isSpace).length, 2);
    assert.equal(tokens.filter(t => t.isSpace).length, 1);
});

test('Wave 4 Developer & Text suite: env-diff, cidr-calculator, sql-formatter, escape-workbench', () => {
    // .env diff & sanitizer
    const envCtx = loadToolContext('assets/js/tools/env-diff.js');
    const mapA = envCtx.parseEnvText('PORT=3000\nAPI_KEY=sk_secret\nONLY_A=1');
    const mapB = envCtx.parseEnvText('PORT=8080\nAPI_KEY=sk_secret\nONLY_B=2');
    const diff = envCtx.diffEnvMaps(mapA, mapB);
    assert.equal(diff.find(r => r.key === 'ONLY_A').status, 'missing-in-b');
    assert.equal(diff.find(r => r.key === 'ONLY_B').status, 'only-in-b');
    assert.equal(diff.find(r => r.key === 'PORT').status, 'changed');
    const example = envCtx.toEnvExample('PORT=3000\nAPI_KEY=sk_secret');
    assert.ok(example.includes('PORT=3000'));
    assert.ok(example.includes('API_KEY='));
    assert.ok(!example.includes('sk_secret'));

    // CIDR subnet calculator + splitter
    const cidrCtx = loadToolContext('assets/js/tools/cidr-calculator.js');
    const sub = cidrCtx.parseCidr('192.168.1.42/24');
    assert.equal(sub.network, '192.168.1.0');
    assert.equal(sub.broadcast, '192.168.1.255');
    assert.equal(sub.usableHosts, 254);
    assert.equal(sub.netmask, '255.255.255.0');
    const splits = cidrCtx.splitCidrSubnets(sub, 4);
    assert.equal(splits.length, 4);
    assert.equal(splits[1].cidr, '192.168.1.64/26');

    // SQL formatter & minifier preserving strings and comments
    const sqlCtx = loadToolContext('assets/js/tools/sql-formatter.js');
    const fmt = sqlCtx.formatSql("select id, 'from where' from users where active = true and role = 'admin';");
    assert.ok(fmt.includes('SELECT\n'));
    assert.ok(fmt.includes("'from where'"));
    assert.ok(fmt.includes('\nFROM users'));
    const mini = sqlCtx.minifySql('-- comment\nSELECT  a,  b  FROM  t;');
    assert.equal(mini, 'SELECT a, b FROM t;');

    // Escape & unescape workbench
    const escCtx = loadToolContext('assets/js/tools/escape-workbench.js');
    assert.equal(escCtx.unescapeHtmlEntities(escCtx.escapeHtmlEntities('<a href="x">&</a>')), '<a href="x">&</a>');
    assert.equal(escCtx.unescapeJsonString(escCtx.escapeJsonString('line1\n"quoted"')), 'line1\n"quoted"');
    assert.equal(escCtx.escapeRegexLiteral('a.b+c?'), 'a\\.b\\+c\\?');
    assert.equal(escCtx.fromUnicodeEscapes(escCtx.toUnicodeEscapes('Café — ok')), 'Café — ok');
});

test('Wave 4 Design, Crypto & Media suite: color-extractor, jwt-signer (Web Crypto HS256), screen-recorder, pdf-splitter', async () => {
    // Image color extractor quantization
    const ceCtx = loadToolContext('assets/js/tools/color-extractor.js');
    const rgba = new Uint8Array([
        200, 50, 35, 255, 200, 50, 35, 255, 200, 50, 35, 255,
        20, 20, 19, 255, 20, 20, 19, 255,
        246, 244, 239, 255
    ]);
    const pal = ceCtx.extractDominantColors(rgba, 3);
    assert.equal(pal.length, 3);
    assert.equal(pal[0].hex, '#C83223');

    // JWT Signer & HS256 cryptographic verification
    const jwtCtx = loadToolContext('assets/js/tools/jwt-signer.js');
    const token = await jwtCtx.signJwtHmac({ sub: '42', role: 'admin' }, 'super-secret-key', 'HS256');
    assert.equal(token.split('.').length, 3);
    const ok = await jwtCtx.verifyJwtHmac(token, 'super-secret-key');
    assert.equal(ok.valid, true);
    const bad = await jwtCtx.verifyJwtHmac(token, 'wrong-secret');
    assert.equal(bad.valid, false);

    // Screen recorder timer formatting
    const recCtx = loadToolContext('assets/js/tools/screen-recorder.js');
    assert.equal(recCtx.formatRecordingDuration(125), '02:05');

    // PDF splitter round-trip on a 2-page PDF produced by images-to-pdf
    const imgPdfCtx = loadToolContext('assets/js/tools/images-to-pdf.js');
    const fakeJpeg = new Uint8Array([0xFF, 0xD8, 0xFF, 0xD9]);
    const twoPagePdf = imgPdfCtx.buildPdfFromJpegs([
        { imgWidth: 100, imgHeight: 100, jpegBytes: fakeJpeg, pageW: 595, pageH: 842, drawW: 400, drawH: 400, drawX: 97, drawY: 221 },
        { imgWidth: 120, imgHeight: 80, jpegBytes: fakeJpeg, pageW: 595, pageH: 842, drawW: 400, drawH: 266, drawX: 97, drawY: 288 }
    ]);
    const pdfCtx = loadToolContext('assets/js/tools/pdf-splitter.js');
    assert.deepEqual(Array.from(pdfCtx.parsePageRangeSpec('2, 1', 2)), [2, 1]);
    const parsed = pdfCtx.parsePdfObjects(twoPagePdf);
    assert.equal(parsed.pages.length, 2);
    const onePage = pdfCtx.extractPdfPages(twoPagePdf, [2]);
    const reParsed = pdfCtx.parsePdfObjects(onePage);
    assert.equal(reParsed.pages.length, 1);
});
