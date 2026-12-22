// Load before React to avoid flashing the other palette on refresh.
document.documentElement.dataset.theme =
  localStorage.getItem("resolv-theme") === "light" ? "light" : "dark";
