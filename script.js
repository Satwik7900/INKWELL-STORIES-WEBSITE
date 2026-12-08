"use strict";
/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
const mine = () => store.get("inkwell_mine", []);
const allStories = () => STORIES.concat(mine());
const catList = () => [...new Set(allStories().map(s => s.category))].sort();

function storyCard(s) {
  const card = document.createElement("article");           // DOM manipulation
  card.className = "card";
  const tag = document.createElement("span"); tag.className = "tag"; tag.textContent = s.category;
  const h = document.createElement("h3"); h.textContent = s.title;
  const m = document.createElement("p"); m.className = "meta";
  m.textContent = "by " + s.author + " | " + s.chapters.length + " chapter" + (s.chapters.length > 1 ? "s" : "");
  const p = document.createElement("p"); p.textContent = s.summary;
  const a = document.createElement("a"); a.className = "btn"; a.href = "read.html?id=" + encodeURIComponent(s.id); a.textContent = "Read story";
  card.append(tag, h, m, p, a);
  return card;
}

/* ---------- Feature 1: dark / night mode (all pages) ---------- */
function initTheme() {
  const btn = $("themeBtn");
  const apply = on => { document.body.classList.toggle("dark", on); btn.textContent = on ? "Day mode" : "Night mode"; };
  apply(store.get("inkwell_dark", false));
  btn.addEventListener("click", () => { const on = !document.body.classList.contains("dark"); store.set("inkwell_dark", on); apply(on); });
}

/* ---------- Home: featured stories, stats, random pick ---------- */
function initHome() {
  const list = allStories();
  list.slice(0, 3).forEach(s => $("featured").appendChild(storyCard(s)));
  $("statStories").textContent = list.length;
  $("statChapters").textContent = list.reduce((n, s) => n + s.chapters.length, 0);
  $("statCats").textContent = catList().length;
  /* Feature 2: random story picker */
  $("surpriseBtn").addEventListener("click", () => {
    const s = list[Math.floor(Math.random() * list.length)];
    $("surprise").innerHTML = "Try <a href='read.html?id=" + encodeURIComponent(s.id) + "'></a> in " + s.category + ".";
    $("surprise").querySelector("a").textContent = s.title;
  });
}

/* ---------- Feature 3: category filter + live search ---------- */
function initCategories() {
  let cat = "All";
  const render = () => {
    const q = $("search").value.trim().toLowerCase();
    const res = allStories().filter(s => (cat === "All" || s.category === cat) &&
      (s.title + " " + s.author).toLowerCase().includes(q));
    $("results").replaceChildren(...res.map(storyCard));
    $("count").textContent = res.length ? res.length + " stories found" : "No stories match. Try another category or search term.";
  };
  ["All", ...catList()].forEach(c => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "chip" + (c === "All" ? " on" : ""); b.textContent = c;
    b.addEventListener("click", () => {
      cat = c; document.querySelectorAll(".chip").forEach(x => x.classList.toggle("on", x === b)); render();
    });
    $("chips").appendChild(b);
  });
  $("search").addEventListener("input", render);
  render();
  const rows = catList().map(c => {
    const l = allStories().filter(s => s.category === c);
    return "<tr><td>" + c + "</td><td>" + l.length + "</td><td>" + l.reduce((n, s) => n + s.chapters.length, 0) + "</td></tr>";
  });
  $("catTable").innerHTML = rows.join("");
  /* XML well-formedness check using DOMParser */
  $("xmlBtn").addEventListener("click", async () => {
    const out = $("xmlOut");
    try {
      const txt = await (await fetch("data/stories.xml")).text();
      const doc = new DOMParser().parseFromString(txt, "application/xml");
      if (doc.querySelector("parsererror")) { out.textContent = "Not well-formed: " + doc.querySelector("parsererror").textContent.slice(0, 120); return; }
      out.textContent = "stories.xml is well-formed: " + doc.getElementsByTagName("story").length + " stories, " +
        doc.getElementsByTagName("chapter").length + " chapters, " + doc.getElementsByTagName("category").length + " categories.";
    } catch (e) { out.textContent = "Open the site through a web server (for example: python -m http.server) to load the XML file."; }
  });
}

