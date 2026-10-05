/**
 * PulseCRM Enterprise Vanilla JavaScript Suite (Zero External JS Libraries)
 */

// --- Multi-View Filter (Cards Grid & Table View Simultaneous) ---
function initMultiViewFilter(opts) {
    const searchInput = opts.searchId ? document.getElementById(opts.searchId) : null;
    const statusSelect = opts.statusId ? document.getElementById(opts.statusId) : null;
    const cards = document.querySelectorAll(opts.cardSelector);
    const tableRows = document.querySelectorAll(opts.tableRowSelector);
    const countEl = opts.countId ? document.getElementById(opts.countId) : null;
    const noResultsCard = opts.noResultsCardId ? document.getElementById(opts.noResultsCardId) : null;

    function applyFilter() {
        const term = (searchInput && searchInput.value || "").toLowerCase().trim();
        const status = (statusSelect && statusSelect.value || "").trim();
        let visibleCount = 0;

        // Filter Cards
        cards.forEach(card => {
            const haystack = opts.searchFields
                .map(f => (card.dataset[f] || "").toLowerCase())
                .join(" ");
            const matchesTerm = !term || haystack.indexOf(term) !== -1;
            const matchesStatus = !status || card.dataset.status === status;
            const isMatch = matchesTerm && matchesStatus;

            card.style.display = isMatch ? "" : "none";
            if (isMatch) visibleCount++;
        });

        // Filter Table Rows
        tableRows.forEach(row => {
            const haystack = opts.searchFields
                .map(f => (row.dataset[f] || "").toLowerCase())
                .join(" ");
            const matchesTerm = !term || haystack.indexOf(term) !== -1;
            const matchesStatus = !status || row.dataset.status === status;
            const isMatch = matchesTerm && matchesStatus;

            row.style.display = isMatch ? "" : "none";
        });

        if (countEl) countEl.textContent = visibleCount;
        if (noResultsCard) {
            noResultsCard.classList.toggle("d-none", visibleCount > 0);
        }
    }

    if (searchInput) searchInput.addEventListener("input", applyFilter);
    if (statusSelect) statusSelect.addEventListener("change", applyFilter);
}

// --- Toast Notice Feedback ---
function showToastNotice(message, type = 'success') {
    let container = document.getElementById('globalToastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'globalToastContainer';
        container.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:9999;display:flex;flex-direction:column;gap:8px;pointer-events:none;';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = 'crm-alert alert-success animate-slide-up';
    toast.style.cssText = 'pointer-events:auto;box-shadow:var(--shadow-lg);padding:0.75rem 1.25rem;font-size:0.88rem;';
    toast.innerHTML = `<i class="bi bi-check-circle-fill" style="margin-right:6px;"></i> ${message}`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 2400);
}

// --- Copy to Clipboard Helper ---
function copyToClipboard(text, btn) {
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
        showToastNotice('Copied to clipboard!');
        if (btn) {
            const originalHTML = btn.innerHTML;
            btn.innerHTML = '<i class="bi bi-check2"></i>';
            btn.style.color = 'var(--emerald-600)';
            setTimeout(() => {
                btn.innerHTML = originalHTML;
                btn.style.color = '';
            }, 1500);
        }
    }).catch(() => {
        showToastNotice('Could not copy to clipboard.');
    });
}

// --- Danger Delete Confirmation Guard ---
function initDeleteConfirm(inputId, buttonId, expectedValue) {
    const input = document.getElementById(inputId);
    const button = document.getElementById(buttonId);
    if (!input || !button) return;

    button.disabled = true;
    input.addEventListener("input", () => {
        const matches = input.value.trim().toLowerCase() === expectedValue.trim().toLowerCase();
        button.disabled = !matches;
    });
}

// --- Unsaved Form Guard ---
function initUnsavedGuard(formSelector) {
    const form = document.querySelector(formSelector);
    if (!form) return;
    let isDirty = false;

    const fields = form.querySelectorAll("input, select, textarea");
    fields.forEach(field => {
        field.addEventListener("input", () => { isDirty = true; });
        field.addEventListener("change", () => { isDirty = true; });
    });

    form.addEventListener("submit", () => { isDirty = false; });

    window.addEventListener("beforeunload", (e) => {
        if (!isDirty) return;
        e.preventDefault();
        e.returnValue = "";
    });
}

// --- Required Field Visual Guard ---
function initRequiredFieldGuard(formSelector) {
    const form = document.querySelector(formSelector);
    if (!form) return;

    form.addEventListener("submit", (e) => {
        const requiredFields = form.querySelectorAll("[required]");
        for (let i = 0; i < requiredFields.length; i++) {
            if (!requiredFields[i].value || !requiredFields[i].value.trim()) {
                e.preventDefault();
                const fieldWrap = requiredFields[i].closest(".form-group") || requiredFields[i];
                fieldWrap.style.animation = 'shake-anim 0.4s ease';
                setTimeout(() => fieldWrap.style.animation = '', 450);
                requiredFields[i].focus();
                return;
            }
        }
    });
}

// --- Character Counter ---
function initCharCount(textareaId, counterId, maxChars) {
    const textarea = document.getElementById(textareaId);
    const counter = document.getElementById(counterId);
    if (!textarea || !counter) return;

    function update() {
        const count = textarea.value.length;
        counter.textContent = maxChars ? `${count} / ${maxChars} characters` : `${count} characters`;
        if (maxChars && count > maxChars) {
            counter.style.color = 'var(--rose-600)';
        } else {
            counter.style.color = 'var(--text-dim)';
        }
    }

    textarea.addEventListener("input", update);
    update();
}

// --- Live Clock & Workspace Time ---
function updateLiveWorkspaceTime() {
    const el = document.getElementById("liveTimeText");
    if (!el) return;
    const now = new Date();
    const dateStr = now.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    const timeStr = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    el.textContent = `${dateStr} \u2022 ${timeStr}`;
}

// --- Mobile Sidebar Toggle Drawer ---
function setupMobileSidebar() {
    const toggleBtn = document.getElementById("mobileNavToggle");
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebarOverlay");

    if (!toggleBtn || !sidebar || !overlay) return;

    function openSidebar() {
        sidebar.classList.add("open");
        overlay.classList.add("active");
    }

    function closeSidebar() {
        sidebar.classList.remove("open");
        overlay.classList.remove("active");
    }

    toggleBtn.addEventListener("click", () => {
        if (sidebar.classList.contains("open")) {
            closeSidebar();
        } else {
            openSidebar();
        }
    });

    overlay.addEventListener("click", closeSidebar);
}

// --- DOM Initializer ---
document.addEventListener("DOMContentLoaded", () => {
    // Copy button triggers
    document.querySelectorAll("[data-copy-value]").forEach(btn => {
        btn.addEventListener("click", () => {
            copyToClipboard(btn.getAttribute("data-copy-value"), btn);
        });
    });

    setupMobileSidebar();
    updateLiveWorkspaceTime();
    setInterval(updateLiveWorkspaceTime, 30000);
});
