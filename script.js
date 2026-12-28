const SUPABASE_URL = "https://naevtjcrlegegjsensgt.supabase.co";
const SUPABASE_KEY = "sb_publishable_PiPeePJpnwnZz3e_zxYbww_UrLHAx9U";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const chatArea = document.getElementById("chatArea");
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const newChatButton = document.getElementById("newChat");
const chatHistory = document.getElementById("chatHistory");

let currentUser = null;
let currentConversation = null;
let realtimeChannel = null;

// GET CURRENT USER

async function getCurrentUser() {
    const { data, error } = await supabaseClient.auth.getUser();

    if (error || !data.user) {
        window.location.href = "login.html";
        return null;
    }

    return data.user;
}

// UPDATE CHAT STATUS

function updateChatStatusUI() {
    const isClosed = currentConversation?.status === "closed";
    const noConversation = !currentConversation;

    messageInput.disabled = isClosed || noConversation;
    sendButton.disabled = isClosed || noConversation;

    messageInput.placeholder = isClosed
        ? "This conversation is closed"
        : noConversation
            ? "Start a new chat to send a message"
            : "Type your message...";

    const existingNotice = document.getElementById("closedNotice");

    if (existingNotice) {
        existingNotice.remove();
    }

    if (isClosed) {
        const notice = document.createElement("div");
        notice.id = "closedNotice";
        notice.className = "closed-notice";
        notice.textContent = "This conversation has been closed by support.";
        chatArea.appendChild(notice);
    }
}

// WELCOME MESSAGE

function showWelcome() {
    chatArea.innerHTML = `
        <div class="welcome">
            <h2>Welcome to ThinkFirst!</h2>
            <p>How can we help you today?</p>
        </div>
    `;
}

// DISPLAY MESSAGE

function displayMessage(message) {
    const messageDiv = document.createElement("div");

    const isUser = message.sender_role === "user";

    messageDiv.className = isUser
        ? "message user"
        : "message admin";

    const bubble = document.createElement("div");
    bubble.className = "bubble";

    const sender = document.createElement("div");
    sender.className = "sender";
    sender.textContent = isUser ? "You" : "Support";

    const content = document.createElement("div");
    content.textContent = message.content;

    bubble.appendChild(sender);
    bubble.appendChild(content);
    messageDiv.appendChild(bubble);

    chatArea.appendChild(messageDiv);
}

// LOAD MESSAGES

async function loadMessages() {
    if (!currentConversation) return;

    chatArea.innerHTML = "";

    const { data, error } = await supabaseClient
        .from("messages")
        .select("*")
        .eq("conversation_id", currentConversation.id)
        .order("created_at", { ascending: true });

    if (error) {
        console.error("Load messages error:", error);
        chatArea.textContent = "Unable to load messages.";
        return;
    }

    if (!data || data.length === 0) {
        showWelcome();
    } else {
        data.forEach(displayMessage);
    }

    updateChatStatusUI();
    chatArea.scrollTop = chatArea.scrollHeight;
}

// LOAD CHAT HISTORY

async function loadChatHistory() {
    chatHistory.innerHTML = "";

    const { data, error } = await supabaseClient
        .from("conversations")
        .select("id, status, created_at")
        .eq("user_id", currentUser.id)
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Chat history error:", error);
        chatHistory.textContent = "Unable to load history.";
        return;
    }

    if (!data || data.length === 0) {
        chatHistory.innerHTML =
            '<p class="history-loading">No chat history yet.</p>';
        return;
    }

    data.forEach((conversation, index) => {
        const button = document.createElement("button");
        button.className = "history-item";

        if (currentConversation?.id === conversation.id) {
            button.classList.add("active");
        }

        const title = document.createElement("span");
        title.textContent = `Conversation ${data.length - index}`;

        const status = document.createElement("span");
        status.className = `history-status ${conversation.status}`;
        status.textContent = conversation.status === "closed"
            ? "Closed"
            : "Open";

        button.appendChild(title);
        button.appendChild(status);

        button.addEventListener("click", () => {
            selectConversation(conversation);
        });

        chatHistory.appendChild(button);
    });
}

// REALTIME LISTENER

function startRealtime() {
    if (realtimeChannel) {
        supabaseClient.removeChannel(realtimeChannel);
    }

    if (!currentConversation) return;

    realtimeChannel = supabaseClient
        .channel("conversation-" + currentConversation.id)

        .on(
            "postgres_changes",
            {
                event: "INSERT",
                schema: "public",
                table: "messages",
                filter: `conversation_id=eq.${currentConversation.id}`
            },
            (payload) => {
                displayMessage(payload.new);
                updateChatStatusUI();
                chatArea.scrollTop = chatArea.scrollHeight;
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
                updateChatStatusUI();
                await loadChatHistory();
            }
        )

        .subscribe();
}

// SELECT OLD CONVERSATION

async function selectConversation(conversation) {
    currentConversation = { ...conversation };

    await loadMessages();
    await loadChatHistory();

    startRealtime();
}

// CREATE NEW CONVERSATION

async function createNewConversation() {
    const { data, error } = await supabaseClient
        .from("conversations")
        .insert({
            user_id: currentUser.id,
            status: "open"
        })
        .select()
        .single();

    if (error) {
        console.error("Create conversation error:", error);
        alert("Unable to start chat: " + error.message);
        return;
    }

    currentConversation = data;

    await loadMessages();
    await loadChatHistory();

    startRealtime();
}

// SEND MESSAGE

chatForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const content = messageInput.value.trim();

    if (!content || !currentConversation) return;

    if (currentConversation.status === "closed") {
        alert("This conversation is closed. Please start a new chat.");
        updateChatStatusUI();
        return;
    }

    sendButton.disabled = true;

    const { error } = await supabaseClient
        .from("messages")
        .insert({
            conversation_id: currentConversation.id,
            sender_id: currentUser.id,
            sender_role: "user",
            content: content
        });

    if (error) {
        console.error("Send message error:", error);
        alert("Unable to send message: " + error.message);
    } else {
        messageInput.value = "";
    }

    sendButton.disabled = currentConversation.status === "closed";
});

// NEW CHAT BUTTON

newChatButton.addEventListener("click", async () => {
    await createNewConversation();
});

// INITIALISE WEBSITE

async function initialiseChat() {
    currentUser = await getCurrentUser();

    if (!currentUser) return;

    const { data, error } = await supabaseClient
        .from("conversations")
        .select("*")
        .eq("user_id", currentUser.id)
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .limit(1);

    if (error) {
        console.error("Initial conversation error:", error);
        alert("Unable to load conversation: " + error.message);
        return;
    }

    await loadChatHistory();

    if (data && data.length > 0) {
        currentConversation = data[0];
        await loadMessages();
        await loadChatHistory();
        startRealtime();
    } else {
        currentConversation = null;
        showWelcome();
        updateChatStatusUI();
    }
}

initialiseChat();
