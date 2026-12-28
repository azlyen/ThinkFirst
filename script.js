
// ======================================
// THINKFIRST - SUPABASE CONNECTION
// ======================================

const SUPABASE_URL = "https://naevtjcrlegegjsensgt.supabase.co";

// Masukkan Publishable Key sebenar awak.
const SUPABASE_KEY = "sb_publishable_PiPeePJpnwnZz3e_zxYbww_UrLHAx9U";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// ======================================
// HTML ELEMENTS
// ======================================

const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const chatArea = document.getElementById("chatArea");
const newChat = document.getElementById("newChat");
const chatHistory = document.getElementById("chatHistory");

const sendButton = chatForm.querySelector('button[type="submit"]');

// ======================================
// CURRENT USER AND CONVERSATION
// ======================================

let currentUser = null;
let currentConversation = null;
let realtimeChannel = null;
let sendingMessage = false;

// ======================================
// WELCOME MESSAGE
// ======================================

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

// ======================================
// DISPLAY MESSAGE
// ======================================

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

// ======================================
// UPDATE CHAT STATUS
// ======================================

function updateChatStatusUI() {

    const isClosed =
        currentConversation?.status === "closed";

    messageInput.disabled = isClosed || !currentConversation;

    sendButton.disabled = isClosed || !currentConversation;

    messageInput.placeholder = isClosed
        ? "This conversation is closed."
        : "Message ThinkFirst Support...";

    const existingNotice =
        document.getElementById("closedNotice");

    if (existingNotice) {
        existingNotice.remove();
    }

    if (isClosed) {

        const notice = document.createElement("div");

        notice.id = "closedNotice";

        notice.innerHTML = `
            <strong>Conversation Closed</strong>
            <p>
                This conversation has been closed by our
                support team. Start a new chat if you need
                further assistance.
            </p>
        `;

        chatArea.appendChild(notice);

        chatArea.scrollTop = chatArea.scrollHeight;
    }
}

// ======================================
// LOAD CHAT HISTORY
// ======================================

async function loadChatHistory() {

    if (!currentUser) return;

    const { data, error } = await supabaseClient
        .from("conversations")
        .select("id, status, created_at")
        .eq("user_id", currentUser.id)
        .order("created_at", { ascending: false });

    if (error) {

        console.error("Chat history error:", error);

        chatHistory.innerHTML = `
            <p class="history-loading">
                Unable to load chat history.
            </p>
        `;

        return;
    }

    chatHistory.innerHTML = "";

    if (!data || data.length === 0) {

        chatHistory.innerHTML = `
            <p class="history-loading">
                No conversations yet.
            </p>
        `;

        return;
    }

    data.forEach((conversation, index) => {

        const item = document.createElement("button");

        item.className = "history-item";

        if (
            currentConversation &&
            currentConversation.id === conversation.id
        ) {
            item.classList.add("active");
        }

        const title = document.createElement("span");

        title.className = "history-name";

        title.textContent =
            "Conversation " + (data.length - index);

        const status = document.createElement("span");

        status.className =
            "history-status " + conversation.status;

        status.textContent =
            conversation.status === "closed"
                ? "Closed"
                : "Open";

        item.appendChild(title);
        item.appendChild(status);

        item.addEventListener("click", function() {
            selectConversation(conversation);
        });

        chatHistory.appendChild(item);
    });
}

// ======================================
// SELECT OLD CONVERSATION
// ======================================

async function selectConversation(conversation) {

    if (realtimeChannel) {

        await supabaseClient.removeChannel(realtimeChannel);

        realtimeChannel = null;
    }

    currentConversation = conversation;

    updateChatStatusUI();

    await loadMessages();

    await loadChatHistory();

    listenForReplies();

    console.log(
        "Selected conversation:",
        conversation.id
    );
}

// ======================================
// CREATE OR GET OPEN CONVERSATION
// ======================================

async function createOrGetConversation() {

    const { data: existingConversation, error: searchError } =
        await supabaseClient
            .from("conversations")
            .select("*")
            .eq("user_id", currentUser.id)
            .eq("status", "open")
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

    if (searchError) {

        console.error(searchError);

        alert("Unable to load conversation: " + searchError.message);

        return;
    }

    if (existingConversation) {

        currentConversation = existingConversation;

        return;
    }

    const { data, error } = await supabaseClient
        .from("conversations")
        .insert({
            user_id: currentUser.id,
            status: "open"
        })
        .select()
        .single();

    if (error) {

        console.error(error);

        alert("Unable to start chat: " + error.message);

        return;
    }

    currentConversation = data;
}

