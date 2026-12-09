(() => {
  const TOKEN_KEY = "indusrise_admin_token";
  const API_BASE_URL = (
    window.INDUS_API_BASE_URL ||
    (window.location.protocol.startsWith("http") && window.location.pathname.startsWith("/admin")
      ? ""
      : "http://127.0.0.1:8000")
  ).replace(/\/+$/, "");

  const state = {
    token: sessionStorage.getItem(TOKEN_KEY) || null,
    admin: null,
    activeTab: "overview",
    eventsCache: [],
    teamCache: [],
  };

  const els = {
    loginView: document.getElementById("login-view"),
    dashboardView: document.getElementById("dashboard-view"),
    loginForm: document.getElementById("login-form"),
    loginError: document.getElementById("login-error"),
    adminNameDisplay: document.getElementById("admin-name-display"),
    logoutBtn: document.getElementById("logout-btn"),
    refreshBtn: document.getElementById("refresh-btn"),
    pageTitle: document.getElementById("page-title"),
    navBtns: document.querySelectorAll(".nav-btn"),
    tabPanels: document.querySelectorAll(".tab-panel"),
    overviewKpis: document.getElementById("overview-kpis"),
    monthlyTrends: document.getElementById("monthly-trends-container"),
    teamYearContainer: document.getElementById("team-year-container"),
    membershipTbody: document.getElementById("membership-tbody"),
    membershipSearch: document.getElementById("membership-search"),
    membershipStatusFilter: document.getElementById("membership-status-filter"),
    eventsTbody: document.getElementById("events-tbody"),
    eventsSearch: document.getElementById("events-search"),
    eventsPublishFilter: document.getElementById("events-publish-filter"),
    teamTbody: document.getElementById("team-tbody"),
    teamSearch: document.getElementById("team-search"),
    teamYearFilter: document.getElementById("team-year-filter"),
    teamActiveFilter: document.getElementById("team-active-filter"),
    modalBackdrop: document.getElementById("modal-backdrop"),
    modalTitle: document.getElementById("modal-title"),
    modalBody: document.getElementById("modal-body"),
    modalCloseBtn: document.getElementById("modal-close-btn"),
    toastContainer: document.getElementById("toast-container"),
  };

  function escapeHtml(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return escapeHtml(iso);
    return d.toLocaleString();
  }

  function toast(message, kind = "success") {
    const node = document.createElement("div");
    node.className = `toast ${kind}`;
    node.textContent = message;
    els.toastContainer.appendChild(node);
    setTimeout(() => node.remove(), 3500);
  }

  function setToken(token) {
    state.token = token;
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
    }
  }

  async function apiFetch(path, options = {}) {
    const headers = new Headers(options.headers || {});
    if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    if (state.token) {
      headers.set("Authorization", `Bearer ${state.token}`);
    }

    const res = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }

    if (res.status === 401 && path !== "/api/auth/login") {
      signOut("Session expired. Please sign in again.");
      throw new Error("Unauthorized");
    }

    if (!res.ok) {
      let detail = `Request failed (${res.status})`;
      if (data && data.detail) {
        if (typeof data.detail === "string") {
          detail = data.detail;
        } else if (Array.isArray(data.detail)) {
          detail = data.detail.map((item) => item.msg || JSON.stringify(item)).join(" | ");
        } else {
          detail = JSON.stringify(data.detail);
        }
      }
      throw new Error(detail);
    }
    return data;
  }

  function openModal(title, htmlContent) {
    els.modalTitle.textContent = title;
    els.modalBody.innerHTML = htmlContent;
    els.modalBackdrop.classList.remove("hidden");
  }

  function closeModal() {
    els.modalBackdrop.classList.add("hidden");
    els.modalBody.innerHTML = "";
  }

  function showDashboard() {
    els.loginView.classList.add("hidden");
    els.dashboardView.classList.remove("hidden");
    els.adminNameDisplay.textContent = state.admin ? `${state.admin.full_name} (@${state.admin.username})` : "Admin";
    loadActiveTab();
  }

  function signOut(notice) {
    setToken(null);
    state.admin = null;
    els.dashboardView.classList.add("hidden");
    els.loginView.classList.remove("hidden");
    if (notice) toast(notice, "error");
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    const titles = {
      overview: "Overview & Analytics",
      membership: "Membership Applications",
      contact: "Contact & Enquiries",
      events: "Events Management",
      team: "Team Management",
    };
    els.pageTitle.textContent = titles[tabName] || "Dashboard";

    els.navBtns.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    els.tabPanels.forEach((panel) => {
      panel.classList.toggle("active", panel.id === `tab-${tabName}`);
    });
    loadActiveTab();
  }

  async function loadActiveTab() {
    if (!state.token) return;
    try {
      if (state.activeTab === "overview") await loadOverview();
      else if (state.activeTab === "membership") await loadMembership();
      else if (state.activeTab === "contact") await loadContact();
      else if (state.activeTab === "events") await loadEvents();
      else if (state.activeTab === "team") await loadTeam();
    } catch (err) {
      if (err.message !== "Unauthorized") toast(err.message, "error");
    }
  }

  function updateUnreadBadge(count) {
    const badge = document.getElementById("nav-unread-badge");
    if (!badge) return;
    if (count > 0) {
      badge.textContent = String(count);
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }
  }

  // ---- Overview ----
  async function loadOverview() {
    const [data, contactStats] = await Promise.all([
      apiFetch("/api/analytics/overview"),
      apiFetch("/api/contact/stats").catch(() => ({
        total: 0,
        unread: 0,
        new: 0,
        pending: 0,
        reviewed: 0,
        resolved: 0,
        by_type: {},
      })),
    ]);
    updateUnreadBadge(contactStats.unread || 0);
    const totalAll = (data.total_applications || 0) + (contactStats.total || 0);
    const enquiryPending = (contactStats.new || 0) + (contactStats.pending || 0);
    const kpis = [
      { label: "Total Submissions", value: totalAll, sub: `${data.total_applications} membership + ${contactStats.total} enquiries` },
      { label: "Membership Apps", value: data.total_applications, sub: `${data.pending_applications} pending / ${data.approved_applications} approved` },
      { label: "New / Pending Enquiries", value: enquiryPending, sub: `${contactStats.unread || 0} unread messages` },
      { label: "Resolved Enquiries", value: contactStats.resolved || 0, sub: `${contactStats.reviewed || 0} reviewed` },
      { label: "Total Events", value: data.total_events, sub: `${data.published_events} published / ${data.draft_events} draft` },
      { label: "Team Members", value: data.active_team_members, sub: `${data.total_team_members} total (${data.inactive_team_members} inactive)` },
    ];

    els.overviewKpis.innerHTML = kpis
      .map(
        (k) => `
        <div class="kpi-card">
          <div class="kpi-label">${escapeHtml(k.label)}</div>
          <div class="kpi-value">${escapeHtml(k.value)}</div>
          <div class="kpi-sub">${escapeHtml(k.sub)}</div>
        </div>`
      )
      .join("");

    if (!data.monthly_trends.length) {
      els.monthlyTrends.innerHTML = `<p class="muted">No membership applications recorded yet.</p>`;
    } else {
      const maxTotal = Math.max(...data.monthly_trends.map((m) => m.total), 1);
      els.monthlyTrends.innerHTML = data.monthly_trends
        .map((m) => {
          const pct = Math.round((m.total / maxTotal) * 100);
          return `
            <div class="trend-row">
              <strong>${escapeHtml(m.month)}</strong>
              <div class="bar-track" title="Pending: ${m.pending}, Approved: ${m.approved}, Rejected: ${m.rejected}">
                <div class="bar-fill" style="width: ${pct}%"></div>
              </div>
              <span class="muted">${m.total} (${m.approved}✓ / ${m.pending}…)</span>
            </div>`;
        })
        .join("");
    }

    if (!data.team_by_year.length) {
      els.teamYearContainer.innerHTML = `<p class="muted">No team members recorded yet.</p>`;
    } else {
      els.teamYearContainer.innerHTML = data.team_by_year
        .map(
          (row) => `
          <div class="trend-row">
            <strong>${escapeHtml(row.team_year)}</strong>
            <div class="bar-track">
              <div class="bar-fill" style="width: ${row.total ? Math.round((row.active / row.total) * 100) : 0}%"></div>
            </div>
            <span class="muted">${row.active} / ${row.total}</span>
          </div>`
        )
        .join("");
    }
  }

  // ---- Membership ----
  async function loadMembership() {
    const params = new URLSearchParams();
    const q = els.membershipSearch.value.trim();
    const st = els.membershipStatusFilter.value;
    if (q) params.set("search", q);
    if (st) params.set("status", st);
    params.set("limit", "100");

    const data = await apiFetch(`/api/membership?${params.toString()}`);
    if (!data.items.length) {
      els.membershipTbody.innerHTML = `<tr><td colspan="6" class="muted">No matching membership applications found.</td></tr>`;
      return;
    }

    els.membershipTbody.innerHTML = data.items
      .map(
        (app) => `
        <tr>
          <td>
            <strong>${escapeHtml(app.full_name)}</strong><br/>
            <span class="muted">${escapeHtml(app.email)}</span>
          </td>
          <td>${escapeHtml(app.branch_year || "—")}</td>
          <td>${escapeHtml(app.interest_area || "—")}</td>
          <td><span class="badge badge-${escapeHtml(app.status.toLowerCase())}">${escapeHtml(app.status)}</span></td>
          <td class="muted">${escapeHtml(formatDate(app.created_at))}</td>
          <td>
            <div class="actions-cell">
              <button class="btn btn-secondary btn-sm" data-action="view-app" data-id="${app.id}">Details</button>
              <button class="btn btn-success btn-sm" data-action="approve-app" data-id="${app.id}">Approve</button>
              <button class="btn btn-danger btn-sm" data-action="reject-app" data-id="${app.id}">Reject</button>
              <button class="btn btn-ghost btn-sm" data-action="delete-app" data-id="${app.id}">Delete</button>
            </div>
          </td>
        </tr>`
      )
      .join("");
  }

  async function openApplicationModal(appId) {
    const app = await apiFetch(`/api/membership/${appId}`);
    const historyHtml = app.status_history.length
      ? app.status_history
          .map(
            (h) => `
            <li class="history-item">
              <strong>${escapeHtml(h.previous_status || "New")} &rarr; ${escapeHtml(h.new_status)}</strong>
              <span class="muted">by ${escapeHtml(h.changed_by_username || "Applicant")} &middot; ${escapeHtml(formatDate(h.changed_at))}</span>
              ${h.note ? `<div class="muted">${escapeHtml(h.note)}</div>` : ""}
            </li>`
          )
          .join("")
      : `<li class="muted">No history entries.</li>`;

    openModal(
      `Application #${app.id}: ${app.full_name}`,
      `
      <div class="stack-form">
        <div><strong>Email:</strong> ${escapeHtml(app.email)}</div>
        <div><strong>Branch / Year:</strong> ${escapeHtml(app.branch_year || "—")}</div>
        <div><strong>Interest Area:</strong> ${escapeHtml(app.interest_area || "—")}</div>
        <div><strong>Current Status:</strong> <span class="badge badge-${escapeHtml(app.status.toLowerCase())}">${escapeHtml(app.status)}</span></div>
        <div><strong>Message:</strong><p class="muted">${escapeHtml(app.message || "No message provided.")}</p></div>
        <div class="field">
          <label for="review-note-input">Reviewer Note</label>
          <textarea id="review-note-input" rows="2" placeholder="Optional note recorded in status history...">${escapeHtml(app.reviewer_note || "")}</textarea>
        </div>
        <div class="actions-cell">
          <button class="btn btn-success" id="modal-approve-btn">Approve</button>
          <button class="btn btn-danger" id="modal-reject-btn">Reject</button>
          <button class="btn btn-secondary" id="modal-pending-btn">Mark Pending</button>
        </div>
        <div>
          <strong>Status History</strong>
          <ul class="history-list">${historyHtml}</ul>
        </div>
      </div>`
    );

    const submitStatus = async (newStatus) => {
      const note = document.getElementById("review-note-input").value.trim() || null;
      await apiFetch(`/api/membership/${app.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus, note }),
      });
      toast(`Application marked ${newStatus}.`);
      closeModal();
      await loadMembership();
    };

    document.getElementById("modal-approve-btn").onclick = () => submitStatus("Approved").catch((e) => toast(e.message, "error"));
    document.getElementById("modal-reject-btn").onclick = () => submitStatus("Rejected").catch((e) => toast(e.message, "error"));
    document.getElementById("modal-pending-btn").onclick = () => submitStatus("Pending").catch((e) => toast(e.message, "error"));
  }

  async function quickStatusUpdate(appId, statusValue) {
    await apiFetch(`/api/membership/${appId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: statusValue, note: `Marked ${statusValue} from admin table` }),
    });
    toast(`Application #${appId} ${statusValue.toLowerCase()}.`);
    await loadMembership();
  }

  // ---- Contact & Enquiries ----
  async function loadContact() {
    const tbody = document.getElementById("contact-tbody");
    if (!tbody) return;
    const params = new URLSearchParams();
    const q = (document.getElementById("contact-search")?.value || "").trim();
    const tp = document.getElementById("contact-type-filter")?.value || "";
    const st = document.getElementById("contact-status-filter")?.value || "";
    const df = document.getElementById("contact-date-from")?.value || "";
    const dt = document.getElementById("contact-date-to")?.value || "";
    if (q) params.set("search", q);
    if (tp) params.set("submission_type", tp);
    if (st) params.set("status", st);
    if (df) params.set("date_from", df);
    if (dt) params.set("date_to", dt);
    params.set("limit", "100");

    const data = await apiFetch(`/api/contact?${params.toString()}`);
    updateUnreadBadge(data.unread_count || 0);
    if (!data.items.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="muted">No matching contact messages or enquiries found.</td></tr>`;
      return;
    }

    tbody.innerHTML = data.items
      .map(
        (item) => `
        <tr>
          <td>
            <strong>${escapeHtml(item.full_name)}</strong>
            ${!item.is_read ? '<span class="badge-unread">UNREAD</span>' : ""}
            <br/>
            <span class="muted">${escapeHtml(item.email)}${item.phone ? " · " + escapeHtml(item.phone) : ""}</span>
          </td>
          <td><span class="badge badge-pending">${escapeHtml(item.submission_type)}</span></td>
          <td>
            <strong>${escapeHtml(item.subject || "—")}</strong><br/>
            <span class="muted">${escapeHtml(item.message.slice(0, 90))}${item.message.length > 90 ? "…" : ""}</span>
          </td>
          <td><span class="badge badge-${escapeHtml(item.status.toLowerCase())}">${escapeHtml(item.status)}</span></td>
          <td class="muted">${escapeHtml(formatDate(item.created_at))}</td>
          <td>
            <div class="actions-cell">
              <button class="btn btn-secondary btn-sm" data-action="view-contact" data-id="${item.id}">View</button>
              <button class="btn btn-success btn-sm" data-action="resolve-contact" data-id="${item.id}">Resolve</button>
              <button class="btn btn-danger btn-sm" data-action="delete-contact" data-id="${item.id}">Delete</button>
            </div>
          </td>
        </tr>`
      )
      .join("");
  }

  async function openContactModal(submissionId) {
    const item = await apiFetch(`/api/contact/${submissionId}`);
    if (!item.is_read) {
      await apiFetch(`/api/contact/${submissionId}`, {
        method: "PATCH",
        body: JSON.stringify({ is_read: true }),
      }).catch(() => {});
    }

    openModal(
      `Enquiry #${item.id}: ${item.full_name}`,
      `
      <div class="stack-form">
        <div><strong>Type:</strong> ${escapeHtml(item.submission_type)}</div>
        <div><strong>Email:</strong> ${escapeHtml(item.email)}</div>
        <div><strong>Phone:</strong> ${escapeHtml(item.phone || "—")}</div>
        <div><strong>Subject:</strong> ${escapeHtml(item.subject || "—")}</div>
        <div><strong>Submitted:</strong> ${escapeHtml(formatDate(item.created_at))}</div>
        <div><strong>Status:</strong> <span class="badge badge-${escapeHtml(item.status.toLowerCase())}">${escapeHtml(item.status)}</span></div>
        <div><strong>Message:</strong><p class="muted" style="white-space:pre-wrap;margin-top:4px;">${escapeHtml(item.message)}</p></div>
        <div class="field">
          <label for="contact-admin-note">Admin Note</label>
          <textarea id="contact-admin-note" rows="2" placeholder="Optional internal resolution note...">${escapeHtml(item.admin_note || "")}</textarea>
        </div>
        <div class="actions-cell" style="flex-wrap:wrap;">
          <button class="btn btn-secondary" id="c-pending-btn">Mark Pending</button>
          <button class="btn btn-secondary" id="c-reviewed-btn">Mark Reviewed</button>
          <button class="btn btn-success" id="c-resolved-btn">Mark Resolved</button>
          <button class="btn btn-danger" id="c-rejected-btn">Reject</button>
          <button class="btn btn-ghost" id="c-delete-btn">Delete</button>
        </div>
      </div>`
    );

    const applyStatus = async (newStatus) => {
      const note = document.getElementById("contact-admin-note").value.trim() || null;
      await apiFetch(`/api/contact/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: newStatus, is_read: true, admin_note: note }),
      });
      toast(`Submission marked ${newStatus}.`);
      closeModal();
      await loadContact();
    };

    document.getElementById("c-pending-btn").onclick = () => applyStatus("Pending").catch((e) => toast(e.message, "error"));
    document.getElementById("c-reviewed-btn").onclick = () => applyStatus("Reviewed").catch((e) => toast(e.message, "error"));
    document.getElementById("c-resolved-btn").onclick = () => applyStatus("Resolved").catch((e) => toast(e.message, "error"));
    document.getElementById("c-rejected-btn").onclick = () => applyStatus("Rejected").catch((e) => toast(e.message, "error"));
    document.getElementById("c-delete-btn").onclick = async () => {
      if (!window.confirm(`Delete submission #${item.id} from ${item.full_name}?`)) return;
      await apiFetch(`/api/contact/${item.id}`, { method: "DELETE" });
      toast("Submission deleted.");
      closeModal();
      await loadContact();
    };
  }

  // ---- Events ----
  async function loadEvents() {
    const params = new URLSearchParams();
    params.set("include_unpublished", "true");
    params.set("limit", "200");
    const q = els.eventsSearch.value.trim();
    if (q) params.set("search", q);

    const data = await apiFetch(`/api/events?${params.toString()}`);
    const filter = els.eventsPublishFilter.value;
    const filtered = data.items.filter((ev) => {
      if (filter === "published") return ev.is_published;
      if (filter === "draft") return !ev.is_published;
      return true;
    });
    state.eventsCache = filtered;

    if (!filtered.length) {
      els.eventsTbody.innerHTML = `<tr><td colspan="6" class="muted">No events found.</td></tr>`;
      return;
    }

    els.eventsTbody.innerHTML = filtered
      .map(
        (ev) => `
        <tr>
          <td><strong>${escapeHtml(ev.title)}</strong></td>
          <td>${escapeHtml(ev.event_date_text || "—")}</td>
          <td>${escapeHtml(ev.location || "—")}</td>
          <td>${escapeHtml(ev.category || "—")}</td>
          <td>
            <span class="badge ${ev.is_published ? "badge-approved" : "badge-draft"}">
              ${ev.is_published ? "Published" : "Draft"}
            </span>
          </td>
          <td>
            <div class="actions-cell">
              <button class="btn btn-secondary btn-sm" data-action="edit-event" data-id="${ev.id}">Edit</button>
              <button class="btn btn-secondary btn-sm" data-action="photos-event" data-id="${ev.id}">Photos</button>
              <button class="btn btn-success btn-sm" data-action="toggle-event" data-id="${ev.id}">
                ${ev.is_published ? "Unpublish" : "Publish"}
              </button>
              <button class="btn btn-danger btn-sm" data-action="delete-event" data-id="${ev.id}">Delete</button>
            </div>
          </td>
        </tr>`
      )
      .join("");
  }

  function openEventFormModal(existing = null) {
    openModal(
      existing ? `Edit Event: ${existing.title}` : "Create Event",
      `
      <form id="event-modal-form" class="stack-form">
        <div class="field">
          <label for="ev-title">Title *</label>
          <input id="ev-title" required value="${escapeHtml(existing ? existing.title : "")}" />
        </div>
        <div class="field-row">
          <div class="field">
            <label for="ev-date-text">Date Text (free-text preserved)</label>
            <input id="ev-date-text" value="${escapeHtml(existing ? existing.event_date_text || "" : "")}" placeholder="e.g. March 2026" />
          </div>
          <div class="field">
            <label for="ev-category">Category</label>
            <input id="ev-category" value="${escapeHtml(existing ? existing.category || "" : "")}" placeholder="Workshop, Hackathon..." />
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="ev-location">Location</label>
            <input id="ev-location" value="${escapeHtml(existing ? existing.location || "" : "")}" />
          </div>
          <div class="field">
            <label for="ev-order">Display Order</label>
            <input id="ev-order" type="number" value="${existing ? existing.display_order : 0}" />
          </div>
        </div>
        <div class="field">
          <label for="ev-description">Description</label>
          <textarea id="ev-description" rows="3">${escapeHtml(existing ? existing.description || "" : "")}</textarea>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="ev-reg-url">Registration URL</label>
            <input id="ev-reg-url" value="${escapeHtml(existing ? existing.registration_url || "" : "")}" />
          </div>
          <div class="field">
            <label for="ev-published">Visibility</label>
            <select id="ev-published">
              <option value="true" ${existing && existing.is_published ? "selected" : ""}>Published</option>
              <option value="false" ${!existing || !existing.is_published ? "selected" : ""}>Draft</option>
            </select>
          </div>
        </div>
        <button type="submit" class="btn btn-primary">${existing ? "Save Changes" : "Create Event"}</button>
      </form>`
    );

    document.getElementById("event-modal-form").onsubmit = async (e) => {
      e.preventDefault();
      const form = e.target;
      if (form.dataset.submitting === "true") return;
      const submitBtn = form.querySelector('button[type="submit"]');
      const originalText = submitBtn ? submitBtn.textContent : "";
      form.dataset.submitting = "true";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Saving...";
      }
      const body = {
        title: document.getElementById("ev-title").value.trim(),
        event_date_text: document.getElementById("ev-date-text").value.trim() || null,
        category: document.getElementById("ev-category").value.trim() || null,
        location: document.getElementById("ev-location").value.trim() || null,
        display_order: Number(document.getElementById("ev-order").value || 0),
        description: document.getElementById("ev-description").value.trim() || null,
        registration_url: document.getElementById("ev-reg-url").value.trim() || null,
        is_published: document.getElementById("ev-published").value === "true",
      };
      try {
        if (existing) {
          await apiFetch(`/api/events/${existing.id}`, { method: "PUT", body: JSON.stringify(body) });
          toast("Event updated.");
        } else {
          await apiFetch("/api/events", { method: "POST", body: JSON.stringify(body) });
          toast("Event created.");
        }
        closeModal();
        await loadEvents();
      } catch (err) {
        toast(err.message, "error");
      } finally {
        delete form.dataset.submitting;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
        }
      }
    };
  }

  async function openEventPhotosModal(ev) {
    const renderGalleryModal = async () => {
      const data = await apiFetch(`/api/events/${ev.id}/photos`);
      const itemsHtml = data.items.length
        ? data.items
            .map(
              (p) => `
              <div class="photo-admin-card">
                <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.caption || ev.title)}" />
                <div class="photo-admin-meta">
                  <span class="muted">${escapeHtml(p.caption || "Untitled")} (${escapeHtml(p.aspect_ratio)})</span>
                  <button type="button" class="btn btn-danger btn-sm" data-del-photo="${p.id}">Remove</button>
                </div>
              </div>`
            )
            .join("")
        : `<p class="muted">No uploaded photos yet for "${escapeHtml(ev.title)}".</p>`;

      openModal(
        `Event Gallery: ${ev.title}`,
        `
        <div class="stack-form">
          <form id="event-photo-upload-form" class="stack-form">
            <div class="field-row">
              <div class="field">
                <label for="ev-photo-file">Upload Image File (JPG/PNG/WEBP)</label>
                <input id="ev-photo-file" type="file" accept="image/*" />
              </div>
              <div class="field">
                <label for="ev-photo-aspect">Aspect Ratio</label>
                <select id="ev-photo-aspect">
                  <option value="16/10">Landscape (16/10)</option>
                  <option value="4/5">Editorial Portrait (4/5)</option>
                  <option value="4/3">Classic (4/3)</option>
                </select>
              </div>
            </div>
            <div class="field-row">
              <div class="field">
                <label for="ev-photo-url">Or Image URL</label>
                <input id="ev-photo-url" type="text" placeholder="https://... or /images/events/..." />
              </div>
              <div class="field">
                <label for="ev-photo-caption">Caption</label>
                <input id="ev-photo-caption" type="text" placeholder="Keynote stage moment..." />
              </div>
            </div>
            <button type="submit" class="btn btn-primary">Add Photo to "${escapeHtml(ev.title)}"</button>
          </form>
          <div>
            <strong>Current Event Photos (${data.total})</strong>
            <div id="admin-event-photos-grid" class="photo-admin-grid">${itemsHtml}</div>
          </div>
        </div>`
      );

      document.getElementById("event-photo-upload-form").onsubmit = async (e) => {
        e.preventDefault();
        const form = e.target;
        const btn = form.querySelector('button[type="submit"]');
        const fileInput = document.getElementById("ev-photo-file");
        const urlInput = document.getElementById("ev-photo-url");
        const captionInput = document.getElementById("ev-photo-caption");
        const aspectSelect = document.getElementById("ev-photo-aspect");

        const fd = new FormData();
        if (fileInput.files && fileInput.files[0]) {
          fd.append("file", fileInput.files[0]);
        } else if (urlInput.value.trim()) {
          fd.append("image_url", urlInput.value.trim());
        } else {
          toast("Select an image file or enter an image URL.", "error");
          return;
        }
        if (captionInput.value.trim()) fd.append("caption", captionInput.value.trim());
        fd.append("aspect_ratio", aspectSelect.value || "16/10");

        if (btn) {
          btn.disabled = true;
          btn.textContent = "Uploading...";
        }
        try {
          await apiFetch(`/api/events/${ev.id}/photos`, { method: "POST", body: fd });
          toast("Event photo added.");
          await renderGalleryModal();
        } catch (err) {
          toast(err.message, "error");
        } finally {
          if (btn) {
            btn.disabled = false;
            btn.textContent = `Add Photo to "${ev.title}"`;
          }
        }
      };

      document.getElementById("admin-event-photos-grid").onclick = async (e) => {
        const delBtn = e.target.closest("button[data-del-photo]");
        if (!delBtn) return;
        const pid = Number(delBtn.dataset.delPhoto);
        try {
          await apiFetch(`/api/events/${ev.id}/photos/${pid}`, { method: "DELETE" });
          toast("Photo removed.");
          await renderGalleryModal();
        } catch (err) {
          toast(err.message, "error");
        }
      };
    };

    await renderGalleryModal();
  }

  // ---- Team ----
  async function loadTeam() {
    const params = new URLSearchParams();
    params.set("include_inactive", "true");
    params.set("limit", "200");
    const q = els.teamSearch.value.trim();
    const yr = els.teamYearFilter.value.trim();
    if (q) params.set("search", q);
    if (yr) params.set("team_year", yr);

    const data = await apiFetch(`/api/team?${params.toString()}`);
    const activeFilter = els.teamActiveFilter.value;
    const filtered = data.items.filter((m) => {
      if (activeFilter === "active") return m.is_active;
      if (activeFilter === "inactive") return !m.is_active;
      return true;
    });
    state.teamCache = filtered;

    if (!filtered.length) {
      els.teamTbody.innerHTML = `<tr><td colspan="6" class="muted">No team members found.</td></tr>`;
      return;
    }

    els.teamTbody.innerHTML = filtered
      .map(
        (m) => `
        <tr>
          <td>
            <strong>${escapeHtml(m.full_name)}</strong>
            ${m.department ? `<div class="muted">${escapeHtml(m.department)}</div>` : ""}
          </td>
          <td>${escapeHtml(m.role)}</td>
          <td>${escapeHtml(m.team_year)}</td>
          <td class="muted">
            ${escapeHtml(m.email || "—")}<br/>
            ${escapeHtml(m.phone || "")}
          </td>
          <td>
            <span class="badge ${m.is_active ? "badge-active" : "badge-inactive"}">
              ${m.is_active ? "Active" : "Inactive"}
            </span>
          </td>
          <td>
            <div class="actions-cell">
              <button class="btn btn-secondary btn-sm" data-action="edit-team" data-id="${m.id}">Edit</button>
              <button class="btn ${m.is_active ? "btn-danger" : "btn-success"} btn-sm" data-action="toggle-team" data-id="${m.id}">
                ${m.is_active ? "Deactivate" : "Reactivate"}
              </button>
            </div>
          </td>
        </tr>`
      )
      .join("");
  }

  function openTeamFormModal(existing = null) {
    openModal(
      existing ? `Edit Team Member: ${existing.full_name}` : "Add Team Member",
      `
      <form id="team-modal-form" class="stack-form">
        <div class="field-row">
          <div class="field">
            <label for="tm-name">Full Name *</label>
            <input id="tm-name" required value="${escapeHtml(existing ? existing.full_name : "")}" />
          </div>
          <div class="field">
            <label for="tm-role">Role *</label>
            <input id="tm-role" required value="${escapeHtml(existing ? existing.role : "")}" />
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="tm-year">Team Year *</label>
            <input id="tm-year" type="number" min="2000" max="2100" required value="${existing ? existing.team_year : 2026}" />
          </div>
          <div class="field">
            <label for="tm-dept">Department</label>
            <input id="tm-dept" value="${escapeHtml(existing ? existing.department || "" : "")}" />
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="tm-email">Email</label>
            <input id="tm-email" type="email" value="${escapeHtml(existing ? existing.email || "" : "")}" />
          </div>
          <div class="field">
            <label for="tm-phone">Phone</label>
            <input id="tm-phone" value="${escapeHtml(existing ? existing.phone || "" : "")}" />
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label for="tm-order">Display Order</label>
            <input id="tm-order" type="number" value="${existing ? existing.display_order : 0}" />
          </div>
          <div class="field">
            <label for="tm-active">Status</label>
            <select id="tm-active">
              <option value="true" ${!existing || existing.is_active ? "selected" : ""}>Active</option>
              <option value="false" ${existing && !existing.is_active ? "selected" : ""}>Inactive</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label for="tm-bio">Bio</label>
          <textarea id="tm-bio" rows="2">${escapeHtml(existing ? existing.bio || "" : "")}</textarea>
        </div>
        <button type="submit" class="btn btn-primary">${existing ? "Save Member" : "Add Member"}</button>
      </form>`
    );

    document.getElementById("team-modal-form").onsubmit = async (e) => {
      e.preventDefault();
      const form = e.target;
      if (form.dataset.submitting === "true") return;
      const submitBtn = form.querySelector('button[type="submit"]');
      const originalText = submitBtn ? submitBtn.textContent : "";
      form.dataset.submitting = "true";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Saving...";
      }
      const body = {
        full_name: document.getElementById("tm-name").value.trim(),
        role: document.getElementById("tm-role").value.trim(),
        team_year: Number(document.getElementById("tm-year").value),
        department: document.getElementById("tm-dept").value.trim() || null,
        email: document.getElementById("tm-email").value.trim() || null,
        phone: document.getElementById("tm-phone").value.trim() || null,
        display_order: Number(document.getElementById("tm-order").value || 0),
        is_active: document.getElementById("tm-active").value === "true",
        bio: document.getElementById("tm-bio").value.trim() || null,
      };
      try {
        if (existing) {
          await apiFetch(`/api/team/${existing.id}`, { method: "PUT", body: JSON.stringify(body) });
          toast("Team member updated.");
        } else {
          await apiFetch("/api/team", { method: "POST", body: JSON.stringify(body) });
          toast("Team member added.");
        }
        closeModal();
        await loadTeam();
      } catch (err) {
        toast(err.message, "error");
      } finally {
        delete form.dataset.submitting;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalText;
        }
      }
    };
  }

  // ---- Event Listeners ----
  els.loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (els.loginForm.dataset.submitting === "true") return;
    els.loginError.classList.add("hidden");
    const submitBtn = document.getElementById("login-submit-btn");
    const originalText = submitBtn ? submitBtn.textContent : "";
    const username = document.getElementById("login-username").value.trim();
    const password = document.getElementById("login-password").value;
    els.loginForm.dataset.submitting = "true";
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Signing in...";
    }
    try {
      const data = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      setToken(data.access_token);
      state.admin = data.admin;
      els.loginForm.reset();
      showDashboard();
    } catch (err) {
      els.loginError.textContent = err.message;
      els.loginError.classList.remove("hidden");
    } finally {
      delete els.loginForm.dataset.submitting;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    }
  });

  els.logoutBtn.addEventListener("click", () => signOut("Signed out."));
  els.refreshBtn.addEventListener("click", () => loadActiveTab());
  els.modalCloseBtn.addEventListener("click", closeModal);
  els.modalBackdrop.addEventListener("click", (e) => {
    if (e.target === els.modalBackdrop) closeModal();
  });

  els.navBtns.forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  document.getElementById("membership-filter-btn").addEventListener("click", () => loadMembership().catch((e) => toast(e.message, "error")));
  document.getElementById("contact-filter-btn")?.addEventListener("click", () => loadContact().catch((e) => toast(e.message, "error")));
  document.getElementById("events-filter-btn").addEventListener("click", () => loadEvents().catch((e) => toast(e.message, "error")));
  document.getElementById("team-filter-btn").addEventListener("click", () => loadTeam().catch((e) => toast(e.message, "error")));
  document.getElementById("new-event-btn").addEventListener("click", () => openEventFormModal(null));
  document.getElementById("new-team-btn").addEventListener("click", () => openTeamFormModal(null));

  els.membershipTbody.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const action = btn.dataset.action;
    try {
      if (action === "view-app") await openApplicationModal(id);
      else if (action === "approve-app") await quickStatusUpdate(id, "Approved");
      else if (action === "reject-app") await quickStatusUpdate(id, "Rejected");
      else if (action === "delete-app") {
        if (!window.confirm(`Delete membership application #${id}?`)) return;
        await apiFetch(`/api/membership/${id}`, { method: "DELETE" });
        toast(`Application #${id} deleted.`);
        await loadMembership();
      }
    } catch (err) {
      toast(err.message, "error");
    }
  });

  document.getElementById("contact-tbody")?.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const action = btn.dataset.action;
    try {
      if (action === "view-contact") {
        await openContactModal(id);
      } else if (action === "resolve-contact") {
        await apiFetch(`/api/contact/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ status: "Resolved", is_read: true }),
        });
        toast(`Submission #${id} resolved.`);
        await loadContact();
      } else if (action === "delete-contact") {
        if (!window.confirm(`Delete enquiry #${id}?`)) return;
        await apiFetch(`/api/contact/${id}`, { method: "DELETE" });
        toast(`Enquiry #${id} deleted.`);
        await loadContact();
      }
    } catch (err) {
      toast(err.message, "error");
    }
  });

  els.eventsTbody.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const action = btn.dataset.action;
    const ev = state.eventsCache.find((item) => item.id === id);
    if (!ev) return;

    try {
      if (action === "edit-event") {
        openEventFormModal(ev);
      } else if (action === "photos-event") {
        await openEventPhotosModal(ev);
      } else if (action === "toggle-event") {
        await apiFetch(`/api/events/${id}`, {
          method: "PUT",
          body: JSON.stringify({ is_published: !ev.is_published }),
        });
        toast(ev.is_published ? "Event moved to draft." : "Event published.");
        await loadEvents();
      } else if (action === "delete-event") {
        if (!window.confirm(`Delete event "${ev.title}"?`)) return;
        await apiFetch(`/api/events/${id}`, { method: "DELETE" });
        toast("Event deleted.");
        await loadEvents();
      }
    } catch (err) {
      toast(err.message, "error");
    }
  });

  els.teamTbody.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const action = btn.dataset.action;
    const member = state.teamCache.find((item) => item.id === id);
    if (!member) return;

    try {
      if (action === "edit-team") {
        openTeamFormModal(member);
      } else if (action === "toggle-team") {
        if (member.is_active) {
          await apiFetch(`/api/team/${id}`, { method: "DELETE" });
          toast("Team member deactivated.");
        } else {
          await apiFetch(`/api/team/${id}`, {
            method: "PUT",
            body: JSON.stringify({ is_active: true }),
          });
          toast("Team member reactivated.");
        }
        await loadTeam();
      }
    } catch (err) {
      toast(err.message, "error");
    }
  });

  // Bootstrap existing session
  (async function bootstrap() {
    if (!state.token) return;
    try {
      state.admin = await apiFetch("/api/auth/me");
      showDashboard();
    } catch {
      signOut();
    }
  })();
})();
