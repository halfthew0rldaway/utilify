const TRACKING_PARAMS = {
    utm_source: 'Analytics (UTM)', utm_medium: 'Analytics (UTM)', utm_campaign: 'Analytics (UTM)',
    utm_term: 'Analytics (UTM)', utm_content: 'Analytics (UTM)', utm_id: 'Analytics (UTM)',
    fbclid: 'Meta / Facebook', igsh: 'Instagram Share ID', igshid: 'Instagram Share ID',
    gclid: 'Google Ads', dclid: 'DoubleClick', gbraid: 'Google Ads', wbraid: 'Google Ads',
    msclkid: 'Microsoft Ads', yclid: 'Yandex',
    si: 'YouTube / Spotify Share ID', feature: 'YouTube Share', pp: 'YouTube',
    ref_src: 'X / Twitter', ref_url: 'X / Twitter', s: 'X / Twitter Share', t: 'X / Twitter Session',
    tt_from: 'TikTok', is_from_webapp: 'TikTok', sender_device: 'TikTok', is_copy_url: 'TikTok',
    _r: 'TikTok', _t: 'TikTok', u_code: 'TikTok User ID', checksum: 'TikTok',
    rdt_cid: 'Reddit', share_id: 'Reddit Share ID', context: 'Reddit',
    mc_cid: 'Mailchimp', mc_eid: 'Mailchimp', _hsenc: 'HubSpot', _hsmi: 'HubSpot',
    vero_id: 'Vero', spm: 'Alibaba / AliExpress', scid: 'Tracking', trk: 'LinkedIn', lipi: 'LinkedIn'
};

function cleanSingleUrl(rawUrl) {
    let url;
    try {
        url = new URL(rawUrl);
    } catch {
        return { cleaned: rawUrl, removed: [], unwrapped: false };
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        return { cleaned: rawUrl, removed: [], unwrapped: false };
    }

    const removed = [];
    let unwrapped = false;

    // Unwrap common social / search outbound redirect wrappers
    const host = url.hostname.toLowerCase();
    const redirectParam =
        (host === 'l.facebook.com' || host === 'lm.facebook.com' || host === 'l.instagram.com') ? 'u'
            : (host === 'www.google.com' && url.pathname === '/url') ? 'q'
                : (host === 'out.reddit.com') ? 'url'
                    : null;

    if (redirectParam && url.searchParams.has(redirectParam)) {
        const inner = url.searchParams.get(redirectParam);
        try {
            const target = new URL(inner);
            if (target.protocol === 'http:' || target.protocol === 'https:') {
                removed.push({ key: `${host} redirect`, source: 'Redirect wrapper' });
                url = target;
                unwrapped = true;
            }
        } catch { /* ignore invalid inner URL */ }
    }

    const finalHost = url.hostname.toLowerCase();
    const isX = finalHost === 'x.com' || finalHost === 'twitter.com' || finalHost.endsWith('.twitter.com');
    const isYouTube = finalHost.includes('youtube.com') || finalHost === 'youtu.be';

    for (const key of [...url.searchParams.keys()]) {
        const lk = key.toLowerCase();
        // Preserve YouTube timestamp `t` (only strip `t` on X/Twitter!)
        if (lk === 't' && isYouTube) continue;
        if ((lk === 's' || lk === 't') && !isX) continue;
        if (lk.startsWith('utm_') || Object.prototype.hasOwnProperty.call(TRACKING_PARAMS, lk)) {
            removed.push({ key, source: TRACKING_PARAMS[lk] || 'Analytics (UTM)' });
            url.searchParams.delete(key);
        }
    }

    return { cleaned: url.toString(), removed, unwrapped };
}

function cleanTextLinks(text) {
    const urlRegex = /https?:\/\/[^\s<>"')\]]+/g;
    const reports = [];
    let totalRemoved = 0;

    const cleanedText = String(text || '').replace(urlRegex, (match) => {
        // Trim trailing sentence punctuation cleanly
        const punctMatch = match.match(/[.,;!?]+$/);
        const core = punctMatch ? match.slice(0, -punctMatch[0].length) : match;
        const suffix = punctMatch ? punctMatch[0] : '';
        const res = cleanSingleUrl(core);
        totalRemoved += res.removed.length;
        reports.push({ original: core, cleaned: res.cleaned, removed: res.removed });
        return res.cleaned + suffix;
    });

    return { cleanedText, reports, totalRemoved };
}

document.addEventListener('DOMContentLoaded', () => {
    const inputEl = document.getElementById('clean-input');
    const outputEl = document.getElementById('clean-output');
    const statsEl = document.getElementById('clean-stats');
    const auditEl = document.getElementById('clean-audit');
    const runBtn = document.getElementById('clean-run-btn');
    const exampleBtn = document.getElementById('clean-example-btn');
    const clearBtn = document.getElementById('clean-clear-btn');
    const copyBtn = document.getElementById('clean-copy-btn');

    function run() {
        const res = cleanTextLinks(inputEl.value);
        outputEl.value = res.cleanedText;
        statsEl.textContent = `${res.totalRemoved} ${res.totalRemoved === 1 ? 'tracker' : 'trackers'} removed`;
        auditEl.textContent = '';

        if (!res.reports.length) {
            auditEl.textContent = 'Paste any social media URL above to see every stripped tracking parameter.';
            return;
        }

        res.reports.forEach(rep => {
            const row = document.createElement('div');
            row.style.cssText = 'padding:10px 0;border-bottom:1px solid var(--color-border);';
            const cleanLine = document.createElement('div');
            cleanLine.className = 'mono text-xs';
            cleanLine.style.wordBreak = 'break-all';
            cleanLine.textContent = rep.cleaned;

            const tags = document.createElement('div');
            tags.className = 'text-xs text-secondary mt-xs';
            tags.textContent = rep.removed.length
                ? `Removed: ${rep.removed.map(r => `${r.key} (${r.source})`).join(', ')}`
                : 'Already clean — no known tracking parameters found.';
            row.append(cleanLine, tags);
            auditEl.appendChild(row);
        });
    }

    inputEl.addEventListener('input', run);
    runBtn.addEventListener('click', run);
    exampleBtn.addEventListener('click', () => {
        inputEl.value = [
            'https://www.instagram.com/p/C8example/?igsh=MzRlODBiNWFlZA==&utm_source=ig_web_copy_link',
            'https://youtu.be/dQw4w9WgXcQ?si=AbCdEf123456&t=42',
            'https://x.com/user/status/1234567890?s=20&t=abc123XYZ&ref_src=twsrc',
            'https://l.facebook.com/l.php?u=https%3A%2F%2Fexample.com%2Farticle%3Ffbclid%3DIwAR123%26utm_campaign%3Dspring'
        ].join('\n');
        run();
    });
    clearBtn.addEventListener('click', () => {
        inputEl.value = '';
        run();
    });
    copyBtn.addEventListener('click', () => {
        if (!outputEl.value) { Toast.show('Nothing to copy'); return; }
        App.copyText(outputEl.value, 'Cleaned links copied', copyBtn);
    });
});
