let devToolsLoaded;
let scope;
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

searchBar.value = Ultraviolet.codec.xor.decode(localStorage.getItem('encodedUrl'));
lucide.createIcons();

const connection = new BareMux.BareMuxConnection("/baremux/worker.js");
(async () => {
  await connection.setTransport("/epoxy/index.mjs", [{ wisp: "wss://anura.pro/" }]);
  if (frame && frame.src && frame.src !== "about:blank") {
    frame.contentWindow.location.reload();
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

function fetchDomains() {
	return fetch('/data/b-list.json').then(response => response.json()).then(data => data.domains).catch(error => {
		console.error('Error fetching domains:', error);
		return [];
	});
}

function createDomainRegex(domains) {
	const escapedDomains = domains.map(domain => domain.replace(/\./g, '\\.'));
	return new RegExp(escapedDomains.join('|') + '(?=[/\\s]|$)', 'i');
}

searchBar.addEventListener("keydown", function(event) {
	if (event.key === 'Enter') {
		var inputUrl = searchBar.value.trim();
		searchBar.blur();
		fetchDomains().then(domains => {
			scope = '/assignments/';
			if (/^(https?|ftp):\/\/[^\s/$.?#].[^\s]*$/.test(inputUrl)) {
				document.getElementById('siteurl').src = scope + Ultraviolet.codec.xor.encode(inputUrl);
			} else {
				document.getElementById('siteurl').src = scope + Ultraviolet.codec.xor.encode(inputUrl.includes('.') ? 'https://' + inputUrl : 'https://www.google.com/search?q=' + encodeURIComponent(inputUrl));
			}
		});
	}
});

setTimeout(function() {
	var searchBarValue = document.getElementById('searchBar').value;
	if (searchBarValue.startsWith('https://')) {
		localStorage.setItem('encodedUrl', Ultraviolet.codec.xor.encode(searchBarValue));
	} else {
		// Blank URL, not saving
	}
}, 60000);

function forward() {
	frame.contentWindow.history.go(1);
}

function back() {
	frame.contentWindow.history.go(-1);
	setTimeout(() => {
		const currentSrc = frame.contentWindow.location.pathname;
		if (currentSrc === '/loading.html') {
			forward();
		}
	}, 500);
}

function reload() {
  frame.contentWindow.location.reload();
}

function devTools() {
  var siteIframe = document.getElementById('siteurl');
  if (siteIframe) {
    var innerDoc = siteIframe.contentDocument || siteIframe.contentWindow.document;
    var eruda = innerDoc.getElementById('eruda');
    if (!devToolsLoaded) {
      if (!eruda) {
        var erudaScript = document.createElement('script');
        erudaScript.src = "//cdn.jsdelivr.net/npm/eruda";
        erudaScript.onload = function() {
          var initScript = document.createElement('script');
          initScript.innerHTML = "eruda.init();eruda.show();";
          innerDoc.head.appendChild(initScript);
        };
        innerDoc.head.appendChild(erudaScript);
      }
    }
    else {
      if (eruda) {
        eruda.remove();
      }
    }
    devToolsLoaded = !devToolsLoaded;
  }
}

function openWindow() {
  var win = window.open();
  win.document.body.style.margin = "0";
  win.document.body.style.height = "100vh";
  var iframe = win.document.createElement("iframe");
  iframe.style.border = "none";
  iframe.style.width = "100%";
  iframe.style.height = "100%";
  iframe.style.margin = "0";
  iframe.src = 'https://' + window.location.hostname + scope + Ultraviolet.codec.xor.encode(document.getElementById('searchBar').value);
  win.document.body.appendChild(iframe);
}

function exit() {
  location.href = '/'
}

function hideBar() {
  var elements = ["menu", "sideBar", "urlBar"];
  elements.
