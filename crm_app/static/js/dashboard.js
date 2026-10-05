/**
 * PulseCRM Dashboard Visuals & Counter Animations
 */

function getDynamicGreeting() {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
}

function renderDashboardGreeting() {
    const el = document.getElementById("dash-greeting");
    if (!el) return;
    const name = el.getAttribute("data-username") || "";
    el.textContent = `${getDynamicGreeting()}${name ? ', ' + name : ''}.`;
}

function animateNumberCount(el, target, opts = {}) {
    const duration = opts.duration || 900;
    const prefix = opts.prefix || "";
    const decimals = opts.decimals || 0;
    let startTime = null;

    function step(timestamp) {
        if (!startTime) startTime = timestamp;
        const progress = Math.min((timestamp - startTime) / duration, 1);
        // Ease out cubic
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = target * eased;

        el.textContent = prefix + current.toLocaleString(undefined, {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        });

        if (progress < 1) {
            requestAnimationFrame(step);
        } else {
            el.textContent = prefix + target.toLocaleString(undefined, {
                minimumFractionDigits: decimals,
                maximumFractionDigits: decimals
            });
        }
    }
    requestAnimationFrame(step);
}

function animateConversionBar() {
    const bar = document.getElementById("conversion-rate-bar");
    if (!bar) return;
    const rate = parseFloat(bar.getAttribute("data-rate")) || 0;
    setTimeout(() => {
        bar.style.width = Math.max(0, Math.min(100, rate)) + "%";
    }, 150);
}

document.addEventListener("DOMContentLoaded", () => {
    renderDashboardGreeting();

    // Trigger animated counts
    document.querySelectorAll("[data-count-target]").forEach(el => {
        const target = parseFloat(el.getAttribute("data-count-target")) || 0;
        const prefix = el.getAttribute("data-count-prefix") || "";
        const decimals = parseInt(el.getAttribute("data-count-decimals"), 10) || 0;
        animateNumberCount(el, target, { prefix, decimals });
    });

    animateConversionBar();
});
