// Every control's `name` is the setting it edits.
const PREVIEW_WIDTH = 280; // drawn at this width, then scaled down to its card

// Chrome reads the popup from disk every time, but keeps running the page
// scripts it loaded earlier. If the files are newer than the running version,
// reload the extension so pages get the same version as this popup.
fetch(chrome.runtime.getURL("manifest.json"))
  .then((response) => response.json())
  .then(({ version }) => {
    if (version !== chrome.runtime.getManifest().version) chrome.runtime.reload();
  });

const garlandCss = new CSSStyleSheet();
garlandCss.replaceSync(Garland.CSS);
document.adoptedStyleSheets = [garlandCss];

// ---- expand / collapse, remembered between openings ------------------------

const OPEN_KEY = "openSections";
const remembered = JSON.parse(localStorage.getItem(OPEN_KEY) ?? "{}");

function setOpen(button, open) {
  button.setAttribute("aria-expanded", open);
  document.getElementById(button.getAttribute("aria-controls")).classList.toggle("open", open);
}

function initExpander(button, openByDefault) {
  const id = button.getAttribute("aria-controls");
  setOpen(button, remembered[id] ?? openByDefault);
  button.addEventListener("click", () => {
    remembered[id] = button.getAttribute("aria-expanded") !== "true";
    setOpen(button, remembered[id]);
    localStorage.setItem(OPEN_KEY, JSON.stringify(remembered));
  });
}

// ---- car themes --------------------------------------------------------------

for (const [theme, { label }] of Object.entries(StreetSprites.CAR_THEMES)) {
  const card = document.createElement("label");
  card.className = "style";
  const radio = document.createElement("input");
  Object.assign(radio, { type: "radio", name: "carTheme", value: theme, className: "hidden" });
  const { image } = StreetSprites.car(theme, "pickup", 1, { turn: 0, braking: false, blinking: false }, false);
  image.style.width = `${image.width * 1.25}px`;
  const caption = document.createElement("span");
  caption.textContent = label;
  card.append(radio, image, caption);
  document.getElementById("car-themes").append(card);
}

// ---- garland groups --------------------------------------------------------

function styleCard(style, label) {
  const card = document.createElement("label");
  card.className = "style";
  const radio = document.createElement("input");
  Object.assign(radio, { type: "radio", name: "decorationStyle", value: style, className: "hidden" });
  const caption = document.createElement("span");
  caption.textContent = label;
  const preview = Garland.render({ style, size: "medium", width: PREVIEW_WIDTH });
  card.append(radio, preview, caption);
  return card;
}

const groups = Object.entries(Garland.GROUPS).map(([key, name]) => {
  const node = document.getElementById("group-template").content.firstElementChild.cloneNode(true);
  const button = node.querySelector(".expander");
  const body = node.querySelector(".collapse");
  body.id = `group-${key}`;
  button.setAttribute("aria-controls", body.id);
  node.querySelector(".group-name").textContent = name;
  for (const [style, { group, label }] of Object.entries(Garland.STYLES)) {
    if (group === key) node.querySelector(".styles").append(styleCard(style, label));
  }
  document.getElementById("style-groups").append(node);
  return { key, button, selected: node.querySelector(".group-selected") };
});

// ---- settings --------------------------------------------------------------

const controls = [...document.querySelectorAll("input[name]")];

for (const control of controls) {
  control.addEventListener("change", () => {
    MyExtSettings.save({ [control.name]: control.type === "checkbox" ? control.checked : control.value });
  });
}

let ready = false;

MyExtSettings.watch((settings) => {
  for (const control of controls) {
    const value = settings[control.name];
    control.checked = control.type === "checkbox" ? value : control.value === value;
  }
  document.getElementById("decoration-options").disabled = !settings.decorationsEnabled;
  document.getElementById("car-themes-block").hidden = !settings.streetCars;

  const current = Garland.STYLES[settings.decorationStyle] ?? Garland.STYLES.bulbs;
  for (const { key, button, selected } of groups) {
    selected.textContent = key === current.group ? current.label : "";
    if (!ready) initExpander(button, key === current.group);
  }
  if (!ready) {
    ready = true;
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("ready")));
  }
});
