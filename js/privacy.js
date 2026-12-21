const CONSENT_KEY = "wtp_consent_v1";
const params = new URLSearchParams(location.search);

// Testing: privacy.html?reset clears the saved answer
if (params.has("reset")) {
  localStorage.removeItem(CONSENT_KEY);
  history.replaceState(null, "", "privacy.html");
}

// Already answered? Skip straight to the app
if (localStorage.getItem(CONSENT_KEY) && !params.has("reset")) {
  location.replace("index.html");
}

document.getElementById("btnAccept").addEventListener("click", () => {
  localStorage.setItem(CONSENT_KEY, "accepted");
  location.href = "index.html";
});

document.getElementById("btnDecline").addEventListener("click", () => {
  localStorage.setItem(CONSENT_KEY, "declined");
  location.href = "declined.html";
});