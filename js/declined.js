document.getElementById("btnChange").addEventListener("click", () => {
  localStorage.removeItem("wtp_consent_v1");
  location.href = "privacy.html";
});