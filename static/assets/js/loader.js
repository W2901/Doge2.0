let scope = '/assignments/'; // keep in sync with your service worker scope / __uv$config.prefix
const searchBar = document.querySelector(".input");
const urlBar = document.querySelector('#urlBar');
const sideBar = document.getElementById("sidebar");
const menu = document.getElementById('menu');
const frame = document.getElementById('siteurl');
const selectedTheme = localStorage.getItem('selectedOption');
const vercelCheck = localStorage.getItem('isVercel');
var leaveConf = localStorage.getItem("leaveConfirmation");

if (leaveConf === "enabled") {
    window.onbeforeunload = function (e) {
        const confirmationMessage = "Are you sure you want to leave this page?";
        (e || window.event).returnValue = confirmationMessage;
        return confirmationMessage;
    };

    setTimeout(() => {
        console.log('onbeforeunload handler engaged after page load.');
    }, 500);
}

// Don't crash if nothing is saved yet
try {
    const savedUrl = localStorage.getItem('encodedUrl');
    searchBar.value = savedUrl ? Ultraviolet.codec.xor.decode(savedUrl) : '';
} catch (err) {
    console.error('Could not restore saved URL:', err);
    searchBar.value = '';
}

if (window.lucide) lucide.createIcons();

const connection = new BareMux.BareMuxConnection("/baremux/worker.js");
(async () => {
  try {
    await connection.setTransport("/epoxy/index.mjs", [{ wisp: "wss://anura.pro/" }]);
    if (frame && frame.src && frame.src !== "about:blank") {
      frame.contentWindow.location.reload();
    }
  } catch (err) {
    console.error('Failed to set transport:', err);
  }
})();

const themeStyles = {
  deepsea: { background: "rgb(6, 22, 35)" },
  equinox: { backgroundImage: "url('/assets/img/topographic_splash.webp')" },
  swamp: { background: "rgb(12, 43, 22)" },
  starry: { background: "rgb(63, 3, 53)" },
  magma: { background: "rgb(31, 26, 26)" },
  sunset: { background: "rgb(29, 21, 27)" },
  midnight: { background: "rgb(27, 27, 27)" },
  default: { background: "rgb(6, 22, 35)" }
};

const selectedStyle = themeStyles[selectedTheme] || themeStyles.default;
if (selectedStyle.background) {
  searchBar.style.background = selectedStyle.background;
}
if (selectedStyle.backgroundImage) {
  urlBar.style.backgroundImage = selectedStyle.backgroundImage;
}

document.getElementById('tabs').addEventListener('click', function() {
  sideBar.style.display = sideBar.style.display === "block" ? "none" : "block";
  if (sideBar.style.display === 'block') {
    menu.style.display = 'none';
  }
});
document.getElementById('more').addEventListener('click', function() {
	menu.style.display = menu.style.display === "block" ? "none" : "block";
	if (menu.style.display === 'block') {
		sideBar.style.display = 'none';
	}
});

// Turns typed input into a full URL, or a search URL if it isn't one
function toUrl(val) {
	val = val.trim();
	if (/^https?:\/\//i.test(val)) return val;
	if (!/\s/.test(val) && val.includes('.')) {
		try {
			return new URL('https://' + val).href;
		} catch (e) {
			// not a valid URL, fall through to search
		}
	}
	return 'https://duckduckgo.com/?q=' + encodeURIComponent(val);
}

function navigate(raw) {
	var inputUrl = (raw || '').trim();
	if (!inputUrl) return;
	frame.src = scope + Ultraviolet.codec.xor.encode(toUrl(inputUrl));
}

searchBar.addEventListener("keydown", function(event) {
	if (event.key === 'Enter') {
		searchBar.blur();
		navigate(searchBar.value);
	}
});

setInterval(function() {
	var searchBarValue = searchBar.value.trim();
	if (searchBarValue.startsWith('https://')) {
		localStorage.setItem('encodedUrl', Ultraviolet.codec.xor.encode(searchBarValue));
	}
}, 60000);

function forward() {
	frame.contentWindow.history.go(1);
}

function back() {
	frame.contentWindow.history.go(-1);
	setTimeout(() => {
		try {
			const currentSrc = frame.contentWindow.location.pathname;
			if (currentSrc === '/loading.html') {
				forward();
			}
		} catch (e) {
			// frame is on a page we can't read; ignore
		}
	}, 500);
}

function reload() {
  frame.contentWindow.location.reload();
}

function devTools() {
  var win = frame.contentWindow;
  var innerDoc = frame.contentDocument || win.document;
  if (!win || !innerDoc) return;

  // Eruda already loaded in this page: toggle it
  if (win.eruda) {
    if (win.eruda._isInit) {
      win.eruda.destroy();
    } else {
      win.eruda.init();
      win.eruda.show();
    }
    return;
  }

  var erudaScript = innerDoc.createElement('script');
  erudaScript.src = "https://cdn.jsdelivr.net/npm/eruda";
  erudaScript.onload = function() {
    win.eruda.init();
    win.eruda.show();
  };
  innerDoc.head.appendChild(erudaScript);
}

function openWindow() {
  var win = window.open();
  if (!win) {
    alert('Pop-up was blocked. Allow pop-ups for this site and try again.');
    return;
  }
  win.document.body.style.margin = "0";
  win.document.body.style.height = "100vh";
  var iframe = win.document.createElement("iframe");
  iframe.style.border = "none";
  iframe.style.width = "100%";
  iframe.style.height = "100%";
  iframe.style.margin = "0";
  iframe.src = location.origin + scope + Ultraviolet.codec.xor.encode(toUrl(searchBar.value || ''));
  win.document.body.appendChild(iframe);
}

function exit() {
  window.onbeforeunload = null; // don't prompt on our own exit button
  location.href = '/';
}

function hideBar() {
  var elements = ["menu", "sidebar", "urlBar"];
  elements.forEach(function(id) {
    var el = document.getElementById(id);
    if (el) el.style.display = "none";
  });
}
