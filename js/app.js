const STORAGE_KEY = "ig_follow_manager_v1";

const state = {
  following: [],
  followers: [],
  closeFriends: [],
  decisions: {}, // { [username]: 'done' }
  activeTab: "only_me",
  search: "",
  actionFilter: "all",
  guideVisible: false,
  uploadVisible: false,
  menuOpen: false,
};

function hasStoredProfiles() {
  return (
    state.following.length > 0 ||
    state.followers.length > 0 ||
    state.closeFriends.length > 0
  );
}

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

    if (hasStoredProfiles()) {
      state.uploadVisible = false;
      state.guideVisible = false;
      state.activeTab = "only_me";
    }
  } catch (e) {
    console.warn("Falha ao ler localStorage:", e);
  }
}

function syncTabsScrollHint() {
  const wrap = document.getElementById("tabsWrap");
  const tabs = document.getElementById("tabs");
  if (!wrap || !tabs) return;
  const hasOverflowRight =
    tabs.scrollWidth - tabs.clientWidth - tabs.scrollLeft > 4;
  wrap.classList.toggle("has-more-right", hasOverflowRight);
}

function syncUiState() {
  const hasData = hasStoredProfiles();

  // CTA na página apenas antes da primeira importação
  const importCtaBanner = document.getElementById("importCtaBanner");
  importCtaBanner.classList.toggle("hidden", hasData);

  const btnOpenImportCta = document.getElementById("btnOpenImportCta");
  btnOpenImportCta.setAttribute("aria-expanded", String(state.uploadVisible));

  // "Atualizar arquivos" no menu de três pontos apenas após importação
  const btnMenuUpdateFiles = document.getElementById("btnMenuUpdateFiles");
  btnMenuUpdateFiles.classList.toggle("hidden", !hasData);

  // Visibilidade da seção de importação
  const uploadPanel = document.getElementById("uploadPanel");
  uploadPanel.classList.toggle("hidden", !state.uploadVisible);

  // Acordeão de instruções dentro da seção de importação
  const guideContent = document.getElementById("guideContent");
  const btnGuide = document.getElementById("btnToggleGuide");
  guideContent.classList.toggle("hidden", !state.guideVisible);
  btnGuide.setAttribute("aria-expanded", String(state.guideVisible));

  // Menu de três pontos
  const dropdown = document.getElementById("moreDropdown");
  const btnMore = document.getElementById("btnMoreOptions");
  dropdown.classList.toggle("hidden", !state.menuOpen);
  btnMore.setAttribute("aria-expanded", String(state.menuOpen));

  // Abas ativas
  document.querySelectorAll("#tabs button").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.tab === state.activeTab);
  });

  syncTabsScrollHint();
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
  if (hasStoredProfiles()) {
    state.guideVisible = false;
    state.activeTab = "only_me";
  }
  saveToStorage();
  render(buildCombinedProfiles());
}

