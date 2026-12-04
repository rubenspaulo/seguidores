const STORAGE_KEY = "ig_follow_manager_v1";

const state = {
  following: [],
  followers: [],
  closeFriends: [],
  decisions: {}, // { [username]: 'done' }
  activeTab: "only_them",
  search: "",
  actionFilter: "all",
  guideVisible: true,
  uploadVisible: true,
  statsVisible: true,
};

function saveToStorage() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      following: state.following,
      followers: state.followers,
      closeFriends: state.closeFriends,
      decisions: state.decisions,
    }),
  );
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    state.following = (parsed.following || []).filter(
      (x) => x && !isDeletedHandle(x.handle),
    );
    state.followers = (parsed.followers || []).filter(
      (x) => x && !isDeletedHandle(x.handle),
    );
    state.closeFriends = (parsed.closeFriends || []).filter(
      (x) => x && !isDeletedHandle(x.handle),
    );
    state.decisions = parsed.decisions || {};

    const hasLoadedLists =
      state.following.length > 0 ||
      state.followers.length > 0 ||
      state.closeFriends.length > 0;
    if (hasLoadedLists) {
      state.guideVisible = false;
      state.uploadVisible = false;
    }
  } catch (e) {
    console.warn("Falha ao ler localStorage:", e);
  }
}

function syncSectionVisibility() {
  const guidePanel = document.getElementById("guidePanel");
  const btnGuide = document.getElementById("btnToggleGuide");
  guidePanel.classList.toggle("hidden", !state.guideVisible);
  btnGuide.textContent = state.guideVisible
    ? "Ocultar instruções"
    : "Exibir instruções";

  const uploadPanel = document.getElementById("uploadPanel");
  const btnUpload = document.getElementById("btnToggleUpload");
  uploadPanel.classList.toggle("hidden", !state.uploadVisible);
  btnUpload.textContent = state.uploadVisible
    ? "Ocultar arquivos"
    : "Exibir arquivos";

  const statsSection = document.getElementById("statsSection");
  const btnStats = document.getElementById("btnToggleStats");
  statsSection.classList.toggle("hidden", !state.statsVisible);
  btnStats.textContent = state.statsVisible
    ? "Ocultar resumo"
    : "Exibir resumo";
}

function isDeletedHandle(handle) {
  if (!handle) return false;
  return /^_+deleted/i.test(handle.trim());
}

function cleanHandle(str) {
  if (!str) return "";
  const cleaned = str
    .trim()
    .replace(/^@+/, "")
    .replace(/^https?:\/\/(www\.)?instagram\.com\/_u\//i, "")
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .split("/")[0]
    .split("?")[0]
    .toLowerCase();

  if (!cleaned || isDeletedHandle(cleaned)) return "";
  return cleaned;
}

function sanitizeExtraName(rawName, handle) {
  const trimmed = (rawName || "").trim();
  if (!trimmed) return "";
  if (cleanHandle(trimmed) === handle) return "";
  return trimmed;
}

function parseInstagramHtml(htmlText) {
  const doc = new DOMParser().parseFromString(htmlText, "text/html");
  const itemsMap = new Map();

  doc.querySelectorAll("a[href]").forEach((a) => {
    const href = a.getAttribute("href") || "";
    if (!href.includes("instagram.com")) return;
    const handle = cleanHandle(href) || cleanHandle(a.textContent);
    if (!handle) return;

    if (!itemsMap.has(handle)) {
      itemsMap.set(handle, { handle, name: "" });
    }
  });

  doc.querySelectorAll("table").forEach((table) => {
    let handle = "";
    let name = "";
    table.querySelectorAll("tr").forEach((tr) => {
      const cells = tr.querySelectorAll("td");
      if (cells.length >= 2) {
        const label = cells[0].textContent.trim().toLowerCase();
        const val = cells[1].textContent.trim();
        if (label.includes("usuário") || label.includes("username")) {
          handle = cleanHandle(val);
        } else if (label === "nome" || label === "name") {
          name = val;
        }
      }
    });
    if (handle) {
      itemsMap.set(handle, {
        handle,
        name: sanitizeExtraName(name, handle),
      });
    }
  });

  return Array.from(itemsMap.values());
}

function parseInstagramJson(jsonText) {
  const data = JSON.parse(jsonText);
  const result = [];

  function walk(node) {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node === "object") {
      if (Array.isArray(node.string_list_data)) {
        node.string_list_data.forEach((entry) => {
          const handle = cleanHandle(entry.href || entry.value || node.title);
          if (handle) {
            result.push({
              handle,
              name: sanitizeExtraName(node.title, handle),
            });
          }
        });
      }
      Object.values(node).forEach(walk);
    }
  }

  walk(data);
  const map = new Map();
  result.forEach((item) => {
    if (!map.has(item.handle)) map.set(item.handle, item);
  });
  return Array.from(map.values());
}

