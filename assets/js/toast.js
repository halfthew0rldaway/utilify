/* ========================================
   UTILIFY V2 — Toast Notifications (with optional Undo action)
   ======================================== */

const Toast = (() => {
    let container = null;

    function ensureContainer() {
        if (!container) {
            container = document.createElement('div');
            container.className = 'toast-container';
            container.setAttribute('role', 'status');
            container.setAttribute('aria-live', 'polite');
            container.setAttribute('aria-atomic', 'true');
            document.body.appendChild(container);
        }
    }

    function show(message, optsOrDuration = 2600) {
        ensureContainer();
        const opts = typeof optsOrDuration === 'object' && optsOrDuration !== null
            ? optsOrDuration
            : { duration: optsOrDuration };
        const duration = opts.duration || (opts.onAction ? 4500 : 2600);

        const toast = document.createElement('div');
        toast.className = 'toast';

        const text = document.createElement('span');
        text.textContent = message;
        toast.appendChild(text);

        let removed = false;
        const dismiss = () => {
            if (removed) return;
            toast.classList.add('removing');
            const cleanup = () => {
                if (!removed) {
                    removed = true;
                    toast.remove();
                }
            };
            toast.addEventListener('animationend', cleanup, { once: true });
            setTimeout(cleanup, 300);
        };

        if (opts.actionLabel && typeof opts.onAction === 'function') {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'toast-action';
            btn.textContent = opts.actionLabel;
            btn.addEventListener('click', () => {
                opts.onAction();
                dismiss();
            });
            toast.appendChild(btn);
        }

        container.appendChild(toast);
        setTimeout(dismiss, duration);
    }

    return { show };
})();
