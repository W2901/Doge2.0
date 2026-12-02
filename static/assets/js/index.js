const form = document.querySelector("form");
const input = document.querySelector("input");

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const value = input.value.trim();
  if (!value) return;

  if (!("serviceWorker" in navigator)) {
    alert("Service workers aren't supported in this browser (or this page isn't served over HTTPS).");
    return;
  }

  try {
    await navigator.serviceWorker.register("/lab.js", {
      scope: "/assignments/",
    });
    localStorage.setItem("encodedUrl", __uv$config.encodeUrl(toUrl(value)));
    location.href = "/mastery";
  } catch (err) {
    console.error("Service worker registration failed:", err);
    alert("Something went wrong starting up. Check the console for details.");
  }
});

// Turns whatever was typed into a full URL, or a search URL if it isn't one.
function toUrl(val) {
  // Already has a scheme
  if (/^https?:\/\//i.test(val)) return val;

  // Looks like a hostname: no spaces, contains a dot, parses as a valid URL
  if (!/\s/.test(val) && val.includes(".")) {
    try {
      const url = new URL("https://" + val);
      return url.href;
    } catch {
      // not a valid URL, fall through to search
    }
  }

  return "https://www.google.com/search?q=" + encodeURIComponent(val);
}
