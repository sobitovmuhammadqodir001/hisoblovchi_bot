(function () {
  var STORAGE_KEY = "xissobchi_admin_v1";
  var state = loadState();

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.ads)) {
        return parsed;
      }
    } catch (e) {}
    return { users: [], ads: [] };
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {}
  }

  var banner = document.getElementById("banner");
  function showBanner(msg, kind) {
    banner.textContent = msg;
    banner.className = "banner " + (kind || "ok");
    setTimeout(function () {
      banner.className = "banner hidden";
    }, 5000);
  }

  // Tab navigation
  var tabs = document.querySelectorAll(".tab");
  tabs.forEach(function (btn) {
    btn.addEventListener("click", function () {
      tabs.forEach(function (b) { b.classList.remove("active"); });
      btn.classList.add("active");
      var target = btn.getAttribute("data-tab");
      document.getElementById("tab-stats").classList.toggle("hidden", target !== "stats");
      document.getElementById("tab-users").classList.toggle("hidden", target !== "users");
      document.getElementById("tab-ads").classList.toggle("hidden", target !== "ads");
    });
  });

  function renderStats() {
    document.getElementById("kpi-users").textContent = String(state.users.length);
    document.getElementById("kpi-active").textContent = String(state.users.length);
    document.getElementById("kpi-ads").textContent = String(state.ads.length);

    var ul = document.getElementById("history-list");
    ul.textContent = "";
    if (state.ads.length === 0) {
      var empty = document.createElement("li");
      empty.className = "empty";
      empty.textContent = "Hozircha reklama yuborilmagan.";
      ul.appendChild(empty);
      return;
    }
    state.ads.slice(0, 10).forEach(function (ad) {
      var li = document.createElement("li");
      li.className = "history-item";
      li.textContent = ad.date + " — " + ad.sent + " ta foydalanuvchiga: " + ad.text.slice(0, 80);
      ul.appendChild(li);
    });
  }

  function renderUsers() {
    var q = (document.getElementById("u-search").value || "").trim().toLowerCase();
    var tbody = document.getElementById("users-tbody");
    var empty = document.getElementById("users-empty");
    tbody.textContent = "";

    var list = state.users.filter(function (u) {
      if (!q) return true;
      return u.name.toLowerCase().indexOf(q) !== -1 || u.id.indexOf(q) !== -1;
    });

    empty.classList.toggle("hidden", list.length > 0);
    list.forEach(function (u) {
      var tr = document.createElement("tr");
      var tdName = document.createElement("td");
      tdName.textContent = u.name;
      var tdId = document.createElement("td");
      tdId.textContent = u.id;
      var tdAct = document.createElement("td");
      var del = document.createElement("button");
      del.className = "btn-del";
      del.type = "button";
      del.textContent = "O'chirish";
      del.addEventListener("click", function () {
        state.users = state.users.filter(function (x) { return x.id !== u.id; });
        saveState();
        renderUsers();
        renderStats();
      });
      tdAct.appendChild(del);
      tr.appendChild(tdName);
      tr.appendChild(tdId);
      tr.appendChild(tdAct);
      tbody.appendChild(tr);
    });
  }

  document.getElementById("btn-add-user").addEventListener("click", function () {
    var name = (document.getElementById("u-name").value || "").trim();
    var id = (document.getElementById("u-id").value || "").replace(/\D/g, "");
    if (!name || !id) {
      showBanner("Ism va Telegram ID kiriting.", "err");
      return;
    }
    if (state.users.some(function (u) { return u.id === id; })) {
      showBanner("Bu ID allaqachon ro'yxatda bor.", "err");
      return;
    }
    state.users.unshift({ name: name, id: id });
    saveState();
    document.getElementById("u-name").value = "";
    document.getElementById("u-id").value = "";
    renderUsers();
    renderStats();
    showBanner("Foydalanuvchi qo'shildi: " + name, "ok");
  });

  document.getElementById("u-search").addEventListener("input", renderUsers);

  document.getElementById("btn-send-ad").addEventListener("click", async function () {
    var adminKey = (document.getElementById("ad-key").value || "").trim();
    var text = (document.getElementById("ad-text").value || "").trim();
    var btnText = (document.getElementById("ad-btn-text").value || "").trim();
    var btnUrl = (document.getElementById("ad-btn-url").value || "").trim();

    if (state.users.length === 0) {
      showBanner("Avval Foydalanuvchilar bo'limida kamida 1 ta Telegram ID qo'shing.", "err");
      return;
    }
    if (!adminKey || !text) {
      showBanner("Admin kalit (ADMIN_KEY) va reklama matnini kiriting.", "err");
      return;
    }

    var sendBtn = document.getElementById("btn-send-ad");
    sendBtn.disabled = true;
    sendBtn.textContent = "Yuborilmoqda...";

    try {
      var resp = await fetch("/api/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adminKey: adminKey,
          text: text,
          buttonText: btnText,
          buttonUrl: btnUrl,
          chatIds: state.users.map(function (u) { return u.id; })
        })
      });
      var data = await resp.json().catch(function () { return {}; });
      if (!resp.ok) {
        showBanner(data.error || "Yuborib bo'lmadi. Vercel sozlamalarini tekshiring.", "err");
      } else {
        state.ads.unshift({
          date: new Date().toLocaleString(),
          sent: data.sent || 0,
          failed: data.failed || 0,
          text: text
        });
        saveState();
        renderStats();
        document.getElementById("ad-text").value = "";
        showBanner("Yuborildi: " + (data.sent || 0) + " ta (xato: " + (data.failed || 0) + " ta).", "ok");
      }
    } catch (e) {
      showBanner("Serverga ulanib bo'lmadi. Saytni Vercel'ga yuklab ishlating.", "err");
    } finally {
      sendBtn.disabled = false;
      sendBtn.textContent = "Barcha ro'yxatdagilarga yuborish";
    }
  });

  renderStats();
  renderUsers();
})();
