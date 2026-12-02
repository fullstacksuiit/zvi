// Lets visitors install the site as an app. Android and desktop Chrome give the site an install prompt.
// iPhones have none, so there the button shows how to add the site to the home screen by hand.
(function () {
  if ("serviceWorker" in navigator) {
    addEventListener("load", function () { navigator.serviceWorker.register("/sw.js"); });
  }

  var blocks = document.querySelectorAll("[data-install]");
  var isApp = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  var isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var installPrompt = null;
  var tip = null;

  function show(on) { blocks.forEach(function (block) { block.hidden = !on; }); }

  function openTip() {
    if (!tip) {
      tip = document.createElement("dialog");
      tip.className = "install-tip";
      tip.setAttribute("aria-labelledby", "install-tip-h");
      tip.innerHTML = '<h2 id="install-tip-h">Add Zain Ventures to your home screen</h2>'
        + '<ol><li>Tap <b>Share</b> <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="the Share icon"><path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg> in your browser.</li>'
        + "<li>Tap <b>Add to Home Screen</b>.</li></ol>"
        + '<form method="dialog"><button>Got it</button></form>';
      document.body.append(tip);
    }
    tip.showModal();
  }

  show(!isApp && isIos);
  addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    installPrompt = event;
    show(true);
  });
  addEventListener("appinstalled", function () { installPrompt = null; show(false); });
  blocks.forEach(function (block) {
    block.querySelector("button").addEventListener("click", function () {
      if (!installPrompt) return openTip();
      var prompt = installPrompt;
      installPrompt = null;
      prompt.prompt();
      // Chrome gives a prompt only once, so the button hides until Chrome offers a new one.
      prompt.userChoice.then(function () { show(false); });
    });
  });
})();
