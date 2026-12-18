/* ========================================
   UTILIFY — IPv4 CIDR Subnet Calculator
   ======================================== */

function ipv4ToInt(ip) {
    const parts = String(ip || '').trim().split('.');
    if (parts.length !== 4) throw new Error('Enter a valid IPv4 address (4 octets).');
    let num = 0;
    for (const p of parts) {
        if (!/^\d+$/.test(p)) throw new Error(`Invalid octet "${p}".`);
        const n = Number(p);
        if (n < 0 || n > 255) throw new Error(`Octet "${p}" out of range 0–255.`);
        num = ((num << 8) | n) >>> 0;
    }
    return num;
}

function intToIpv4(num) {
    return [
        (num >>> 24) & 255,
        (num >>> 16) & 255,
        (num >>> 8) & 255,
        num & 255
    ].join('.');
}

function intToBinaryOctets(num) {
    return [
        ((num >>> 24) & 255).toString(2).padStart(8, '0'),
        ((num >>> 16) & 255).toString(2).padStart(8, '0'),
        ((num >>> 8) & 255).toString(2).padStart(8, '0'),
        (num & 255).toString(2).padStart(8, '0')
    ].join('.');
}

function classifyIpv4(intVal) {
    const a = (intVal >>> 24) & 255;
    const b = (intVal >>> 16) & 255;
    if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return 'Private (RFC 1918)';
    if (a === 100 && b >= 64 && b <= 127) return 'CGNAT / Tailscale (RFC 6598)';
    if (a === 127) return 'Loopback';
    if (a === 169 && b === 254) return 'Link-Local';
    if (a >= 224 && a <= 239) return 'Multicast';
    return 'Public Routable';
}

function parseCidr(input) {
    const raw = String(input || '').trim();
    const parts = raw.split('/');
    if (parts.length !== 2) throw new Error('Use CIDR format like 192.168.1.0/24.');
    const ipInt = ipv4ToInt(parts[0]);
    if (!/^\d+$/.test(parts[1].trim())) throw new Error('Prefix length must be an integer 0–32.');
    const prefix = Number(parts[1].trim());
    if (prefix < 0 || prefix > 32) throw new Error('Prefix length must be between 0 and 32.');

    const mask = prefix === 0 ? 0 : (0xFFFFFFFF << (32 - prefix)) >>> 0;
    const wildcard = (~mask) >>> 0;
    const network = (ipInt & mask) >>> 0;
    const broadcast = (network | wildcard) >>> 0;
    const totalAddresses = Math.pow(2, 32 - prefix);

    let firstUsable, lastUsable, usableHosts;
    if (prefix === 32) {
        firstUsable = network;
        lastUsable = network;
        usableHosts = 1;
    } else if (prefix === 31) {
        firstUsable = network;
        lastUsable = broadcast;
        usableHosts = 2;
    } else {
        firstUsable = (network + 1) >>> 0;
        lastUsable = (broadcast - 1) >>> 0;
        usableHosts = Math.max(0, totalAddresses - 2);
    }

    return {
        inputIp: intToIpv4(ipInt),
        prefix,
        cidr: `${intToIpv4(network)}/${prefix}`,
        network: intToIpv4(network),
        networkInt: network,
        broadcast: intToIpv4(broadcast),
        netmask: intToIpv4(mask),
        wildcard: intToIpv4(wildcard),
        firstUsable: intToIpv4(firstUsable),
        lastUsable: intToIpv4(lastUsable),
        totalAddresses,
        usableHosts,
        binaryMask: intToBinaryOctets(mask),
        scope: classifyIpv4(network)
    };
}

