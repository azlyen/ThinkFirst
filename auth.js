const SUPABASE_URL = "https://naevtjcrlegegjsensgt.supabase.co";
const SUPABASE_KEY = "sb_publishable_PiPeePJpnwnZz3e_zxYbww_UrLHAx9U";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const guestButton = document.getElementById("guestButton");
const authMessage = document.getElementById("authMessage");

const showLogin = document.getElementById("showLogin");
const showRegister = document.getElementById("showRegister");

// SWITCH LOGIN AND REGISTER

showLogin.addEventListener("click", () => {
    loginForm.classList.remove("hidden");
    registerForm.classList.add("hidden");

    showLogin.classList.add("active");
    showRegister.classList.remove("active");

    authMessage.textContent = "";
});

showRegister.addEventListener("click", () => {
    registerForm.classList.remove("hidden");
    loginForm.classList.add("hidden");

    showRegister.classList.add("active");
    showLogin.classList.remove("active");

    authMessage.textContent = "";
});

// CHECK EXISTING SESSION

async function checkSession() {
    const { data } = await supabaseClient.auth.getSession();

    if (data.session) {
        const user = data.session.user;

        if (user.app_metadata?.role === "admin") {
            window.location.href = "admin.html";
        } else {
            window.location.href = "index.html";
        }
    }
}

checkSession();

// LOGIN

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    authMessage.textContent = "Logging in...";

    const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password
    });

    if (error) {
        authMessage.textContent = error.message;
        return;
    }

    if (data.user.app_metadata?.role === "admin") {
        window.location.href = "admin.html";
    } else {
        window.location.href = "index.html";
    }
});

// REGISTER

registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = document.getElementById("registerName").value.trim();
    const email = document.getElementById("registerEmail").value.trim();
    const password = document.getElementById("registerPassword").value;

    authMessage.textContent = "Creating account...";

    const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
            data: {
                full_name: name
            }
        }
    });

    if (error) {
        authMessage.textContent = error.message;
        return;
    }

    if (data.session) {
        window.location.href = "index.html";
    } else {
        authMessage.textContent =
            "Registration successful. Please check your email to confirm your account.";
    }
});

// GUEST LOGIN

guestButton.addEventListener("click", async () => {
    authMessage.textContent = "Starting guest session...";

    const { data, error } = await supabaseClient.auth.signInAnonymously();

    if (error) {
        authMessage.textContent = error.message;
        return;
    }

    window.location.href = "index.html";
});
