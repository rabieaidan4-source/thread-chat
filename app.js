"use strict";

const CONTACTS_STORAGE_KEY = "kithra.contacts.v1";
const MAX_CONTACT_FILE_BYTES = 5 * 1024 * 1024;
const contactList = document.querySelector("#contactList");
const contactSearch = document.querySelector("#contactSearch");
const contactFileInput = document.querySelector("#contactFileInput");
const contactDialog = document.querySelector("#contactDialog");
const appShell = document.querySelector(".app-shell");
const toast = document.querySelector("#toast");

let contacts = loadContacts();
let activeContactId = null;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => toast.classList.remove("show"), 3200);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function createContactId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `contact-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeContact(record) {
  if (!record || typeof record !== "object") return null;
  const firstValue = (value) => (Array.isArray(value) ? value : [value])
    .map((item) => String(item || "").trim())
    .find(Boolean) || "";
  const emails = (Array.isArray(record.email) ? record.email : [record.email])
    .map((item) => String(item || "").trim());
  const phoneValue = firstValue(record.phone);
  const phone = /\d/.test(phoneValue) ? phoneValue : "";
  const validEmail = emails.find(isValidEmail) || "";
  const name = firstValue(record.name) || validEmail || phone;

  if (!name || (!validEmail && !phone)) return null;

  return {
    id: String(record.id || createContactId()),
    name,
    email: validEmail,
    phone,
    organization: String(record.organization || "").trim()
  };
}

function loadContacts() {
  try {
    const saved = localStorage.getItem(CONTACTS_STORAGE_KEY);
    if (!saved) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) throw new Error("Saved contacts are not a list.");
    return parsed.map(normalizeContact).filter(Boolean);
  } catch (error) {
    console.error("Could not load saved contacts.", error);
    showToast("Saved contacts could not be read. You can import them again.");
    return [];
  }
}

function saveContacts(nextContacts) {
  try {
    localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(nextContacts));
    return true;
  } catch (error) {
    console.error("Could not save contacts in this browser.", error);
    showToast("Contacts could not be saved in this browser. Check storage settings and try again.");
    return false;
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[character]);
}

function contactIdentity(contact) {
  if (contact.email) return `email:${contact.email.toLowerCase()}`;
  return `phone:${contact.phone.replace(/\D/g, "")}:${contact.name.toLowerCase()}`;
}

function addContacts(records) {
  const known = new Set(contacts.map(contactIdentity));
  const additions = [];

  records.forEach((record) => {
    const contact = normalizeContact(record);
    if (!contact) return;
    const identity = contactIdentity(contact);
    if (known.has(identity)) return;
    known.add(identity);
    additions.push(contact);
  });

  if (!additions.length) {
    showToast("No new contacts found. Check that the file includes names and email addresses or phone numbers.");
    return 0;
  }

  const nextContacts = [...contacts, ...additions].sort((a, b) => a.name.localeCompare(b.name));
  if (!saveContacts(nextContacts)) return 0;

  contacts = nextContacts;
  renderContacts(contactSearch.value);
  showToast(`${additions.length} contact${additions.length === 1 ? "" : "s"} added`);
  return additions.length;
}

function getInitials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function renderContacts(query = "") {
  const normalizedQuery = query.trim().toLowerCase();
  const visibleContacts = contacts.filter((contact) =>
    `${contact.name} ${contact.email} ${contact.phone} ${contact.organization}`.toLowerCase().includes(normalizedQuery)
  );
  const contactCount = document.querySelector("#contactCount");
  const emptyHeading = document.querySelector("#emptyHeading");
  const emptyDescription = document.querySelector("#emptyDescription");

  contactCount.textContent = contacts.length
    ? `${contacts.length} contact${contacts.length === 1 ? "" : "s"}`
    : "";
  emptyHeading.textContent = contacts.length ? "Choose someone to connect" : "Bring your people to Kithra";
  emptyDescription.textContent = contacts.length
    ? "Select a contact to see their details or compose an email."
    : "Choose contacts from your device or import a contacts file. Email addresses become ready to use.";

  if (!visibleContacts.length) {
    contactList.innerHTML = contacts.length
      ? '<p class="list-empty">No contacts match your search.</p>'
      : '<div class="list-empty"><p>No contacts yet</p><button data-action="pick-contacts" class="text-button">Choose device contacts</button><button data-action="import-contacts" class="text-button">Import a contacts file</button></div>';
    return;
  }

  contactList.innerHTML = visibleContacts.map((contact) => {
    const selected = contact.id === activeContactId;
    const secondary = contact.email || contact.phone || "Contact";
    const channels = [contact.email ? "@" : "", contact.phone ? "SMS" : ""].filter(Boolean).join(" ");
    return `
      <button class="conversation ${selected ? "active" : ""}" data-contact-id="${escapeHtml(contact.id)}" aria-label="Open contact ${escapeHtml(contact.name)}">
        <span class="avatar" aria-hidden="true">${escapeHtml(getInitials(contact.name))}</span>
        <span class="conversation-copy">
          <span class="conversation-name">${escapeHtml(contact.name)}</span>
          <span class="conversation-preview">${escapeHtml(secondary)}</span>
        </span>
        <span class="contact-indicator" aria-hidden="true">${channels}</span>
      </button>
    `;
  }).join("");
}

function renderActiveContact() {
  const contact = contacts.find((item) => item.id === activeContactId);
  const emptyState = document.querySelector("#contactEmptyState");
  const contactView = document.querySelector("#contactView");
  const profileCard = document.querySelector("#contactProfileCard");

  if (!contact) {
    activeContactId = null;
    emptyState.hidden = false;
    contactView.hidden = true;
    profileCard.hidden = true;
    return;
  }

  emptyState.hidden = true;
  contactView.hidden = false;
  profileCard.hidden = false;
  document.querySelector("#selectedAvatar").textContent = getInitials(contact.name);
  document.querySelector("#selectedName").textContent = contact.name;
  document.querySelector("#selectedSubtitle").textContent = contact.email || contact.phone || "Contact";
  document.querySelector("#profileAvatar").textContent = getInitials(contact.name);
  document.querySelector("#profileName").textContent = contact.name;
  document.querySelector("#profileContactMethod").textContent = contact.email || contact.phone || "No contact method saved";
  document.querySelector("#contactContentTitle").textContent = contact.email && contact.phone
    ? `Reach ${contact.name}`
    : contact.email
      ? `Email ${contact.name}`
      : `Text ${contact.name}`;
  const emailAddress = document.querySelector("#contactEmailAddress");
  emailAddress.textContent = contact.email;
  emailAddress.hidden = !contact.email;
  document.querySelector("#contactChannelHint").textContent = contact.email && contact.phone
    ? "Email opens in your mail app and text opens in your SMS app where supported. Messages aren’t sent or synced inside Kithra."
    : contact.email
      ? "Email opens in your mail app. Kithra does not read or sync your inbox."
      : "Text opens in your SMS app where supported. Kithra does not send or receive SMS inside this app.";

  const composeEmail = document.querySelector("#composeEmail");
  const composeSms = document.querySelector("#composeSms");
  if (contact.email) {
    const mailto = `mailto:${encodeURIComponent(contact.email)}?subject=${encodeURIComponent("Hello from Kithra")}`;
    composeEmail.href = mailto;
    composeEmail.hidden = false;
  } else {
    composeEmail.hidden = true;
  }

  const phoneNumber = document.querySelector("#contactPhoneNumber");
  phoneNumber.replaceChildren();
  if (contact.phone) {
    const phoneUri = contact.phone.replace(/[^\d+*#,;]/g, "");
    const phoneLink = document.createElement("a");
    phoneLink.href = `tel:${phoneUri}`;
    phoneLink.textContent = contact.phone;
    phoneNumber.append(phoneLink);
    phoneNumber.hidden = false;
    composeSms.href = `sms:${phoneUri.replace(/[^\d+]/g, "")}`;
    composeSms.hidden = false;
  } else {
    phoneNumber.hidden = true;
    composeSms.hidden = true;
  }
}

function selectContact(id) {
  activeContactId = id;
  renderContacts(contactSearch.value);
  renderActiveContact();
  if (window.innerWidth <= 760) appShell.classList.add("contact-open");
}

function splitCsv(text) {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted && character === "\"" && text[index + 1] === "\"") {
      value += "\"";
      index += 1;
    } else if (character === "\"") {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(value);
      value = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(value);
      if (row.some((cell) => cell.trim())) rows.push(row);
      row = [];
      value = "";
    } else {
      value += character;
    }
  }

  row.push(value);
  if (row.some((cell) => cell.trim())) rows.push(row);
  return rows;
}

function parseCsvContacts(text) {
  const rows = splitCsv(text.replace(/^\uFEFF/, ""));
  if (rows.length < 2) return [];

  const headers = rows[0].map((header) => header.trim().toLowerCase());
  const findValue = (row, pattern) => {
    const index = headers.findIndex((header) => pattern.test(header));
    return index >= 0 ? (row[index] || "").trim() : "";
  };
  const findMatchingValue = (row, pattern, isValid = () => true) => {
    for (let index = 0; index < headers.length; index += 1) {
      const value = row[index] ? row[index].trim() : "";
      if (pattern.test(headers[index]) && value && isValid(value)) return value;
    }
    return "";
  };

  return rows.slice(1).map((row) => {
    const fullName = findValue(row, /^(name|full name|display name)$/);
    const firstName = findValue(row, /^(given name|first name)$/);
    const middleName = findValue(row, /^middle name$/);
    const lastName = findValue(row, /^(family name|last name|surname)$/);
    const name = fullName || [firstName, middleName, lastName].filter(Boolean).join(" ");
    return {
      name,
      email: findMatchingValue(row, /e.?mail/, isValidEmail),
      phone: findMatchingValue(row, /phone|mobile|telephone/, (value) => /\d/.test(value)),
      organization: findMatchingValue(row, /^organization(\s+\d+)?\s*-\s*name$|^company(\s+\d+)?(\s+name)?$/)
    };
  });
}

function splitVCardValue(value) {
  const parts = [];
  let part = "";
  let escaped = false;
  for (const character of value) {
    if (escaped) {
      part += `\\${character}`;
      escaped = false;
    } else if (character === "\\") {
      escaped = true;
    } else if (character === ";") {
      parts.push(part);
      part = "";
    } else {
      part += character;
    }
  }
  parts.push(part);
  return parts;
}

function unescapeVCard(value) {
  return value.replace(/\\[nN]/g, "\n").replace(/\\([,;:\\])/g, "$1");
}

function parseVCardContacts(text) {
  const unfolded = [];
  text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n").forEach((line) => {
    if (/^[ \t]/.test(line) && unfolded.length) {
      unfolded[unfolded.length - 1] += line.slice(1);
    } else {
      unfolded.push(line);
    }
  });

  const cards = [];
  let current = null;
  unfolded.forEach((line) => {
    if (/^BEGIN:VCARD/i.test(line)) {
      current = { name: "", familyName: "", givenName: "", emails: [], phones: [], organization: "" };
      return;
    }
    if (/^END:VCARD/i.test(line)) {
      if (current) cards.push(current);
      current = null;
      return;
    }
    if (!current) return;

    const separator = line.indexOf(":");
    if (separator < 0) return;
    const key = line.slice(0, separator).split(";")[0].replace(/^item\d+\./i, "").toUpperCase();
    const value = line.slice(separator + 1);
    if (key === "FN") current.name = unescapeVCard(value);
    if (key === "N") {
      const parts = splitVCardValue(value).map(unescapeVCard);
      current.familyName = parts[0] || "";
      current.givenName = parts[1] || "";
    }
    if (key === "EMAIL") current.emails.push(unescapeVCard(value).trim());
    if (key === "TEL") current.phones.push(unescapeVCard(value).trim());
    if (key === "ORG") current.organization = unescapeVCard(value.split(";")[0]).trim();
  });

  return cards.map((card) => ({
    name: card.name || [card.givenName, card.familyName].filter(Boolean).join(" "),
    email: card.emails.find(isValidEmail) || "",
    phone: card.phones[0] || "",
    organization: card.organization
  }));
}

function readFileAsText(file) {
  if (typeof file.text === "function") return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error || new Error("The file could not be read."));
    reader.readAsText(file);
  });
}

async function importContactFile(file) {
  if (!file) return;
  if (file.size > MAX_CONTACT_FILE_BYTES) {
    showToast("Choose a contacts file smaller than 5 MB.");
    return;
  }

  try {
    const text = await readFileAsText(file);
    const extension = file.name.split(".").pop().toLowerCase();
    if (extension !== "vcf" && extension !== "csv") {
      showToast("Choose a CSV or vCard contacts file.");
      return;
    }
    const imported = extension === "vcf" ? parseVCardContacts(text) : parseCsvContacts(text);
    if (!imported.length) {
      showToast("No contacts were found. Choose a CSV or vCard with a name and email or phone.");
      return;
    }
    addContacts(imported);
  } catch (error) {
    console.error("Could not import contacts.", error);
    showToast("That contacts file could not be read. Try exporting it again as CSV or vCard.");
  } finally {
    contactFileInput.value = "";
  }
}

async function pickDeviceContacts() {
  const contactPicker = navigator.contacts;
  if (!contactPicker || typeof contactPicker.select !== "function") {
    showToast("Device contact selection is unavailable here. Import a CSV or vCard instead.");
    return;
  }

  try {
    const selected = await contactPicker.select(["name", "email", "tel"], { multiple: true });
    addContacts(selected.map((contact) => ({
      name: contact.name,
      email: contact.email,
      phone: contact.tel
    })));
  } catch (error) {
    if (error.name === "AbortError") return;
    console.error("Could not open the device contact picker.", error);
    showToast("Device contacts could not be opened. Check browser permissions or import a contacts file.");
  }
}

function openContactDialog() {
  const form = document.querySelector("#contactForm");
  form.reset();
  if (typeof contactDialog.showModal === "function") {
    contactDialog.showModal();
  } else {
    contactDialog.setAttribute("open", "");
  }
  document.querySelector("#contactNameInput").focus();
}

function closeContactDialog() {
  if (typeof contactDialog.close === "function" && contactDialog.open) {
    contactDialog.close();
  } else {
    contactDialog.removeAttribute("open");
  }
}

function removeActiveContact() {
  const contact = contacts.find((item) => item.id === activeContactId);
  if (!contact || !window.confirm(`Remove ${contact.name} from this browser?`)) return;
  const nextContacts = contacts.filter((item) => item.id !== contact.id);
  if (!saveContacts(nextContacts)) return;
  contacts = nextContacts;
  activeContactId = null;
  renderContacts(contactSearch.value);
  renderActiveContact();
  appShell.classList.remove("contact-open");
  showToast("Contact removed from this browser");
}

document.querySelectorAll('[data-action="import-contacts"]').forEach((button) => {
  button.addEventListener("click", () => {
    contactFileInput.value = "";
    contactFileInput.click();
  });
});

document.querySelectorAll('[data-action="pick-contacts"]').forEach((button) => {
  button.addEventListener("click", pickDeviceContacts);
});

document.querySelectorAll('[data-action="add-contact"]').forEach((button) => {
  button.addEventListener("click", openContactDialog);
});

contactFileInput.addEventListener("change", (event) => {
  importContactFile(event.target.files[0]);
});

contactList.addEventListener("click", (event) => {
  const contactButton = event.target.closest("[data-contact-id]");
  if (contactButton) {
    selectContact(contactButton.dataset.contactId);
    return;
  }
  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;
  if (actionButton.dataset.action === "pick-contacts") pickDeviceContacts();
  if (actionButton.dataset.action === "import-contacts") {
    contactFileInput.value = "";
    contactFileInput.click();
  }
});

contactSearch.addEventListener("input", (event) => renderContacts(event.target.value));

document.querySelector("#contactForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = document.querySelector("#contactNameInput").value.trim();
  const email = document.querySelector("#contactEmailInput").value.trim();
  const phone = document.querySelector("#contactPhoneInput").value.trim();
  if (email && !isValidEmail(email)) {
    showToast("Enter a valid email address.");
    return;
  }
  if (phone && !/\d/.test(phone)) {
    showToast("Enter a phone number containing digits.");
    return;
  }
  if (!email && !phone) {
    showToast("Add an email address or phone number.");
    return;
  }
  const normalizedPhone = phone.replace(/\D/g, "");
  const existing = contacts.find((contact) =>
    (email && contact.email.toLowerCase() === email.toLowerCase())
    || (normalizedPhone && contact.phone.replace(/\D/g, "") === normalizedPhone)
  );
  if (existing) {
    closeContactDialog();
    selectContact(existing.id);
    showToast("That person is already in your contacts.");
    return;
  }
  if (addContacts([{ name, email, phone }])) closeContactDialog();
});

document.querySelector("#closeContactDialog").addEventListener("click", closeContactDialog);
document.querySelector("#cancelContactDialog").addEventListener("click", closeContactDialog);
document.querySelector("#removeContactButton").addEventListener("click", removeActiveContact);
document.querySelector("#mobileBack").addEventListener("click", () => appShell.classList.remove("contact-open"));
contactDialog.addEventListener("click", (event) => {
  if (event.target === contactDialog) closeContactDialog();
});

renderContacts();
renderActiveContact();