async function readFiles(fileList) {
  const merged = new Map();
  for (const file of Array.from(fileList)) {
    const text = await file.text();
    const parsed = file.name.toLowerCase().endsWith(".json")
      ? parseInstagramJson(text)
      : parseInstagramHtml(text);

    parsed.forEach((item) => {
      if (isDeletedHandle(item.handle)) return;
      const prev = merged.get(item.handle);
      const cleanName = sanitizeExtraName(item.name, item.handle);
      merged.set(item.handle, {
        handle: item.handle,
        name: cleanName || prev?.name || "",
      });
    });
  }
  return Array.from(merged.values());
}

function buildCombinedProfiles() {
  const followingMap = new Map(state.following.map((x) => [x.handle, x]));
  const followersMap = new Map(state.followers.map((x) => [x.handle, x]));
  const cfSet = new Set(state.closeFriends.map((x) => x.handle));

  const allHandles = new Set([...followingMap.keys(), ...followersMap.keys()]);

  const profiles = [];
  allHandles.forEach((handle) => {
    if (isDeletedHandle(handle)) return;

    const isFollowing = followingMap.has(handle);
    const isFollower = followersMap.has(handle);
    const isCloseFriend = cfSet.has(handle);

    let relation = "only_them";
    if (isFollowing && isFollower) relation = "mutual";
    else if (isFollowing && !isFollower) relation = "only_me";
    else if (!isFollowing && isFollower) relation = "only_them";

    const info = followingMap.get(handle) || followersMap.get(handle) || {};
    profiles.push({
      handle,
      name: sanitizeExtraName(info.name, handle),
      isFollowing,
      isFollower,
      isCloseFriend,
      relation,
      decision: state.decisions[handle] === "done" ? "done" : "",
    });
  });

  profiles.sort((a, b) => {
    const aDone = a.decision === "done" ? 1 : 0;
    const bDone = b.decision === "done" ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;
    return a.handle.localeCompare(b.handle);
  });

  return profiles;
}

function updateStatusPills() {
  const sFing = document.getElementById("statusFollowing");
  const sFoll = document.getElementById("statusFollowers");
  const sCf = document.getElementById("statusCloseFriends");

  sFing.textContent = state.following.length
    ? `${state.following.length} perfis carregados`
    : "Não carregado";
  sFing.className = "status-pill" + (state.following.length ? " loaded" : "");

  sFoll.textContent = state.followers.length
    ? `${state.followers.length} perfis carregados`
    : "Não carregado";
  sFoll.className = "status-pill" + (state.followers.length ? " loaded" : "");

  sCf.textContent = state.closeFriends.length
    ? `${state.closeFriends.length} perfis carregados`
    : "Não carregado";
  sCf.className = "status-pill" + (state.closeFriends.length ? " loaded" : "");
}

function handleFilesLoaded() {
  const hasLoadedLists =
    state.following.length > 0 ||
    state.followers.length > 0 ||
    state.closeFriends.length > 0;
  if (hasLoadedLists) {
    state.guideVisible = false;
  }
  saveToStorage();
  render(buildCombinedProfiles());
}

function render(profiles) {
  updateStatusPills();

  const onlyThemCount = profiles.filter(
    (p) => p.relation === "only_them",
  ).length;
  const onlyMeCount = profiles.filter((p) => p.relation === "only_me").length;
  const mutualCount = profiles.filter((p) => p.relation === "mutual").length;
  const markedCount = profiles.filter((p) => p.decision === "done").length;

  document.getElementById("statsSection").innerHTML = `
        <div class="stat-box">
          <div class="num" style="color: var(--only-them)">${onlyThemCount}</div>
          <div class="lbl">Só te seguem</div>
        </div>
        <div class="stat-box">
          <div class="num" style="color: var(--only-me)">${onlyMeCount}</div>
          <div class="lbl">Só você segue</div>
        </div>
        <div class="stat-box">
          <div class="num" style="color: var(--mutual)">${mutualCount}</div>
          <div class="lbl">Mútuos</div>
        </div>
        <div class="stat-box">
          <div class="num">${markedCount}</div>
          <div class="lbl">OK</div>
        </div>
      `;

  syncSectionVisibility();

  const term = state.search.trim().toLowerCase().replace(/^@+/, "");
  const filtered = profiles.filter((p) => {
    if (state.activeTab !== "all" && p.relation !== state.activeTab)
      return false;
    if (state.actionFilter === "unmarked" && p.decision === "done")
      return false;
    if (state.actionFilter === "done" && p.decision !== "done") return false;
    if (!term) return true;
    return p.handle.includes(term) || p.name.toLowerCase().includes(term);
  });

  const listHeader = document.getElementById("listHeader");
  const filteredDoneCount = filtered.filter(
    (p) => p.decision === "done",
  ).length;
  listHeader.innerHTML = filtered.length
    ? `<span>Exibindo ${filtered.length} ${filtered.length === 1 ? "perfil" : "perfis"}</span><span>${filteredDoneCount} OK</span>`
    : "";

  const container = document.getElementById("listContainer");
  if (!filtered.length) {
    container.innerHTML = `
          <div class="empty">
            Nenhum perfil encontrado com os filtros atuais. Carregue seus arquivos HTML ou JSON acima para começar.
          </div>
        `;
    return;
  }

  const badgeMap = {
    only_them: '<span class="badge b-only-them">Só te segue</span>',
    only_me: '<span class="badge b-only-me">Só você segue</span>',
    mutual: '<span class="badge b-mutual">Mútuo</span>',
  };

  container.innerHTML = filtered
    .map(
      (p) => `
        <div class="row ${p.decision === "done" ? "is-done" : ""}">
          <div class="user-info">
            <div class="handle-line">
              <a
                href="https://www.instagram.com/${p.handle}/"
                target="_blank"
                rel="noopener noreferrer"
                onclick="markDoneOnOpen('${p.handle}')"
              >@${p.handle}</a>
              ${p.name ? `<span class="meta">${p.name}</span>` : ""}
              ${badgeMap[p.relation] || ""}
              ${p.isCloseFriend ? '<span class="badge b-cf">Amigos Próximos</span>' : ""}
            </div>
          </div>

          <div class="actions">
            <button
              type="button"
              class="btn-done ${p.decision === "done" ? "marked" : ""}"
              onclick="toggleDone('${p.handle}')"
            >${p.decision === "done" ? "✓ OK" : "OK"}</button>
          </div>
        </div>
      `,
    )
    .join("");
}

