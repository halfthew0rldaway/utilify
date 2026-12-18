function escapeAttr(val) {
    return String(val || '')
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function buildOpenGraphTags({ title, description, url, imageUrl }) {
    const t = escapeAttr(title.trim());
    const d = escapeAttr(description.trim());
    const u = escapeAttr(url.trim());
    const img = escapeAttr(imageUrl.trim());
    return [
        `<meta property="og:type" content="website">`,
        `<meta property="og:title" content="${t}">`,
        `<meta property="og:description" content="${d}">`,
        u ? `<meta property="og:url" content="${u}">` : '',
        img ? `<meta property="og:image" content="${img}">` : '',
        `<meta name="twitter:card" content="summary_large_image">`,
        `<meta name="twitter:title" content="${t}">`,
        `<meta name="twitter:description" content="${d}">`,
        img ? `<meta name="twitter:image" content="${img}">` : ''
    ].filter(Boolean).join('\n');
}

document.addEventListener('DOMContentLoaded', () => {
    const titleEl = document.getElementById('og-title');
    const descEl = document.getElementById('og-desc');
    const urlEl = document.getElementById('og-url');
    const imgUrlEl = document.getElementById('og-image-url');
    const imgFileEl = document.getElementById('og-image-file');
    const titleLen = document.getElementById('og-title-len');
    const descLen = document.getElementById('og-desc-len');
    const domainPreview = document.getElementById('og-domain-preview');
    const cardHost = document.getElementById('og-card-host');
    const cardTitle = document.getElementById('og-card-title');
    const cardDesc = document.getElementById('og-card-desc');
    const cardImg = document.getElementById('og-card-img');
    const cardImgEmpty = document.getElementById('og-card-img-empty');
    const codeEl = document.getElementById('og-code');
    const copyBtn = document.getElementById('og-copy-btn');

    let localImgUrl = null;

    function update() {
        const title = titleEl.value;
        const desc = descEl.value;
        const url = urlEl.value;
        const imageUrl = imgUrlEl.value;

        titleLen.textContent = `${title.length} / 60`;
        titleLen.style.color = title.length > 65 ? 'var(--warning)' : '';
        descLen.textContent = `${desc.length} / 160`;
        descLen.style.color = desc.length > 165 ? 'var(--warning)' : '';

        let host = 'example.com';
        try { host = new URL(url).hostname; } catch { /* ignore */ }
        domainPreview.textContent = host;
        cardHost.textContent = host;
        cardTitle.textContent = title || 'Untitled Page';
        cardDesc.textContent = desc || 'Add a concise description for social previews.';

        codeEl.value = buildOpenGraphTags({ title, description: desc, url, imageUrl });
    }

    imgFileEl.addEventListener('change', () => {
        const f = imgFileEl.files[0];
        if (!f || !f.type.startsWith('image/')) return;
        if (localImgUrl) URL.revokeObjectURL(localImgUrl);
        localImgUrl = URL.createObjectURL(f);
        cardImg.src = localImgUrl;
        cardImg.style.display = '';
        cardImgEmpty.style.display = 'none';
    });

    [titleEl, descEl, urlEl, imgUrlEl].forEach(el => el.addEventListener('input', update));
    copyBtn.addEventListener('click', () => App.copyText(codeEl.value, 'Meta tags copied', copyBtn));
    if (typeof App !== 'undefined' && typeof App.mountShareButton === 'function') {
        App.mountShareButton(
            () => ({ title: titleEl.value, desc: descEl.value, url: urlEl.value, imageUrl: imgUrlEl.value }),
            (s) => {
                if (typeof s.title === 'string') titleEl.value = s.title;
                if (typeof s.desc === 'string') descEl.value = s.desc;
                if (typeof s.url === 'string') urlEl.value = s.url;
                if (typeof s.imageUrl === 'string') imgUrlEl.value = s.imageUrl;
            }
        );
    }
    update();
});
