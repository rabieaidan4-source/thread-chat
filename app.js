const conversations = [
  {
    id: "maya",
    name: "Maya Kim",
    handle: "@maya.k",
    initials: "MK",
    avatarClass: "avatar-maya",
    status: "Active now",
    preview: "Perfect, 5:30 works.",
    time: "2m",
    unread: 2,
    messages: [
      { from: "maya", text: "Hey! Did you get a chance to look at the project notes?", time: "10:32" },
      { from: "me", text: "Yes — the outline feels much clearer now. I added a few notes to the final section.", time: "10:34" },
      { from: "maya", text: "Nice. I was thinking we could review it together this afternoon.", time: "10:36" },
      { from: "me", text: "Sounds good. 5:30?", time: "10:38" },
      { from: "maya", text: "Perfect, 5:30 works.", time: "10:39" }
    ]
  },
  {
    id: "noah",
    name: "Noah Williams",
    handle: "@noahw",
    initials: "NW",
    avatarClass: "avatar-noah",
    status: "Online",
    preview: "Sharing the photos now",
    time: "18m",
    unread: 0,
    messages: [
      { from: "noah", text: "Those trails were worth the early start.", time: "09:48" },
      { from: "me", text: "The view from the ridge was unreal.", time: "09:52" },
      { from: "noah", text: "Sharing the photos now", time: "09:54" }
    ]
  },
  {
    id: "lina",
    name: "Lina Ortiz",
    handle: "@linao",
    initials: "LO",
    avatarClass: "avatar-lina",
    status: "Active 12m ago",
    preview: "Let’s keep Tuesday",
    time: "1h",
    unread: 0,
    messages: [
      { from: "lina", text: "Could we move lunch to Tuesday instead?", time: "Yesterday" },
      { from: "me", text: "Tuesday works. Same place?", time: "Yesterday" },
      { from: "lina", text: "Let’s keep Tuesday", time: "Yesterday" }
    ]
  },
  {
    id: "work",
    name: "Studio Team",
    handle: "8 members",
    initials: "ST",
    avatarClass: "avatar-work",
    status: "3 members online",
    preview: "Milo: Final deck is uploaded",
    time: "3h",
    unread: 4,
    messages: [
      { from: "maya", text: "The first round is ready for feedback.", time: "08:12" },
      { from: "noah", text: "I left comments in the deck.", time: "08:19" },
      { from: "maya", text: "Milo: Final deck is uploaded", time: "08:24" }
    ]
  },
  {
    id: "eli",
    name: "Eli Chen",
    handle: "@elichen",
    initials: "EC",
    avatarClass: "avatar-eli",
    status: "Active yesterday",
    preview: "I’ll send it over",
    time: "1d",
    unread: 0,
    messages: [
      { from: "eli", text: "The apartment is confirmed for Friday.", time: "Yesterday" },
      { from: "me", text: "Great, send me the address?", time: "Yesterday" },
      { from: "eli", text: "I’ll send it over", time: "Yesterday" }
    ]
  }
];

let activeConversation = conversations[0];

const conversationList = document.querySelector("#conversationList");
const messageList = document.querySelector("#messageList");
const messageForm = document.querySelector("#messageForm");
const messageInput = document.querySelector("#messageInput");
const searchInput = document.querySelector("#conversationSearch");
const appShell = document.querySelector(".app-shell");

function renderConversations(query = "") {
  const normalized = query.trim().toLowerCase();
  const visible = conversations.filter((chat) =>
    `${chat.name} ${chat.preview}`.toLowerCase().includes(normalized)
  );

  conversationList.innerHTML = visible.map((chat) => `
    <button class="conversation ${chat.id === activeConversation.id ? "active" : ""}" data-id="${chat.id}">
      <span class="avatar ${chat.avatarClass}">${chat.initials}</span>
      <span class="conversation-copy">
        <span class="conversation-name">${chat.name}</span>
        <span class="conversation-preview">${chat.preview}</span>
      </span>
      <span class="conversation-meta">${chat.time}</span>
      ${chat.unread ? `<span class="unread">${chat.unread}</span>` : ""}
    </button>
  `).join("");
}

function renderMessages() {
  messageList.innerHTML = `
    <div class="day-divider">Today</div>
    ${activeConversation.messages.map((message) => {
      const outgoing = message.from === "me";
      const avatarClass = outgoing ? "rail-avatar" : activeConversation.avatarClass;
      const initials = outgoing ? "RM" : activeConversation.initials;
      return `
        <div class="message-row ${outgoing ? "outgoing" : "incoming"}">
          ${outgoing ? "" : `<span class="avatar message-avatar ${avatarClass}">${initials}</span>`}
          <div class="message-bubble">
            ${escapeHtml(message.text)}
            <time class="message-time">${message.time}</time>
          </div>
        </div>
      `;
    }).join("")}
  `;
  messageList.scrollTop = messageList.scrollHeight;
}

function selectConversation(id) {
  activeConversation = conversations.find((chat) => chat.id === id) || conversations[0];
  activeConversation.unread = 0;
  document.querySelector("#chatName").textContent = activeConversation.name;
  document.querySelector("#chatStatus").textContent = activeConversation.status;
  document.querySelector("#profileName").textContent = activeConversation.name;
  document.querySelector("#profileHandle").textContent = activeConversation.handle;

  const chatAvatar = document.querySelector(".chat-person .avatar");
  const profileAvatar = document.querySelector(".profile-avatar");
  [chatAvatar, profileAvatar].forEach((avatar) => {
    avatar.className = `avatar ${avatar === profileAvatar ? "profile-avatar" : ""} ${activeConversation.avatarClass}`.trim();
    avatar.textContent = activeConversation.initials;
  });

  renderConversations(searchInput.value);
  renderMessages();
  if (window.innerWidth <= 760) appShell.classList.add("chat-open");
  messageInput.focus();
}

function escapeHtml(value) {
  const node = document.createElement("div");
  node.textContent = value;
  return node.innerHTML;
}

function showToast(text) {
  const toast = document.querySelector("#toast");
  toast.textContent = text;
  toast.classList.add("show");
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => toast.classList.remove("show"), 1800);
}

conversationList.addEventListener("click", (event) => {
  const conversation = event.target.closest(".conversation");
  if (conversation) selectConversation(conversation.dataset.id);
});

searchInput.addEventListener("input", (event) => renderConversations(event.target.value));

messageForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = messageInput.value.trim();
  if (!text) return;
  const now = new Date();
  activeConversation.messages.push({
    from: "me",
    text,
    time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  });
  activeConversation.preview = text;
  activeConversation.time = "now";
  messageInput.value = "";
  renderConversations(searchInput.value);
  renderMessages();
});

document.querySelector("#newChatButton").addEventListener("click", () => {
  showToast("Choose a person to start chatting");
});

document.querySelector("#mobileBack").addEventListener("click", () => {
  appShell.classList.remove("chat-open");
});

document.querySelectorAll(".rail-button").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".rail-button").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
  });
});

document.querySelectorAll(".profile-action").forEach((button) => {
  button.addEventListener("click", () => showToast(button.textContent.trim() + " updated"));
});

document.querySelector(".composer-action").addEventListener("click", () => showToast("Attachment picker opened"));
document.querySelector(".emoji-button").addEventListener("click", () => {
  messageInput.value += " 🙂";
  messageInput.focus();
});

renderConversations();
renderMessages();
