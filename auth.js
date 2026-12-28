
// SUPABASE CONNECTION
const SUPABASE_URL = "https://naevtjcrlegegjsensgt.supabase.co";
const SUPABASE_KEY = "sb_publishable_PiPeePJpnwnZz3e_zxYbww_UrLHAx9U";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// PAPAR MESEJ
function showMessage(message) {
    document.getElementById("loginMessage").textContent = message;
}

// CONTINUE AS GUEST
async function continueAsGuest() {
    showMessage("Connecting as Guest...");

    const { data, error } =
        await supabaseClient.auth.signInAnonymously();

    if (error) {
        showMessage(error.message);
        return;
    }

    sessionStorage.setItem("thinkfirst_guest", "true");

    window.location.href =
    data.user.app_metadata?.role === "admin"
        ? "admin.html"
        : "index.html";
}

// REGISTER USER
async function registerUser() {
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    if (!email || !password) {
        showMessage("Please enter your email and password.");
        return;
    }

    if (password.length < 6) {
        showMessage("Password must contain at least 6 characters.");
        return;
    }

    showMessage("Creating your account...");

    const { data, error } = await supabaseClient.auth.signUp({
        email: email,
        password: password
    });

    if (error) {
        showMessage(error.message);
        return;
    }

    if (data.session) {
        window.location.href = "index.html";
    } else {
        showMessage("Registration successful! Please check your email to verify your account.");
    }
}

// LOGIN USER
async function loginUser() {
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    if (!email || !password) {
        showMessage("Please enter your email and password.");
        return;
    }

    showMessage("Logging in...");

    const { data, error } =
        await supabaseClient.auth.signInWithPassword({
            email: email,
            password: password
        });

    if (error) {
        showMessage(error.message);
        return;
    }

    sessionStorage.removeItem("thinkfirst_guest");

    window.location.href =
    data.user.app_metadata?.role === "admin"
        ? "admin.html"
        : "index.html";
}
