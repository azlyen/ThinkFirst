
const SUPABASE_URL = "https://naevtjcrlegegjsensgt.supabase.co";
const SUPABASE_KEY = "sb_publishable_PiPeePJpnwnZz3e_zxYbww_UrLHAx9U";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const conversationList = document.getElementById("conversationList");
const adminChatArea = document.getElementById("adminChatArea");
const chatHeading = document.getElementById("chatHeading");
const adminChatForm = document.getElementById("adminChatForm");
const adminMessageInput = document.getElementById("adminMessageInput");
const sendAdminBtn = document.getElementById("sendAdminBtn");
const closeChatBtn = document.getElementById("closeChatBtn");

let currentUser = null;
let selectedConversation = null;
let selectedStatus = null;
let realtimeChannel = null;

// CHECK ADMIN
async function initialiseAdmin() {
    const { data: { user }, error } =
        await supabaseClient.auth.getUser();

    if (error || !user) {
        window.location.href = "login.html";
        return;
    }

    if (user.app_metadata?.role !== "admin") {
        alert("Access denied. Admin only.");
        window.location.href = "index.html";
        return;
    }

    currentUser = user;

    await loadConversations();
    listenForChanges();
}

// LOAD CONVERSATIONS
async function loadConversations() {
    const { data, error } = await supabaseClient
        .from("conversations")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        conversationList.textContent = error.message;
        return;
    }

    conversationList.innerHTML = "";

    if (!data.length) {
        conversationList.textContent = "No conversations yet.";
        return;
    }

    data.forEach(conversation => {
        const item = document.createElement("button");
        item.className = "conversation-item";

        if (selectedConversation === conversation.id) {
            item.classList.add("selected");
        }

        item.textContent =
            "Conversation " +
            conversation.id.slice(0, 8) +
            " (" + conversation.status + ")";

        item.addEventListener("click", () => {
            selectConversation(conversation);
        });

        conversationList.appendChild(item);
    });
}

// SELECT CONVERSATION
async function selectConversation(conversation) {
    selectedConversation = conversation.id;
    selectedStatus = conversation.status;

    chatHeading.textContent =
        "Conversation " + conversation.id.slice(0, 8);

    updateChatControls();

    await loadMessages();
    await loadConversations();
}

// UPDATE CHAT CONTROLS
function updateChatControls() {
    const isClosed = selectedStatus === "closed";

    adminMessageInput.disabled = isClosed;
    sendAdminBtn.disabled = isClosed;
    closeChatBtn.disabled = isClosed;

    closeChatBtn.textContent =
        isClosed ? "Chat Closed" : "Close Chat";

    adminMessageInput.placeholder =
        isClosed
            ? "This conversation is closed."
            : "Reply to user...";
}

// LOAD MESSAGES
async function loadMessages() {
    if (!selectedConversation) return;

    const { data, error } = await supabaseClient
        .from("messages")
        .select("*")
        .eq("conversation_id", selectedConversation)
        .order("created_at", { ascending: true });

    if (error) {
        adminChatArea.textContent = error.message;
        return;
    }

    adminChatArea.innerHTML = "";

    data.forEach(message => {
        displayMessage(
            message.content,
            message.sender_role
        );
    });
}

// DISPLAY MESSAGE
function displayMessage(text, sender) {
    const bubble = document.createElement("div");

    bubble.className =
        sender === "admin"
            ? "admin-message"
            : "user-message";

    const name = document.createElement("strong");
    name.textContent =
        sender === "admin" ? "You (Admin)" : "User";

    const content = document.createElement("p");
    content.textContent = text;

    bubble.appendChild(name);
    bubble.appendChild(content);

    adminChatArea.appendChild(bubble);
    adminChatArea.scrollTop = adminChatArea.scrollHeight;
}

// SEND ADMIN REPLY
adminChatForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const content = adminMessageInput.value.trim();

    if (
        !content ||
        !selectedConversation ||
        selectedStatus === "closed"
    ) return;

    sendAdminBtn.disabled = true;

    const { error } = await supabaseClient
        .from("messages")
        .insert({
            conversation_id: selectedConversation,
            sender_id: currentUser.id,
            sender_role: "admin",
            content: content
        });

    sendAdminBtn.disabled = false;

    if (error) {
        alert("Unable to send message: " + error.message);
        return;
    }

    adminMessageInput.value = "";
    await loadMessages();
});

// CLOSE CHAT
closeChatBtn.addEventListener("click", async function() {
    if (!selectedConversation || selectedStatus === "closed") {
        return;
    }

    const confirmClose = confirm(
        "Are you sure you want to close this conversation?"
    );

    if (!confirmClose) return;

    closeChatBtn.disabled = true;

    const { error } = await supabaseClient
        .from("conversations")
        .update({ status: "closed" })
        .eq("id", selectedConversation);

    if (error) {
        alert("Unable to close chat: " + error.message);
        closeChatBtn.disabled = false;
        return;
    }

    selectedStatus = "closed";

    updateChatControls();
    await loadConversations();

    alert("Conversation closed successfully!");
});

// REALTIME
function listenForChanges() {
    realtimeChannel = supabaseClient
        .channel("admin-live-chat")
        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "messages"
            },
            async (payload) => {
                if (
                    selectedConversation &&
                    (
                        payload.new?.conversation_id === selectedConversation ||
                        payload.old?.conversation_id === selectedConversation
                    )
                ) {
                    await loadMessages();
                }

                if (payload.eventType === "INSERT") {
                    await loadConversations();
                }
            }
        )
        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "conversations"
            },
            async () => {
                await loadConversations();
            }
        )
        .subscribe();
}

// REFRESH
document.getElementById("refreshBtn").addEventListener(
    "click",
    async () => {
        await loadConversations();

        if (selectedConversation) {
            const { data } = await supabaseClient
                .from("conversations")
                .select("*")
                .eq("id", selectedConversation)
                .single();

            if (data) {
                selectedStatus = data.status;
                updateChatControls();
                await loadMessages();
            }
        }
    }
);

// LOG OUT
document.getElementById("logoutBtn").addEventListener(
    "click",
    async () => {
        await supabaseClient.auth.signOut();
        window.location.href = "login.html";
    }
);

initialiseAdmin();
