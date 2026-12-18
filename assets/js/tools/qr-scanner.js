document.addEventListener('DOMContentLoaded', () => {
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const uploadBtn = document.getElementById('upload-btn');
    const previewImg = document.getElementById('preview-img');
    const result = document.getElementById('result');
    const copyBtn = document.getElementById('copy-btn');
    let scannedValue = '';

    uploadBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        fileInput.click();
    });

    dropZone.addEventListener('click', () => fileInput.click());
    dropZone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInput.click();
        }
    });

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('drag-over');
    });
    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('drag-over');
    });
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');
        if (e.dataTransfer.files.length) processFile(e.dataTransfer.files[0]);
    });

    document.addEventListener('paste', (e) => {
        const item = Array.from(e.clipboardData?.items || []).find(i => i.type.startsWith('image/'));
        if (item) {
            const file = item.getAsFile();
            if (file) processFile(file);
        }
    });

    fileInput.addEventListener('change', () => {
        if (fileInput.files.length) processFile(fileInput.files[0]);
    });

    function setResult(text, found) {
        scannedValue = found ? text : '';
        result.textContent = text;
        copyBtn.style.display = found ? '' : 'none';
    }

    const MAX_FILE_BYTES = 15 * 1024 * 1024;

    function processFile(file) {
        if (!file.type.startsWith('image/')) {
            setResult('Please upload an image file.', false);
            return;
        }
        if (file.size > MAX_FILE_BYTES) {
            setResult('Image exceeds the 15 MB local size limit.', false);
            return;
        }
        const reader = new FileReader();
        reader.onload = (e) => {
            previewImg.src = e.target.result;
            previewImg.style.display = 'block';
            scanQR(e.target.result);
        };
        reader.readAsDataURL(file);
    }

    function scanQR(dataUrl) {
        const img = new Image();
        img.onload = async () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);

            if ('BarcodeDetector' in window) {
                try {
                    const detector = new BarcodeDetector({ formats: ['qr_code'] });
                    const barcodes = await detector.detect(canvas);
                    if (barcodes.length > 0) {
                        setResult(barcodes[0].rawValue, true);
                    } else {
                        setResult('No QR code detected in the image.', false);
                    }
                } catch {
                    setResult('QR detection failed in this browser. Try a clearer image or Chromium-based browser.', false);
                }
            } else {
                setResult('Your browser does not support the native BarcodeDetector API (supported in Chrome, Edge, and Android browsers).', false);
            }
        };
        img.src = dataUrl;
    }

    copyBtn.addEventListener('click', () => {
        if (scannedValue) App.copyText(scannedValue, 'Copied');
    });
});