window.toggleDone = function (handle) {
  if (state.decisions[handle] === "done") {
    delete state.decisions[handle];
  } else {
    state.decisions[handle] = "done";
  }
  saveToStorage();
  render(buildCombinedProfiles());
};

window.markDoneOnOpen = function (handle) {
  if (state.decisions[handle] !== "done") {
    state.decisions[handle] = "done";
    saveToStorage();
    render(buildCombinedProfiles());
  }
};

document.getElementById("btnToggleGuide").addEventListener("click", () => {
  state.guideVisible = !state.guideVisible;
  syncSectionVisibility();
});

document.getElementById("btnToggleUpload").addEventListener("click", () => {
  state.uploadVisible = !state.uploadVisible;
  syncSectionVisibility();
});

document.getElementById("btnToggleStats").addEventListener("click", () => {
  state.statsVisible = !state.statsVisible;
  syncSectionVisibility();
});

document
  .getElementById("fileFollowing")
  .addEventListener("change", async (e) => {
    state.following = await readFiles(e.target.files);
    handleFilesLoaded();
  });

document
  .getElementById("fileFollowers")
  .addEventListener("change", async (e) => {
    state.followers = await readFiles(e.target.files);
    handleFilesLoaded();
  });

document
  .getElementById("fileCloseFriends")
  .addEventListener("change", async (e) => {
    state.closeFriends = await readFiles(e.target.files);
    handleFilesLoaded();
  });

document.querySelectorAll("#tabs button").forEach((btn) => {
  btn.addEventListener("click", () => {
    document
      .querySelectorAll("#tabs button")
      .forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.activeTab = btn.dataset.tab;
    render(buildCombinedProfiles());
  });
});

document.getElementById("searchInput").addEventListener("input", (e) => {
  state.search = e.target.value;
  render(buildCombinedProfiles());
});

document.getElementById("actionFilter").addEventListener("change", (e) => {
  state.actionFilter = e.target.value;
  render(buildCombinedProfiles());
});

document.getElementById("btnClearMarks").addEventListener("click", () => {
  if (!Object.keys(state.decisions).length) return;
  if (
    !confirm(
      "Remover todas as marcações de OK? Os perfis carregados continuam salvos.",
    )
  )
    return;
  state.decisions = {};
  saveToStorage();
  render(buildCombinedProfiles());
});

document.getElementById("btnClearData").addEventListener("click", () => {
  if (!confirm("Apagar os perfis salvos e as marcações locais?")) return;
  localStorage.removeItem(STORAGE_KEY);
  state.following = [];
  state.followers = [];
  state.closeFriends = [];
  state.decisions = {};
  state.guideVisible = true;
  state.uploadVisible = true;
  state.statsVisible = true;
  render([]);
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.warn("Service Worker não registrado:", err);
    });
  });
}

let deferredInstallPrompt = null;
const btnInstallApp = document.getElementById("btnInstallApp");
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone =
  window.matchMedia("(display-mode: standalone)").matches ||
  window.navigator.standalone === true;

if (isIos && !isStandalone) {
  btnInstallApp.classList.remove("hidden");
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  btnInstallApp.classList.remove("hidden");
});

btnInstallApp.addEventListener("click", async () => {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    btnInstallApp.classList.add("hidden");
    return;
  }
  if (isIos && !isStandalone) {
    alert(
      "No Safari do iPhone/iPad, toque em Compartilhar e depois em 'Adicionar à Tela de Início'.",
    );
  }
});

window.addEventListener("appinstalled", () => {
  btnInstallApp.classList.add("hidden");
});

loadFromStorage();
render(buildCombinedProfiles());
