const SUPABASE_URL = "https://naevtjcrlegegjsensgt.supabase.co";
const SUPABASE_KEY = "sb_publishable_PiPeePJpnwnZz3e_zxYbww_UrLHAx9U";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const conversationList = document.getElementById("conversationList");
const adminChat = document.getElementById("adminChat");
const adminChatForm = document.getElementById("adminChatForm");
const adminMessageInput = document.getElementById("adminMessageInput");
const adminSendButton = document.getElementById("adminSendButton");
const closeChatButton = document.getElementById("closeChatButton");
const adminChatStatus = document.getElementById("adminChatStatus");
const logoutButton = document.getElementById("logoutButton");

let adminUser = null;
let currentConversation = null;
let realtimeChannel = null;

// CHECK ADMIN

async function checkAdmin() {
    const { data, error } = await supabaseClient.auth.getUser();

    if (error || !data.user) {
        window.location.href = "login.html";
        return null;
    }

    if (data.user.app_metadata?.role !== "admin") {
        alert("Access denied. Admin only.");
        window.location.href = "index.html";
        return null;
    }

    return data.user;
}

// LOAD CONVERSATIONS

async function loadConversations() {
    const { data, error } = await supabaseClient
        .from("conversations")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Load conversations error:", error);
        conversationList.textContent = "Unable to load conversations.";
        return;
    }

    conversationList.innerHTML = "";

    if (!data || data.length === 0) {
        conversationList.textContent = "No conversations yet.";
        return;
    }

    data.forEach((conversation, index) => {
        const entry = document.createElement("div");
        entry.className = "conversation-entry";

        const button = document.createElement("button");
        button.className = "conversation-item";

        if (currentConversation?.id === conversation.id) {
            button.classList.add("active");
        }

        const title = document.createElement("strong");
        title.textContent = `Conversation ${data.length - index}`;

        const status = document.createElement("small");
        status.textContent = conversation.status === "closed"
            ? "● Closed"
            : "● Open";

        button.appendChild(title);
        button.appendChild(status);

        button.addEventListener("click", () => {
            selectConversation(conversation);
        });

        // DELETE BUTTON

        const deleteButton = document.createElement("button");
        deleteButton.className = "delete-chat-button";
        deleteButton.textContent = "Delete";
        deleteButton.type = "button";

        deleteButton.addEventListener("click", (event) => {
            event.stopPropagation();
            deleteConversation(conversation);
        });

        entry.appendChild(button);
        entry.appendChild(deleteButton);

        conversationList.appendChild(entry);
    });
}

// DELETE CONVERSATION

async function deleteConversation(conversation) {
    const confirmed = confirm(
        "Are you sure you want to permanently delete this conversation and all its messages?"
    );

    if (!confirmed) return;

    // Delete messages first

    const { error: messageError } = await supabaseClient
        .from("messages")
        .delete()
        .eq("conversation_id", conversation.id);

    if (messageError) {
        console.error("Delete messages error:", messageError);
        alert("Unable to delete messages: " + messageError.message);
        return;
    }

    // Delete conversation

    const { error: conversationError } = await supabaseClient
        .from("conversations")
        .delete()
        .eq("id", conversation.id);

    if (conversationError) {
        console.error("Delete conversation error:", conversationError);
        alert("Unable to delete conversation: " + conversationError.message);
        return;
    }

    // Clear selected conversation if it was deleted

    if (currentConversation?.id === conversation.id) {
        currentConversation = null;

        if (realtimeChannel) {
            await supabaseClient.removeChannel(realtimeChannel);
            realtimeChannel = null;
        }

        adminChat.innerHTML = `
            <div class="admin-welcome">
                <h2>ThinkFirst Support</h2>
                <p>Select a conversation to begin.</p>
            </div>
        `;

        updateAdminStatus();
    }

    await loadConversations();

    alert("Conversation deleted successfully.");
}

// DISPLAY MESSAGE

function displayAdminMessage(message) {
    const wrapper = document.createElement("div");

    const isAdmin = message.sender_role === "admin";

    wrapper.className = isAdmin
        ? "admin-message admin"
        : "admin-message user";

    const bubble = document.createElement("div");
    bubble.className = "admin-bubble";

    const sender = document.createElement("div");
    sender.className = "admin-sender";
    sender.textContent = isAdmin ? "Support" : "User";

    const content = document.createElement("div");
    content.textContent = message.content;

    bubble.appendChild(sender);
    bubble.appendChild(content);
    wrapper.appendChild(bubble);

    adminChat.appendChild(wrapper);
}

