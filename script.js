const SUPABASE_URL = "https://naevtjcrlegegjsensgt.supabase.co";

const SUPABASE_KEY = "sb_publishable_PiPeePJpnwnZz3e_zxYbww_UrLHAx9U";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);
console.log("Supabase connected:", !!supabaseClient);

// CHECK CURRENT USER
async function checkUser() {
    const { data: { user }, error } =
        await supabaseClient.auth.getUser();

    if (error || !user) {
        window.location.href = "login.html";
        return;
    }

    const isGuest = user.is_anonymous;

    console.log(
        isGuest ? "Guest User" : "Registered User"
    );
}

checkUser();
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const chatArea = document.getElementById("chatArea");
const newChat = document.getElementById("newChat");

// PAPAR WELCOME MESSAGE
function showWelcome() {

    chatArea.innerHTML = `
        <div class="welcome">

            <h1>Welcome to ThinkFirst!</h1>

            <p>
                We're here to support your learning journey
                and help you with your educational needs.
                Feel free to ask questions and share your thoughts.
            </p>

            <div class="privacy-notice">

                <h3>🔒 Your Privacy Matters</h3>

                <p>
                    Please protect your privacy when chatting
                    with us. Since you are communicating with
                    a real person, avoid sharing sensitive
                    personal information such as passwords,
                    identification numbers or private details.
                </p>

            </div>

        </div>
    `;
}

// TAMBAH MESEJ
function addMessage(text, sender) {

    const message = document.createElement("div");
    message.className = "message " + sender;

    const bubble = document.createElement("div");
    bubble.className = "bubble";

    const senderName = document.createElement("div");
    senderName.className = "sender";

    senderName.textContent =
        sender === "user" ? "You" : "ThinkFirst Support";

    const content = document.createElement("div");
    content.textContent = text;

    bubble.appendChild(senderName);
    bubble.appendChild(content);

    message.appendChild(bubble);
    chatArea.appendChild(message);

    chatArea.scrollTop = chatArea.scrollHeight;
}

// HANTAR MESEJ
chatForm.addEventListener("submit", function(event) {

    event.preventDefault();

    const text = messageInput.value.trim();

    if (text === "") return;

    addMessage(text, "user");

    messageInput.value = "";

});

// NEW CHAT
newChat.addEventListener("click", function() {

    showWelcome();

    messageInput.value = "";

});

// PAPAR WELCOME APABILA WEBSITE DIBUKA
showWelcome();