/* ---------- Feature 4: reading interface ---------- */
function initReader() {
  const id = new URLSearchParams(location.search).get("id");
  const box = $("reader");
  const s = allStories().find(x => x.id === id);
  if (!s) {
    box.innerHTML = "<h1>Choose a story</h1><p>Pick one from the <a href='categories.html'>categories page</a>.</p>";
    return;
  }
  $("tools").hidden = false;
  let i = Math.min(store.get("inkwell_pos_" + id, 0), s.chapters.length - 1);
  let fs = store.get("inkwell_fs", 1.2);
  const sel = $("chapterSel");
  s.chapters.forEach((c, n) => sel.add(new Option((n + 1) + ". " + c.title, n)));
  const show = () => {
    const c = s.chapters[i];
    box.replaceChildren();
    const h1 = document.createElement("h1"); h1.textContent = s.title;
    const by = document.createElement("p"); by.className = "note"; by.textContent = "by " + s.author + " | " + s.category;
    const h2 = document.createElement("h2"); h2.textContent = "Chapter " + (i + 1) + ": " + c.title;
    const t = document.createElement("div"); t.className = "reader-text"; t.style.setProperty("--fs", fs + "rem");
    c.text.split("\n\n").forEach(p => { const el = document.createElement("p"); el.textContent = p; t.appendChild(el); });
    box.append(h1, by, h2, t);
    sel.value = i; $("prev").disabled = i === 0; $("next").disabled = i === s.chapters.length - 1;
    store.set("inkwell_pos_" + id, i); window.scrollTo(0, 0);
    const bm = store.get("inkwell_bm", []); $("bookmark").textContent = bm.includes(id) ? "Bookmarked" : "Bookmark";
  };
  $("prev").onclick = () => { i--; show(); };
  $("next").onclick = () => { i++; show(); };
  sel.onchange = () => { i = +sel.value; show(); };
  $("bigger").onclick = () => { fs = Math.min(2, fs + .1); store.set("inkwell_fs", fs); show(); };
  $("smaller").onclick = () => { fs = Math.max(.9, fs - .1); store.set("inkwell_fs", fs); show(); };
  $("bookmark").onclick = () => {
    let bm = store.get("inkwell_bm", []);
    bm = bm.includes(id) ? bm.filter(x => x !== id) : bm.concat(id);
    store.set("inkwell_bm", bm); show();
  };
  window.addEventListener("scroll", () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    $("bar").style.width = (h > 0 ? scrollY / h * 100 : 0) + "%";
  });
  show();
}

/* ---------- Feature 5: story submission with validation ---------- */
function setErr(id, msg) {
  $("e-" + id).textContent = msg;
  const f = $(id); if (f) f.classList.toggle("bad", !!msg);
  return !msg;
}
function initSubmit() {
  const body = $("body");
  const listMine = () => {
    const l = mine(); $("mine").replaceChildren();
    if (!l.length) { $("mine").innerHTML = "<li>No stories yet. Your published stories appear here.</li>"; return; }
    l.forEach(s => {
      const li = document.createElement("li");
      const a = document.createElement("a"); a.href = "read.html?id=" + s.id; a.textContent = s.title;
      const del = document.createElement("button"); del.type = "button"; del.className = "btn ghost"; del.textContent = "Delete";
      del.onclick = () => { store.set("inkwell_mine", mine().filter(x => x.id !== s.id)); listMine(); };
      li.append(a, del); $("mine").appendChild(li);
    });
  };
  body.addEventListener("input", () => {
    const n = body.value.trim().length;
    $("counter").textContent = n + " / 100 characters minimum";
  });
  $("storyForm").addEventListener("submit", e => {
    e.preventDefault();
    const v = k => $(k).value.trim();
    let ok = true;
    ok = setErr("title", v("title").length < 3 ? "Title needs at least 3 characters." : "") && ok;
    ok = setErr("author", !/^[A-Za-z][A-Za-z .'-]{1,39}$/.test(v("author")) ? "Use letters only, 2 to 40 characters." : "") && ok;
    ok = setErr("email", !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v("email")) ? "Enter a valid email like name@example.com." : "") && ok;
    ok = setErr("category", !v("category") ? "Choose a category." : "") && ok;
    ok = setErr("summary", v("summary").length < 10 ? "Write a summary of at least 10 characters." : "") && ok;
    ok = setErr("body", v("body").length < 100 ? "Your story needs at least 100 characters." : "") && ok;
    ok = setErr("terms", !$("terms").checked ? "Please confirm you own this story." : "") && ok;
    if (!ok) { $("msg").textContent = "Fix the highlighted fields and publish again."; return; }
    const chapters = v("body").split(/\n\s*---\s*\n/).map((t, n) => ({ title: "Part " + (n + 1), text: t.trim() }));
    const s = { id: "u" + Date.now(), title: v("title"), author: v("author"), category: v("category"),
      summary: v("summary"), audience: document.querySelector("input[name=aud]:checked").value, chapters };
    store.set("inkwell_mine", mine().concat(s));
    $("msg").textContent = "Published! \"" + s.title + "\" is now in the library.";
    $("storyForm").reset(); $("counter").textContent = "0 / 100 characters minimum"; listMine();
  });
  $("resetBtn").addEventListener("click", () => document.querySelectorAll(".err").forEach(x => x.textContent = ""));
  listMine();
}

/* ---------- Contact form validation ---------- */
function initAbout() {
  $("contactForm").addEventListener("submit", e => {
    e.preventDefault();
    let ok = true;
    ok = setErr("cname", $("cname").value.trim().length < 2 ? "Enter your name." : "") && ok;
    ok = setErr("cmail", !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($("cmail").value.trim()) ? "Enter a valid email." : "") && ok;
    ok = setErr("cmsg", $("cmsg").value.trim().length < 10 ? "Message needs at least 10 characters." : "") && ok;
    $("cok").textContent = ok ? "Thanks! We will reply within two days." : "";
    if (ok) e.target.reset();
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initTheme();
  ({ home: initHome, cat: initCategories, read: initReader, sub: initSubmit, about: initAbout })[document.body.dataset.page]();
});