// ======================================
// LOAD CHAT MESSAGES
// ======================================

async function loadMessages() {

    if (!currentConversation) return;

    const { data, error } = await supabaseClient
        .from("messages")
        .select("*")
        .eq("conversation_id", currentConversation.id)
        .order("created_at", { ascending: true });

    if (error) {

        console.error("Load messages error:", error);

        alert("Unable to load messages: " + error.message);

        return;
    }

    chatArea.innerHTML = "";

    if (!data || data.length === 0) {

        showWelcome();

    } else {

        data.forEach(message => {

            addMessage(
                message.content,
                message.sender_role === "admin"
                    ? "support"
                    : "user"
            );

        });

    }

    updateChatStatusUI();
}

// ======================================
// SEND MESSAGE
// ======================================

async function sendMessage(text) {

    if (!currentConversation || !currentUser) return;

    if (sendingMessage) return;

    // Check status from Supabase
    const { data: conversation, error: statusError } =
        await supabaseClient
            .from("conversations")
            .select("status")
            .eq("id", currentConversation.id)
            .single();

    if (statusError) {

        console.error(statusError);

        alert("Unable to check chat status.");

        return;
    }

    currentConversation.status = conversation.status;

    updateChatStatusUI();

    if (conversation.status === "closed") {

        alert("This conversation has been closed.");

        return;
    }

    sendingMessage = true;

    const { error } = await supabaseClient
        .from("messages")
        .insert({
            conversation_id: currentConversation.id,
            sender_id: currentUser.id,
            sender_role: "user",
            content: text
        });

    sendingMessage = false;

    if (error) {

        console.error(error);

        alert("Message could not be sent: " + error.message);

        return;
    }

    messageInput.value = "";

    await loadMessages();
}

// ======================================
// REALTIME LISTENER
// ======================================

function listenForReplies() {

    if (!currentConversation) return;

    if (realtimeChannel) {

        supabaseClient.removeChannel(realtimeChannel);

    }

    const conversationId = currentConversation.id;

    realtimeChannel = supabaseClient
        .channel("guest-chat-" + conversationId)

        // Receive new messages
        .on(
            "postgres_changes",
            {
                event: "INSERT",
                schema: "public",
                table: "messages",
                filter: "conversation_id=eq." + conversationId
            },
            async () => {

                if (
                    currentConversation?.id === conversationId
                ) {
                    await loadMessages();
                }

            }
        )

        // Detect admin closing conversation
        .on(
            "postgres_changes",
            {
                event: "UPDATE",
                schema: "public",
                table: "conversations",
                filter: "id=eq." + conversationId
            },
            async (payload) => {

                if (
                    currentConversation?.id !== conversationId
                ) return;

                currentConversation.status =
                    payload.new.status;

                updateChatStatusUI();

                await loadChatHistory();

                console.log(
                    "Conversation status:",
                    payload.new.status
                );

            }
        )

        .subscribe((status) => {

            console.log("Realtime status:", status);

        });
}

// ======================================
// INITIALISE CHAT
// ======================================

async function initialiseChat() {

    console.log("Connecting to ThinkFirst...");

    const { data: { user }, error } =
        await supabaseClient.auth.getUser();

    if (error || !user) {

        window.location.href = "login.html";

        return;
    }

    currentUser = user;

    console.log(
        user.is_anonymous
            ? "Guest User"
            : "Registered User"
    );

    await createOrGetConversation();

    if (!currentConversation) return;

    await loadMessages();

    await loadChatHistory();

    listenForReplies();

    console.log("ThinkFirst chat ready!");
}

// ======================================
// SEND BUTTON
// ======================================

chatForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const text = messageInput.value.trim();

    if (!text) return;

    await sendMessage(text);

});

// ======================================
// NEW CHAT BUTTON
// ======================================

newChat.addEventListener("click", async function() {

    if (!currentUser) return;

    if (realtimeChannel) {

        await supabaseClient.removeChannel(realtimeChannel);

        realtimeChannel = null;
    }

    currentConversation = null;

    updateChatStatusUI();

    const { data, error } = await supabaseClient
        .from("conversations")
        .insert({
            user_id: currentUser.id,
            status: "open"
        })
        .select()
        .single();

    if (error) {

        alert("Unable to start new chat: " + error.message);

        return;
    }

    currentConversation = data;

    messageInput.value = "";

    showWelcome();

    updateChatStatusUI();

    await loadChatHistory();

    listenForReplies();

    console.log("New conversation started:", data.id);

});

// ======================================
// START THINKFIRST
// ======================================

initialiseChat();