function render(profiles) {
  updateStatusPills();

  const onlyMeCount = profiles.filter((p) => p.relation === "only_me").length;
  const onlyThemCount = profiles.filter(
    (p) => p.relation === "only_them",
  ).length;
  const mutualCount = profiles.filter((p) => p.relation === "mutual").length;
  const markedCount = profiles.filter((p) => p.decision === "done").length;

  document.getElementById("statsSection").innerHTML = `
    <div class="stat-card">
      <div class="stat-value stat-no-follow-back">${onlyMeCount}</div>
      <div class="stat-label">Não te seguem</div>
    </div>
    <div class="stat-card">
      <div class="stat-value stat-only-them">${onlyThemCount}</div>
      <div class="stat-label">Só te seguem</div>
    </div>
    <div class="stat-card">
      <div class="stat-value stat-mutual">${mutualCount}</div>
      <div class="stat-label">Mútuos</div>
    </div>
    <div class="stat-card">
      <div class="stat-value stat-reviewed">${markedCount}</div>
      <div class="stat-label">Revisados</div>
    </div>
  `;

  syncUiState();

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
    ? `<span>Exibindo ${filtered.length} ${filtered.length === 1 ? "perfil" : "perfis"}</span><span>${filteredDoneCount} ${filteredDoneCount === 1 ? "revisado" : "revisados"}</span>`
    : "";

  const container = document.getElementById("listContainer");
  if (!filtered.length) {
    container.innerHTML = `
      <div class="empty">
        ${
          hasStoredProfiles()
            ? "Nenhum perfil encontrado com os filtros atuais."
            : "Nenhum perfil carregado ainda. Importe seus arquivos HTML ou JSON do Instagram acima para começar."
        }
      </div>
    `;
    return;
  }

  const badgeMap = {
    only_me: '<span class="badge badge-no-follow-back">Não te segue</span>',
    only_them: '<span class="badge badge-only-them">Só te segue</span>',
    mutual: '<span class="badge badge-mutual">Mútuo</span>',
  };

  container.innerHTML = filtered
    .map(
      (p) => `
      <div class="profile-row ${p.decision === "done" ? "is-done" : ""}">
        <div class="profile-info">
          <div class="profile-handle-line">
            <a
              href="https://www.instagram.com/${p.handle}/"
              target="_blank"
              rel="noopener noreferrer"
              onclick="markDoneOnOpen('${p.handle}')"
            >@${p.handle}</a>
            ${p.name ? `<span class="profile-meta">${p.name}</span>` : ""}
            ${badgeMap[p.relation] || ""}
            ${p.isCloseFriend ? '<span class="badge badge-close-friends">Amigos Próximos</span>' : ""}
          </div>
        </div>

        <div class="profile-actions">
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

// Botão de destaque na página antes da primeira importação
document.getElementById("btnOpenImportCta").addEventListener("click", () => {
  state.uploadVisible = true;
  syncUiState();
  document
    .getElementById("uploadPanel")
    .scrollIntoView({ behavior: "smooth", block: "nearest" });
});

// Botão Fechar dentro da seção de importação
document.getElementById("btnCloseUpload").addEventListener("click", () => {
  state.uploadVisible = false;
  syncUiState();
});

// Acordeão "Como importar meus arquivos?"
document.getElementById("btnToggleGuide").addEventListener("click", () => {
  state.guideVisible = !state.guideVisible;
  syncUiState();
});

// Menu de três pontos
document.getElementById("btnMoreOptions").addEventListener("click", (e) => {
  e.stopPropagation();
  state.menuOpen = !state.menuOpen;
  syncUiState();
});

document.addEventListener("click", (e) => {
  if (!state.menuOpen) return;
  const wrap = document.getElementById("moreMenuWrap");
  if (wrap && !wrap.contains(e.target)) {
    state.menuOpen = false;
    syncUiState();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && state.menuOpen) {
    state.menuOpen = false;
    syncUiState();
  }
});

// Inputs de arquivo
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

// Abas, rolagem horizontal e filtros
document.querySelectorAll("#tabs button").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.activeTab = btn.dataset.tab;
    render(buildCombinedProfiles());
  });
});

document
  .getElementById("tabs")
  .addEventListener("scroll", syncTabsScrollHint, { passive: true });
window.addEventListener("resize", syncTabsScrollHint);

document.getElementById("searchInput").addEventListener("input", (e) => {
  state.search = e.target.value;
  render(buildCombinedProfiles());
});

document.getElementById("actionFilter").addEventListener("change", (e) => {
  state.actionFilter = e.target.value;
  render(buildCombinedProfiles());
});

// Ações do menu Mais opções
document.getElementById("btnMenuUpdateFiles").addEventListener("click", () => {
  state.menuOpen = false;
  state.uploadVisible = true;
  syncUiState();
  document
    .getElementById("uploadPanel")
    .scrollIntoView({ behavior: "smooth", block: "nearest" });
});

document.getElementById("btnClearMarks").addEventListener("click", () => {
  state.menuOpen = false;
  syncUiState();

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
  state.menuOpen = false;
  syncUiState();

  if (!confirm("Apagar os perfis salvos e as marcações locais?")) return;
  localStorage.removeItem(STORAGE_KEY);
  state.following = [];
  state.followers = [];
  state.closeFriends = [];
  state.decisions = {};
  state.activeTab = "only_me";
  state.guideVisible = false;
  state.uploadVisible = false;
  render([]);
});

// Service Worker & PWA Install FAB
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.warn("Service Worker não registrado:", err);
    });
  });
}

let deferredInstallPrompt = null;
const installFabWrap = document.getElementById("installFabWrap");
const btnInstallApp = document.getElementById("btnInstallApp");
const btnDismissInstall = document.getElementById("btnDismissInstall");
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
const isStandalone =
  window.matchMedia("(display-mode: standalone)").matches ||
  window.navigator.standalone === true;

if (isIos && !isStandalone) {
  installFabWrap.classList.remove("hidden");
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  installFabWrap.classList.remove("hidden");
});

btnInstallApp.addEventListener("click", async () => {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installFabWrap.classList.add("hidden");
    return;
  }
  if (isIos && !isStandalone) {
    alert(
      "No Safari do iPhone/iPad, toque em Compartilhar e depois em 'Adicionar à Tela de Início'.",
    );
  }
});

btnDismissInstall.addEventListener("click", () => {
  installFabWrap.classList.add("hidden");
});

window.addEventListener("appinstalled", () => {
  installFabWrap.classList.add("hidden");
});

loadFromStorage();
render(buildCombinedProfiles());