// UPDATE STATUS

function updateAdminStatus() {
    const isClosed = currentConversation?.status === "closed";
    const noConversation = !currentConversation;

    adminMessageInput.disabled = isClosed || noConversation;
    adminSendButton.disabled = isClosed || noConversation;
    closeChatButton.disabled = isClosed || noConversation;

    adminMessageInput.placeholder = isClosed
        ? "This conversation is closed"
        : "Write your reply...";

    adminChatStatus.textContent = isClosed
        ? "This conversation has been closed."
        : noConversation
            ? "Select a conversation."
            : "Conversation is open.";

    adminChatStatus.className = isClosed ? "status-closed" : "";
}

// LOAD MESSAGES

async function loadMessages() {
    if (!currentConversation) return;

    adminChat.innerHTML = "";

    const { data, error } = await supabaseClient
        .from("messages")
        .select("*")
        .eq("conversation_id", currentConversation.id)
        .order("created_at", { ascending: true });

    if (error) {
        console.error("Load messages error:", error);
        adminChat.textContent = "Unable to load messages.";
        return;
    }

    if (!data || data.length === 0) {
        adminChat.innerHTML = `
            <div class="admin-welcome">
                <h2>New Conversation</h2>
                <p>No messages yet.</p>
            </div>
        `;
    } else {
        data.forEach(displayAdminMessage);
    }

    updateAdminStatus();
    adminChat.scrollTop = adminChat.scrollHeight;
}

// SELECT CONVERSATION

async function selectConversation(conversation) {
    currentConversation = { ...conversation };

    await loadMessages();
    await loadConversations();

    startAdminRealtime();
}

// REALTIME

function startAdminRealtime() {
    if (realtimeChannel) {
        supabaseClient.removeChannel(realtimeChannel);
    }

    if (!currentConversation) return;

    realtimeChannel = supabaseClient
        .channel("admin-" + currentConversation.id)

        .on(
            "postgres_changes",
            {
                event: "INSERT",
                schema: "public",
                table: "messages",
                filter: `conversation_id=eq.${currentConversation.id}`
            },
            (payload) => {
                displayAdminMessage(payload.new);
                adminChat.scrollTop = adminChat.scrollHeight;
            }
        )

        .on(
            "postgres_changes",
            {
                event: "UPDATE",
                schema: "public",
                table: "conversations",
                filter: `id=eq.${currentConversation.id}`
            },
            async (payload) => {
                currentConversation.status = payload.new.status;
                updateAdminStatus();
                await loadConversations();
            }
        )

        .subscribe();
}

// SEND ADMIN REPLY

adminChatForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!currentConversation) return;

    if (currentConversation.status === "closed") {
        alert("This conversation is closed.");
        return;
    }

    const content = adminMessageInput.value.trim();

    if (!content) return;

    adminSendButton.disabled = true;

    const { error } = await supabaseClient
        .from("messages")
        .insert({
            conversation_id: currentConversation.id,
            sender_id: adminUser.id,
            sender_role: "admin",
            content: content
        });

    if (error) {
        console.error("Reply error:", error);
        alert("Unable to send reply: " + error.message);
    } else {
        adminMessageInput.value = "";
    }

    updateAdminStatus();
});

// CLOSE CHAT

closeChatButton.addEventListener("click", async () => {
    if (!currentConversation) return;

    if (currentConversation.status === "closed") return;

    const confirmed = confirm(
        "Are you sure you want to close this conversation?"
    );

    if (!confirmed) return;

    const { data, error } = await supabaseClient
        .from("conversations")
        .update({ status: "closed" })
        .eq("id", currentConversation.id)
        .select()
        .single();

    if (error) {
        console.error("Close chat error:", error);
        alert("Unable to close conversation: " + error.message);
        return;
    }

    currentConversation = data;

    updateAdminStatus();
    await loadConversations();
});

// LOGOUT

logoutButton.addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
});

// INITIALISE

async function initialiseAdmin() {
    adminUser = await checkAdmin();

    if (!adminUser) return;

    await loadConversations();

    supabaseClient
        .channel("admin-conversation-list")
        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "conversations"
            },
            () => {
                loadConversations();
            }
        )
        .subscribe();

    updateAdminStatus();
}

initialiseAdmin();
