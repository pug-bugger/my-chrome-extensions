// Chrome reads the popup from disk every time, but keeps running the page
// scripts it loaded earlier. If the files are newer than the running version,
// reload the extension so pages get the same version as this popup.
fetch(chrome.runtime.getURL("manifest.json"))
  .then((response) => response.json())
  .then(({ version }) => {
    if (version !== chrome.runtime.getManifest().version) chrome.runtime.reload();
  });

const control = document.querySelector("input[name=enabled]");
control.addEventListener("change", () => MyExtSettings.save({ enabled: control.checked }));
MyExtSettings.watch(({ enabled }) => {
  control.checked = enabled;
});
