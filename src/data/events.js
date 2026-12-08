/**
 * Official verified events data.
 * Each event maintains its own isolated `photos` array so photos from different
 * events are never mixed. Replace or append `{ src, caption, alt, aspect }` entries
 * inside an event's `photos` array once verified photographs are added under
 * `images/events/<slug>/`.
 */
export const eventsData = [
  {
    num: "01",
    slug: "prompt-and-profit",
    filterKey: "ai",
    date: "26 September 2026",
    category: "AI & Entrepreneurship",
    title: "PROMPT & PROFIT",
    speakers: ["Mr. Gagandeep Tomar — IIT Mandi alumnus, Co-Founder & CTO of HireSteve.ai"],
    highlights: ["Prompt Engineering", "AI Business Opportunities", "Interactive AI Quiz", "Student Interactions"],
    desc: "An interactive session focused on artificial intelligence, prompt engineering and emerging business opportunities. The event featured Mr. Gagandeep Tomar, an IIT Mandi alumnus and Co-Founder & CTO of HireSteve.ai. It also included an interactive AI quiz and student interactions.",
    photos: [],
    galleryPlaceholders: [
      { label: "Keynote & Session Stage", aspect: "16/10", note: "Reserved for verified PROMPT & PROFIT keynote photography" },
      { label: "Interactive AI Quiz", aspect: "4/5", note: "Reserved for audience quiz and student Q&A frames" },
      { label: "Speaker Interaction", aspect: "4/3", note: "Reserved for verified guest speaker moments" }
    ]
  },
  {
    num: "02",
    slug: "dataverse",
    filterKey: "ai",
    date: "Official Event",
    category: "Data Analytics & Technology",
    title: "DATAVERSE – Where Data Decides",
    speakers: [
      "Parth Sikri — Founder of Apna Engineering Wallah",
      "Karishma Verma — Business Analyst at GTR Worldwide"
    ],
    highlights: ["Data Analytics", "Expert Discussions", "Industry Insights", "300+ Student Participation"],
    desc: "A student-led event exploring data analytics and technology through expert discussions and industry insights. The event featured Parth Sikri, Founder of Apna Engineering Wallah, and Karishma Verma, Business Analyst at GTR Worldwide. It reportedly attracted over 300 students.",
    photos: [],
    galleryPlaceholders: [
      { label: "Auditorium & Audience", aspect: "16/10", note: "Reserved for verified DATAVERSE hall & crowd photography" },
      { label: "Expert Panel Discussion", aspect: "4/5", note: "Reserved for speaker session frames" },
      { label: "Student Community", aspect: "4/3", note: "Reserved for verified student engagement highlights" }
    ]
  },
  {
    num: "03",
    slug: "vertex-2k26",
    filterKey: "tech",
    date: "2026 Edition",
    category: "Technology & Innovation",
    title: "VERTEX 2K26",
    speakers: [],
    highlights: ["New-Age Technology", "Teamwork", "Student Participation", "Practical Exposure"],
    desc: "A club event centred around technology, learning, teamwork and student participation. It provided an opportunity for students to engage with new-age technology and gain practical exposure.",
    photos: [],
    galleryPlaceholders: [
      { label: "Main Showcase Floor", aspect: "16/10", note: "Reserved for verified VERTEX 2K26 showcase photography" },
      { label: "Team Collaboration", aspect: "4/5", note: "Reserved for student team activity frames" },
      { label: "Hands-On Exposure", aspect: "4/3", note: "Reserved for technical demonstration frames" }
    ]
  },
  {
    num: "04",
    slug: "arthashastra-bootcamp",
    filterKey: "business",
    date: "Official Bootcamp",
    category: "Business, Finance & Entrepreneurship",
    title: "ARTHASHASTRA BOOTCAMP",
    speakers: [],
    highlights: ["GST & Indian Economy", "Startup Financial Management", "Entrepreneurship in Nation-Building"],
    desc: "A learning initiative covering GST and the Indian economy, startup financial management and the role of entrepreneurship in nation-building. It aimed to help students understand the financial and economic aspects of building ventures.",
    photos: [],
    galleryPlaceholders: [
      { label: "Bootcamp Session", aspect: "16/10", note: "Reserved for verified ARTHASHASTRA BOOTCAMP photography" },
      { label: "Finance & Strategy", aspect: "4/5", note: "Reserved for workshop board & discussion frames" },
      { label: "Cohort Participants", aspect: "4/3", note: "Reserved for verified participant moments" }
    ]
  },
  {
    num: "05",
    slug: "indus-visionary",
    filterKey: "business",
    date: "Workshop & Quiz",
    category: "Entrepreneurship & Business Strategy",
    title: "INDUS VISIONARY – Forge the Future",
    speakers: [],
    highlights: ["Business Case Exploration", "Competitive Quiz", "Real-World Scenarios", "Critical Thinking"],
    desc: "An entrepreneurial workshop combined with a competitive quiz. Students explored business cases, tackled real-world scenarios and developed their critical thinking and problem-solving abilities.",
    photos: [],
    galleryPlaceholders: [
      { label: "Case Workshop Arena", aspect: "16/10", note: "Reserved for verified INDUS VISIONARY workshop photography" },
      { label: "Quiz Round", aspect: "4/5", note: "Reserved for competitive quiz moments" },
      { label: "Strategy Teams", aspect: "4/3", note: "Reserved for student problem-solving teams" }
    ]
  },
  {
    num: "06",
    slug: "defconnect-4",
    filterKey: "tech",
    date: "National Exposure",
    category: "Defence Technology & Innovation",
    title: "DEFCONNECT 4.0",
    speakers: [],
    highlights: ["Defence Innovation", "Emerging Technologies", "Indigenous Development"],
    desc: "INDUS RISE members participated in this defence innovation event, gaining exposure to emerging defence technologies, innovation opportunities and indigenous development initiatives.",
    photos: [],
    galleryPlaceholders: [
      { label: "DEFCONNECT Delegation", aspect: "16/10", note: "Reserved for verified DEFCONNECT 4.0 delegation photography" },
      { label: "Indigenous Tech Exhibits", aspect: "4/5", note: "Reserved for exhibition showcase frames" },
      { label: "Club Participation", aspect: "4/3", note: "Reserved for verified member participation photos" }
    ]
  },
  {
    num: "07",
    slug: "drone-expo",
    filterKey: "tech",
    date: "Tech Exposure",
    category: "Emerging Technology & Indigenous Manufacturing",
    title: "DRONE EXPO",
    speakers: [],
    highlights: ["Drone Technology", "Manufacturing Challenges", "Indigenous Components"],
    desc: "A technology exposure initiative where club members explored drone technology, manufacturing challenges and opportunities for developing indigenous drone components.",
    photos: [],
    galleryPlaceholders: [
      { label: "Drone Expo Showcase", aspect: "16/10", note: "Reserved for verified DRONE EXPO photography" },
      { label: "Hardware Inspection", aspect: "4/5", note: "Reserved for indigenous drone component frames" },
      { label: "Field Learning", aspect: "4/3", note: "Reserved for verified student exposure moments" }
    ]
  },
  {
    num: "08",
    slug: "hackathons-and-projects",
    filterKey: "tech",
    date: "Applied Projects",
    category: "Innovation & Engineering",
    title: "HACKATHONS & COLLABORATIVE PROJECTS",
    speakers: [],
    highlights: ["Satellite Navigation & GNSS", "App-Based Solutions", "Collaborative Problem-Solving"],
    desc: "Club members have participated in collaborative innovation projects exploring satellite navigation, GNSS technology and app-based solutions, gaining practical exposure to technology and problem-solving.",
    photos: [],
    galleryPlaceholders: [
      { label: "Project Showcase", aspect: "16/10", note: "Reserved for verified hackathon & GNSS project photography" },
      { label: "Prototype Build", aspect: "4/5", note: "Reserved for engineering build frames" },
      { label: "Team Collaboration", aspect: "4/3", note: "Reserved for verified collaborative team moments" }
    ]
  }
];
