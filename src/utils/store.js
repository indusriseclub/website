import { eventsData } from "../data/events.js";
import { teamCurrentData, team2025Data, team2024Data } from "../data/team.js";
import {
  fetchPublishedEvents,
  fetchEventPhotos,
  fetchTeamMembers,
  resolveMediaUrl
} from "./api.js";

const eventsState = {
  items: eventsData.map((ev) => ({ ...ev })),
  loadedFromApi: false,
  error: null
};

const teamState = {
  current: teamCurrentData.map((m) => ({ ...m })),
  year2025: team2025Data.map((m) => ({ ...m })),
  year2024: team2024Data.map((m) => ({ ...m })),
  loadedFromApi: false,
  error: null
};

function inferFilterKey(category, fallbackKey = "tech") {
  const cat = (category || "").toLowerCase();
  if (cat.includes("ai") || cat.includes("data")) return "ai";
  if (cat.includes("business") || cat.includes("finance") || cat.includes("entrepreneur")) return "business";
  if (cat) return "tech";
  return fallbackKey;
}

function findStaticEventMatch(apiEv) {
  const apiSlug = (apiEv.slug || "").toLowerCase();
  const apiTitle = (apiEv.title || "").toLowerCase().trim();
  return eventsData.find(
    (s) =>
      s.slug === apiSlug ||
      apiSlug.startsWith(s.slug) ||
      s.title.toLowerCase().trim() === apiTitle
  );
}

export function getEventsList() {
  return eventsState.items;
}

export function getEventsMeta() {
  return { loadedFromApi: eventsState.loadedFromApi, error: eventsState.error };
}

export function getTeamLists() {
  return {
    current: teamState.current,
    year2025: teamState.year2025,
    year2024: teamState.year2024,
    loadedFromApi: teamState.loadedFromApi,
    error: teamState.error
  };
}

export async function hydrateEventsFromApi() {
  try {
    const res = await fetchPublishedEvents();
    const apiItems = Array.isArray(res?.items) ? res.items : [];
    if (!apiItems.length) {
      eventsState.loadedFromApi = true;
      eventsState.error = null;
      return getEventsList();
    }

    const mapped = await Promise.all(
      apiItems.map(async (ev, idx) => {
        const staticMatch = findStaticEventMatch(ev);
        let galleryItems = [];
        try {
          const photosRes = await fetchEventPhotos(ev.id);
          galleryItems = Array.isArray(photosRes?.items)
            ? photosRes.items.map((p) => ({
                src: resolveMediaUrl(p.image_url),
                caption: p.caption || ev.title,
                alt: p.caption || `${ev.title} photo`,
                aspect: p.aspect_ratio || "16/10"
              }))
            : [];
        } catch {
          galleryItems = [];
        }

        if (!galleryItems.length && ev.image_url) {
          galleryItems.push({
            src: resolveMediaUrl(ev.image_url),
            caption: ev.title,
            alt: ev.title,
            aspect: "16/10"
          });
        }

        const mergedPhotos = galleryItems.length
          ? galleryItems
          : staticMatch?.photos || [];

        return {
          id: ev.id,
          num: String(idx + 1).padStart(2, "0"),
          slug: ev.slug || staticMatch?.slug || `event-${ev.id}`,
          filterKey: staticMatch?.filterKey || inferFilterKey(ev.category),
          date: ev.event_date_text || staticMatch?.date || "Official Event",
          category: ev.category || staticMatch?.category || "Community Event",
          title: ev.title,
          location: ev.location || null,
          registrationUrl: ev.registration_url || null,
          speakers: staticMatch?.speakers || [],
          highlights: staticMatch?.highlights || (ev.category ? [ev.category] : []),
          desc: ev.description || staticMatch?.desc || "Official I.N.D.U.S RISE CLUB initiative.",
          photos: mergedPhotos,
          galleryPlaceholders: staticMatch?.galleryPlaceholders || [
            { label: `${ev.title} Gallery`, aspect: "16/10", note: "Reserved for verified event photography" },
            { label: "Highlights Frame", aspect: "4/5", note: "Upload via Admin Console -> Events -> Photos" },
            { label: "Community Moments", aspect: "4/3", note: "Reserved for verified participant moments" }
          ]
        };
      })
    );

    eventsState.items = mapped;
    eventsState.loadedFromApi = true;
    eventsState.error = null;
  } catch (err) {
    eventsState.loadedFromApi = false;
    eventsState.error = err.message;
  }
  return eventsState.items;
}

export async function hydrateTeamFromApi() {
  try {
    const res = await fetchTeamMembers();
    const apiItems = Array.isArray(res?.items) ? res.items : [];
    if (!apiItems.length) {
      teamState.loadedFromApi = true;
      teamState.error = null;
      return getTeamLists();
    }

    const staticByName = new Map(
      teamCurrentData.map((m) => [m.name.toLowerCase(), m])
    );

    const mapMember = (m) => {
      const staticMatch =
        staticByName.get((m.full_name || "").toLowerCase()) ||
        teamCurrentData.find((s) =>
          s.name.toLowerCase().startsWith((m.full_name || "").toLowerCase().split(" ")[0])
        );
      return {
        id: m.id,
        name: m.full_name,
        role: m.role,
        department: m.department || null,
        bio: m.bio || null,
        phone: m.phone || null,
        email: m.email || null,
        linkedin: m.linkedin_url || staticMatch?.linkedin || null,
        image: resolveMediaUrl(m.avatar_url || staticMatch?.image || null),
        teamYear: m.team_year
      };
    };

    const current = [];
    const y2025 = [];
    const y2024 = [];

    apiItems.forEach((row) => {
      const mapped = mapMember(row);
      if (row.team_year >= 2026) current.push(mapped);
      else if (row.team_year === 2025) y2025.push(mapped);
      else if (row.team_year === 2024) y2024.push(mapped);
    });

    if (current.length) teamState.current = current;
    if (y2025.length) teamState.year2025 = y2025;
    if (y2024.length) teamState.year2024 = y2024;
    teamState.loadedFromApi = true;
    teamState.error = null;
  } catch (err) {
    teamState.loadedFromApi = false;
    teamState.error = err.message;
  }
  return getTeamLists();
}