function splitCidrSubnets(parsed, parts = 2) {
    const extraBits = Math.round(Math.log2(parts));
    const newPrefix = parsed.prefix + extraBits;
    if (newPrefix > 32) return [];
    const blockSize = Math.pow(2, 32 - newPrefix);
    const out = [];
    for (let i = 0; i < parts; i++) {
        const net = (parsed.networkInt + i * blockSize) >>> 0;
        const bcast = (net + blockSize - 1) >>> 0;
        out.push({
            cidr: `${intToIpv4(net)}/${newPrefix}`,
            range: `${intToIpv4(net)} – ${intToIpv4(bcast)}`,
            hosts: newPrefix >= 31 ? blockSize : Math.max(0, blockSize - 2)
        });
    }
    return out;
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        const inputEl = document.getElementById('cidr-input');
        const prefixEl = document.getElementById('cidr-prefix');
        const prefixLbl = document.getElementById('cidr-prefix-label');
        const scopeEl = document.getElementById('cidr-scope-badge');
        const errorEl = document.getElementById('cidr-error');
        const netEl = document.getElementById('cidr-network');
        const usableEl = document.getElementById('cidr-usable');
        const detailsEl = document.getElementById('cidr-details');
        const splitSel = document.getElementById('cidr-split-count');
        const splitsEl = document.getElementById('cidr-splits');
        const copyBtn = document.getElementById('cidr-copy-summary');
        const presetsEl = document.getElementById('cidr-presets');
        if (!inputEl) return;

        let lastSummary = '';

        function render() {
            try {
                const info = parseCidr(inputEl.value);
                errorEl.style.display = 'none';
                prefixEl.value = String(info.prefix);
                prefixLbl.textContent = `/${info.prefix}`;
                scopeEl.textContent = info.scope;
                netEl.textContent = info.cidr;
                usableEl.textContent = info.usableHosts.toLocaleString();

                const rows = [
                    ['Network Address', info.network],
                    ['Broadcast Address', info.broadcast],
                    ['Usable Host Range', `${info.firstUsable} – ${info.lastUsable}`],
                    ['Subnet Mask', info.netmask],
                    ['Wildcard Mask', info.wildcard],
                    ['Total Addresses', info.totalAddresses.toLocaleString()],
                    ['Binary Netmask', info.binaryMask]
                ];

                detailsEl.textContent = '';
                rows.forEach(([k, v]) => {
                    const row = document.createElement('div');
                    row.className = 'flex justify-between gap-sm text-xs';
                    row.style.cssText = 'padding:6px 0;border-bottom:1px solid var(--color-border)';
                    const kEl = document.createElement('span');
                    kEl.className = 'text-secondary';
                    kEl.textContent = k;
                    const vEl = document.createElement('span');
                    vEl.className = 'mono';
                    vEl.style.textAlign = 'right';
                    vEl.textContent = v;
                    row.append(kEl, vEl);
                    detailsEl.appendChild(row);
                });

                lastSummary = `CIDR: ${info.cidr} (${info.scope})\n` + rows.map(([k, v]) => `${k}: ${v}`).join('\n');

                const splits = splitCidrSubnets(info, Number(splitSel.value) || 2);
                splitsEl.textContent = '';
                if (!splits.length) {
                    const p = document.createElement('p');
                    p.className = 'text-xs text-tertiary';
                    p.textContent = 'Cannot split further past /32.';
                    splitsEl.appendChild(p);
                } else {
                    splits.forEach(s => {
                        const row = document.createElement('div');
                        row.className = 'flex justify-between gap-sm text-xs';
                        row.style.cssText = 'padding:6px 0;border-bottom:1px solid var(--color-border)';
                        const left = document.createElement('span');
                        left.className = 'mono';
                        left.style.fontWeight = '600';
                        left.textContent = s.cidr;
                        const right = document.createElement('span');
                        right.className = 'mono text-secondary';
                        right.textContent = `${s.range} (${s.hosts.toLocaleString()} hosts)`;
                        row.append(left, right);
                        splitsEl.appendChild(row);
                    });
                }
            } catch (err) {
                errorEl.textContent = err.message || 'Invalid CIDR input.';
                errorEl.style.display = 'block';
                lastSummary = '';
            }
        }

        inputEl.addEventListener('input', render);
        splitSel.addEventListener('change', render);
        prefixEl.addEventListener('input', () => {
            const ip = (inputEl.value.split('/')[0] || '192.168.1.0').trim();
            inputEl.value = `${ip}/${prefixEl.value}`;
            render();
        });

        presetsEl.querySelectorAll('[data-cidr]').forEach(btn => {
            btn.addEventListener('click', () => {
                inputEl.value = btn.dataset.cidr;
                render();
            });
        });

        copyBtn.addEventListener('click', () => {
            if (!lastSummary) return;
            App.copyText(lastSummary, 'Subnet summary copied', copyBtn);
        });

        if (typeof App !== 'undefined' && typeof App.mountShareButton === 'function') {
            App.mountShareButton(
                () => ({ cidr: inputEl.value, split: splitSel.value }),
                (s) => {
                    if (typeof s.cidr === 'string') inputEl.value = s.cidr;
                    if (s.split != null) splitSel.value = String(s.split);
                }
            );
        }

        render();
    });
}
