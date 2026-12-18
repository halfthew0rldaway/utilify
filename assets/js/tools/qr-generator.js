// Pure-JS ISO/IEC 18004 QR Code Encoder (Byte mode, ECC Level L, Versions 1–10)
const QREncoder = (() => {
    // [version]: [totalCodewords, ecCodewordsPerBlock, numBlocksGroup1, dataCodewordsGroup1, numBlocksGroup2, dataCodewordsGroup2]
    const VERSION_TABLE = [
        null,
        [26, 7, 1, 19, 0, 0],     // V1  (21x21, max 17 bytes)
        [44, 10, 1, 34, 0, 0],    // V2  (25x25, max 32 bytes)
        [70, 15, 1, 55, 0, 0],    // V3  (29x29, max 53 bytes)
        [100, 20, 1, 80, 0, 0],   // V4  (33x33, max 78 bytes)
        [134, 26, 1, 108, 0, 0],  // V5  (37x37, max 106 bytes)
        [172, 18, 2, 68, 0, 0],   // V6  (41x41, max 134 bytes)
        [196, 20, 2, 78, 0, 0],   // V7  (45x45, max 154 bytes)
        [242, 24, 2, 97, 0, 0],   // V8  (49x49, max 192 bytes)
        [292, 30, 2, 116, 0, 0],  // V9  (53x53, max 230 bytes)
        [346, 18, 2, 68, 2, 69]   // V10 (57x57, max 271 bytes)
    ];

    const ALIGNMENT_POS = [
        null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
        [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]
    ];

    // GF(256) with primitive polynomial 0x11d
    const EXP = new Uint8Array(512);
    const LOG = new Uint8Array(256);
    for (let i = 0, x = 1; i < 255; i++) {
        EXP[i] = x;
        LOG[x] = i;
        x = (x << 1) ^ (x & 0x80 ? 0x11d : 0);
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

    function gfMul(a, b) {
        return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];
    }

    function rsGenerator(degree) {
        let poly = [1];
        for (let i = 0; i < degree; i++) {
            const next = new Array(poly.length + 1).fill(0);
            for (let j = 0; j < poly.length; j++) {
                next[j] ^= poly[j];
                next[j + 1] ^= gfMul(poly[j], EXP[i]);
            }
            poly = next;
        }
        return poly;
    }

    function rsRemainder(data, ecLen) {
        const gen = rsGenerator(ecLen);
        const rem = new Uint8Array(ecLen);
        for (let i = 0; i < data.length; i++) {
            const factor = data[i] ^ rem[0];
            rem.copyWithin(0, 1);
            rem[ecLen - 1] = 0;
            for (let j = 0; j < ecLen; j++) {
                rem[j] ^= gfMul(gen[j + 1], factor);
            }
        }
        return rem;
    }

    function encodeFormatBits(mask) {
        // ECC Level L = 01 (2 bits), mask = 3 bits
        const data = (0b01 << 3) | mask;
        let rem = data << 10;
        for (let i = 4; i >= 0; i--) {
            if (rem & (1 << (i + 10))) rem ^= 0x537 << i;
        }
        return ((data << 10) | rem) ^ 0x5412;
    }

    function encodeVersionBits(version) {
        let rem = version << 12;
        for (let i = 5; i >= 0; i--) {
            if (rem & (1 << (i + 12))) rem ^= 0x1f25 << i;
        }
        return (version << 12) | rem;
    }

    function encode(text) {
        const bytes = new TextEncoder().encode(text);
        let version = 0;
        for (let v = 1; v < VERSION_TABLE.length; v++) {
            const [, , b1, d1, b2, d2] = VERSION_TABLE[v];
            const totalData = b1 * d1 + b2 * d2;
            const headerBits = 4 + (v <= 9 ? 8 : 16);
            if (headerBits + bytes.length * 8 <= totalData * 8) {
                version = v;
                break;
            }
        }
        if (!version) throw new Error('Text too long (max 271 bytes)');

        const [, ecPerBlock, b1, d1, b2, d2] = VERSION_TABLE[version];
        const totalData = b1 * d1 + b2 * d2;

        // Build bit buffer: Byte mode (0100), length, data, terminator, pad
        const bits = [];
        const pushBits = (val, len) => {
            for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
        };
        pushBits(0b0100, 4);
        pushBits(bytes.length, version <= 9 ? 8 : 16);
        for (const b of bytes) pushBits(b, 8);

        const maxBits = totalData * 8;
        pushBits(0, Math.min(4, maxBits - bits.length));
        while (bits.length % 8 !== 0) bits.push(0);

        const dataCodewords = [];
        for (let i = 0; i < bits.length; i += 8) {
            let val = 0;
            for (let j = 0; j < 8; j++) val = (val << 1) | bits[i + j];
            dataCodewords.push(val);
        }
        const padBytes = [0xec, 0x11];
        for (let i = 0; dataCodewords.length < totalData; i++) {
            dataCodewords.push(padBytes[i % 2]);
        }

        // Split into blocks and compute RS ECC
        const dataBlocks = [];
        const ecBlocks = [];
        let offset = 0;
        for (let i = 0; i < b1; i++) {
            const block = dataCodewords.slice(offset, offset + d1);
            offset += d1;
            dataBlocks.push(block);
            ecBlocks.push(rsRemainder(block, ecPerBlock));
        }
        for (let i = 0; i < b2; i++) {
            const block = dataCodewords.slice(offset, offset + d2);
            offset += d2;
            dataBlocks.push(block);
            ecBlocks.push(rsRemainder(block, ecPerBlock));
        }

        // Interleave data and EC codewords
        const finalCodewords = [];
        const maxDataLen = Math.max(d1, d2);
        for (let i = 0; i < maxDataLen; i++) {
            for (const blk of dataBlocks) if (i < blk.length) finalCodewords.push(blk[i]);
        }
        for (let i = 0; i < ecPerBlock; i++) {
            for (const blk of ecBlocks) finalCodewords.push(blk[i]);
        }

        // Create matrix and function-pattern mask
        const size = version * 4 + 17;
        const modules = Array.from({ length: size }, () => new Uint8Array(size));
        const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

        const setFunc = (r, c, val) => {
            if (r >= 0 && r < size && c >= 0 && c < size) {
                modules[r][c] = val ? 1 : 0;
                isFunc[r][c] = 1;
            }
        };

        // Finder patterns + separators
        const drawFinder = (top, left) => {
            for (let r = -1; r <= 7; r++) {
                for (let c = -1; c <= 7; c++) {
                    const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
                    const dark = inOuter && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
                    setFunc(top + r, left + c, dark);
                }
            }
        };
        drawFinder(0, 0);
        drawFinder(0, size - 7);
        drawFinder(size - 7, 0);

        // Timing patterns
        for (let i = 8; i < size - 8; i++) {
            setFunc(6, i, i % 2 === 0);
            setFunc(i, 6, i % 2 === 0);
        }

        // Alignment patterns
        const align = ALIGNMENT_POS[version];
        for (const r of align) {
            for (const c of align) {
                if ((r <= 8 && c <= 8) || (r <= 8 && c >= size - 8) || (r >= size - 8 && c <= 8)) continue;
                for (let dr = -2; dr <= 2; dr++) {
                    for (let dc = -2; dc <= 2; dc++) {
                        const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
                        setFunc(r + dr, c + dc, dark);
                    }
                }
            }
        }

        // Reserve format info + dark module
        for (let i = 0; i <= 8; i++) {
            if (i !== 6) {
                setFunc(8, i, 0);
                setFunc(i, 8, 0);
            }
        }
        for (let i = 0; i < 8; i++) {
            setFunc(8, size - 1 - i, 0);
            setFunc(size - 1 - i, 8, 0);
        }
        setFunc(size - 8, 8, 1); // dark module

        // Version info (versions >= 7)
        if (version >= 7) {
            const vBits = encodeVersionBits(version);
            for (let i = 0; i < 18; i++) {
                const bit = (vBits >>> i) & 1;
                const a = Math.floor(i / 3);
                const b = size - 11 + (i % 3);
                setFunc(a, b, bit);
                setFunc(b, a, bit);
            }
        }

        // Place data bits in zigzag order
        let bitIdx = 0;
        const totalBits = finalCodewords.length * 8;
        for (let right = size - 1; right >= 1; right -= 2) {
            if (right === 6) right = 5;
            for (let vert = 0; vert < size; vert++) {
                const upward = ((right + 1) & 2) === 0;
                const r = upward ? size - 1 - vert : vert;
                for (let j = 0; j < 2; j++) {
                    const c = right - j;
                    if (!isFunc[r][c]) {
                        let bit = 0;
                        if (bitIdx < totalBits) {
                            bit = (finalCodewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
                            bitIdx++;
                        }
                        modules[r][c] = bit;
                    }
                }
            }
        }

        // Evaluate masks 0..7 and pick lowest penalty
        const maskFn = [
            (r, c) => (r + c) % 2 === 0,
            (r) => r % 2 === 0,
            (_, c) => c % 3 === 0,
            (r, c) => (r + c) % 3 === 0,
            (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
            (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
            (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
            (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
        ];

        const applyFormat = (grid, mask) => {
            const fmt = encodeFormatBits(mask);
            for (let i = 0; i <= 5; i++) grid[8][i] = (fmt >>> (14 - i)) & 1;
            grid[8][7] = (fmt >>> 8) & 1;
            grid[8][8] = (fmt >>> 7) & 1;
            grid[7][8] = (fmt >>> 6) & 1;
            for (let i = 0; i <= 5; i++) grid[5 - i][8] = (fmt >>> (5 - i)) & 1;
            for (let i = 0; i < 8; i++) grid[8][size - 1 - i] = (fmt >>> i) & 1;
            for (let i = 0; i < 7; i++) grid[size - 7 + i][8] = (fmt >>> (14 - i)) & 1;
        };

        const penalty = (grid) => {
            let score = 0;
            for (let r = 0; r < size; r++) {
                let runRow = 1, runCol = 1;
                for (let c = 1; c < size; c++) {
                    if (grid[r][c] === grid[r][c - 1]) runRow++;
                    else { if (runRow >= 5) score += runRow - 2; runRow = 1; }
                    if (grid[c][r] === grid[c - 1][r]) runCol++;
                    else { if (runCol >= 5) score += runCol - 2; runCol = 1; }
                }
                if (runRow >= 5) score += runRow - 2;
                if (runCol >= 5) score += runCol - 2;
            }
            for (let r = 0; r < size - 1; r++) {
                for (let c = 0; c < size - 1; c++) {
                    const v = grid[r][c];
                    if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) score += 3;
                }
            }
            return score;
        };

        let bestGrid = null;
        let bestScore = Infinity;
        for (let m = 0; m < 8; m++) {
            const candidate = modules.map((row, r) => row.map((v, c) => (!isFunc[r][c] && maskFn[m](r, c)) ? (v ^ 1) : v));
            applyFormat(candidate, m);
            const s = penalty(candidate);
            if (s < bestScore) {
                bestScore = s;
                bestGrid = candidate;
            }
        }

        return { size, modules: bestGrid };
    }

    return { encode };
})();

document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('input');
    const generateBtn = document.getElementById('generate-btn');
    const canvas = document.getElementById('qr-canvas');
    const qrEmpty = document.getElementById('qr-empty');
    const downloadPngBtn = document.getElementById('download-png-btn');
    const downloadSvgBtn = document.getElementById('download-svg-btn');
    let currentQR = null;

    function generateQR(text) {
        const trimmed = text.trim();
        if (!trimmed) { Toast.show('Enter text first'); return; }
        try {
            currentQR = QREncoder.encode(trimmed);
        } catch (e) {
            Toast.show(e.message);
            return;
        }

        const quiet = 4;
        const total = currentQR.size + quiet * 2;
        const scale = Math.max(4, Math.floor(256 / total));
        const pxSize = total * scale;

        canvas.width = pxSize;
        canvas.height = pxSize;
        canvas.style.display = 'block';
        qrEmpty.style.display = 'none';

        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pxSize, pxSize);
        ctx.fillStyle = '#000000';

        for (let r = 0; r < currentQR.size; r++) {
            for (let c = 0; c < currentQR.size; c++) {
                if (currentQR.modules[r][c]) {
                    ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
                }
            }
        }
    }

    generateBtn.addEventListener('click', () => generateQR(input.value));

    downloadPngBtn.addEventListener('click', () => {
        if (!currentQR) { Toast.show('Generate a QR code first'); return; }
        const link = document.createElement('a');
        link.download = 'qr-code.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
    });

    downloadSvgBtn.addEventListener('click', () => {
        if (!currentQR) { Toast.show('Generate a QR code first'); return; }
        const quiet = 4;
        const total = currentQR.size + quiet * 2;
        const rects = [];
        for (let r = 0; r < currentQR.size; r++) {
            for (let c = 0; c < currentQR.size; c++) {
                if (currentQR.modules[r][c]) {
                    rects.push(`<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1"/>`);
                }
            }
        }
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="256" height="256" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#ffffff"/><g fill="#000000">${rects.join('')}</g></svg>`;
        const blob = new Blob([svg], { type: 'image/svg+xml' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = 'qr-code.svg';
        link.href = url;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
});
