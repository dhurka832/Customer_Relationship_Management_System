/**
 * PulseCRM Authentication Page Scripts
 */

function togglePasswordVisibility(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;

    if (input.type === 'password') {
        input.type = 'text';
        if (btn) btn.innerHTML = '<i class="bi bi-eye-slash"></i>';
    } else {
        input.type = 'password';
        if (btn) btn.innerHTML = '<i class="bi bi-eye"></i>';
    }
}

function fillCredentials(username, password) {
    const uInput = document.getElementById('username');
    const pInput = document.getElementById('password');
    if (uInput && pInput) {
        uInput.value = username;
        pInput.value = password;
        uInput.focus();
    }
}

function validateRegisterForm() {
    const p1 = document.getElementById('password');
    const p2 = document.getElementById('password2');
    const matchError = document.getElementById('pwMatchFeedback');
    const submitBtn = document.getElementById('registerSubmitBtn');

    if (!p1) return;

    const val = p1.value;
    const hasLen = val.length >= 6;
    const hasUpper = /[A-Z]/.test(val);
    const hasNum = /[0-9]/.test(val);
    const hasSpec = /[!@#$%^&*]/.test(val);

    // Update Rule Items
    const ruleLen = document.getElementById('ruleLen');
    const ruleUpper = document.getElementById('ruleUpper');
    const ruleNum = document.getElementById('ruleNum');
    const ruleSpec = document.getElementById('ruleSpec');

    if (ruleLen) {
        ruleLen.classList.toggle('valid', hasLen);
        ruleLen.querySelector('i').className = hasLen ? 'bi bi-check-circle-fill' : 'bi bi-circle';
    }
    if (ruleUpper) {
        ruleUpper.classList.toggle('valid', hasUpper);
        ruleUpper.querySelector('i').className = hasUpper ? 'bi bi-check-circle-fill' : 'bi bi-circle';
    }
    if (ruleNum) {
        ruleNum.classList.toggle('valid', hasNum);
        ruleNum.querySelector('i').className = hasNum ? 'bi bi-check-circle-fill' : 'bi bi-circle';
    }
    if (ruleSpec) {
        ruleSpec.classList.toggle('valid', hasSpec);
        ruleSpec.querySelector('i').className = hasSpec ? 'bi bi-check-circle-fill' : 'bi bi-circle';
    }

    // Calculate Strength (0-4)
    let score = 0;
    if (hasLen) score++;
    if (hasUpper) score++;
    if (hasNum) score++;
    if (hasSpec) score++;

    for (let i = 1; i <= 4; i++) {
        const step = document.getElementById(`pwStep${i}`);
        if (step) {
            step.className = 'pw-strength-step';
            if (i <= score) {
                if (score === 1) step.classList.add('weak');
                else if (score === 2) step.classList.add('fair');
                else if (score === 3) step.classList.add('good');
                else if (score === 4) step.classList.add('strong');
            }
        }
    }

    // Check Match if p2 has value
    if (p2 && p2.value) {
        const matches = p1.value === p2.value;
        if (matchError) matchError.classList.toggle('d-none', matches);
        if (submitBtn) submitBtn.disabled = !matches;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const p1 = document.getElementById('password');
    const p2 = document.getElementById('password2');

    if (p1) p1.addEventListener('input', validateRegisterForm);
    if (p2) p2.addEventListener('input', validateRegisterForm);
});
